const bot = require("../bot");
const { EMPLEADOS } = require("../config");
const { getRegistrosDia } = require("../storage");
const { refrescarTeclado } = require("../utils");

function parseHoraToMinutos(horaStr) {
  if (!horaStr) return null;
  const partes = horaStr.split(":").map(Number);
  if (partes.length < 2) return null;
  const [h, m] = partes;
  if (isNaN(h) || isNaN(m)) return null;
  return h * 60 + m;
}

function formatearMinutosEnHorasYMinutos(minutos) {
  if (minutos == null || isNaN(minutos) || minutos < 0) return "0h 0min";
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return `${h}h ${m}min`;
}

async function handleResumen(msg, estadoUsuario) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const empleado = EMPLEADOS[userId];
  if (!empleado) return;

  const ahora = new Date();
  const fechaHoy = new Intl.DateTimeFormat("es-ES", {
    timeZone: "Europe/Madrid"
  }).format(ahora);

  const registrosHoy = getRegistrosDia(userId, fechaHoy);

  if (!registrosHoy || registrosHoy.length === 0) {
    return bot.sendMessage(
      chatId,
      "📊 Hoy no hay registros de actividad todavía."
    );
  }

  // Buscar entrada(s) y salida(s) del día
  const entrada = registrosHoy.find((r) => r.tipo === "Entrada") || null;
  const salida = registrosHoy.find((r) => r.tipo === "Salida") || null;

  const tieneAusencia = registrosHoy.some((r) => r.tipo === "Ausencia");
  const tieneVacaciones = registrosHoy.some((r) => r.tipo === "Vacaciones");

  const adelantos = registrosHoy.filter((r) => r.tipo === "Adelanto");
  const totalAdelantos = adelantos.reduce(
    (suma, r) => suma + (Number(r.cantidad) || 0),
    0
  );

  let minutosTrabajados = null;

  // 👉 Prioridad 1: usar los minutos netos guardados en la(s) salida(s) de hoy
  const salidasHoy = registrosHoy.filter((r) => r.tipo === "Salida");
  const minutosNetosAcumulados = salidasHoy.reduce(
    (suma, r) => suma + (Number(r.minutosNetos) || 0),
    0
  );

  if (minutosNetosAcumulados > 0) {
    minutosTrabajados = minutosNetosAcumulados;
  } else if (entrada && salida) {
    // 👉 Prioridad 2 (solo si no hay minutosNetos): cálculo aproximado por horas
    const minEntrada = parseHoraToMinutos(entrada.hora);
    const minSalida = parseHoraToMinutos(salida.hora);
    if (minEntrada != null && minSalida != null && minSalida >= minEntrada) {
      minutosTrabajados = minSalida - minEntrada;
    }
  }

  const textoHoras =
    minutosTrabajados != null
      ? formatearMinutosEnHorasYMinutos(minutosTrabajados)
      : "No disponible (falta entrada o salida)";

  const nombre = empleado.nombre;

  let resumenTexto =
    `📊 *Resumen del día de hoy*\n\n` +
    `👷 *Empleado:* ${nombre}\n` +
    `📅 *Fecha:* ${fechaHoy}\n\n`;

  resumenTexto += `🟢 Entradas registradas: ${entrada ? "1" : "0"}\n`;
  resumenTexto += `🔴 Salidas registradas: ${salida ? "1" : "0"}\n`;

  if (minutosNetosAcumulados > 0) {
    resumenTexto += `⏱️ Horas trabajadas (neto): ${textoHoras}\n`;
    resumenTexto += `🧩 Descanso estándar descontado: 20 min\n\n`;
  } else {
    resumenTexto += `⏱️ Horas trabajadas (aprox.): ${textoHoras}\n\n`;
  }

  if (tieneAusencia) {
    resumenTexto += `🚫 Día marcado con *ausencia*.\n`;
  }

  if (tieneVacaciones) {
    resumenTexto += `🏖️ Día marcado como *vacaciones*.\n`;
  }

  if (adelantos.length > 0) {
    resumenTexto += `💰 Adelantos hoy: ${adelantos.length} registro(s)\n`;
    resumenTexto += `💶 Total adelantos: ${totalAdelantos.toFixed(2)} €\n`;
  } else {
    resumenTexto += `💰 Adelantos hoy: 0\n`;
  }

  // Guardamos el resumen en el estado para confirmar antes de enviarlo “en firme”
  estadoUsuario[userId] = {
    tipo: "Resumen",
    fecha: fechaHoy,
    resumenTexto,
    updatedAt: Date.now() // 👈 importante para limpieza de estados
  };

  return bot.sendMessage(
    chatId,
    resumenTexto +
      `\n¿Quieres confirmar este resumen?\n\nPulsa *✅ Aceptar* para confirmar o *❌ Cancelar* para descartar.`,
    {
      parse_mode: "Markdown",
      reply_markup: {
        keyboard: [["✅ Aceptar", "❌ Cancelar"]],
        resize_keyboard: true,
        one_time_keyboard: true
      }
    }
  );
}

async function confirmarResumen(msg, estadoUsuario) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const empleado = EMPLEADOS[userId];
  if (!empleado || !estadoUsuario[userId]) return;

  const { resumenTexto } = estadoUsuario[userId];
  const canalId = empleado.canal_id;

  // Enviar al canal
  await bot.sendMessage(canalId, resumenTexto, { parse_mode: "Markdown" });

  // Confirmar al empleado y quitar teclado
  await bot.sendMessage(chatId, "✅ Resumen confirmado y enviado al canal.", {
    reply_markup: { remove_keyboard: true }
  });

  delete estadoUsuario[userId];

  return refrescarTeclado(chatId);
}

async function cancelarResumen(msg, estadoUsuario) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;

  if (estadoUsuario[userId]?.tipo === "Resumen") {
    delete estadoUsuario[userId];
  }

  await bot.sendMessage(chatId, "❌ Resumen cancelado.", {
    reply_markup: { remove_keyboard: true }
  });

  return refrescarTeclado(chatId);
}

module.exports = {
  handleResumen,
  confirmarResumen,
  cancelarResumen
};
