const bot = require("../bot");
const { EMPLEADOS } = require("../config");
const { refrescarTeclado } = require("../utils");
const { addRegistro } = require("../storage");

function formatearFecha(date) {
  return new Intl.DateTimeFormat("es-ES", {
    timeZone: "Europe/Madrid"
  }).format(date);
}

function parsearFechaTexto(texto) {
  const limpio = texto.trim();
  const match = limpio.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!match) return null;

  const [, diaStr, mesStr, anioStr] = match;
  const dia = Number(diaStr);
  const mes = Number(mesStr);
  const anio = Number(anioStr);

  const fecha = new Date(anio, mes - 1, dia);

  // Comprobar que la fecha es válida
  if (
    fecha.getFullYear() !== anio ||
    fecha.getMonth() !== mes - 1 ||
    fecha.getDate() !== dia
  ) {
    return null;
  }

  return fecha;
}

function handleAusencia(msg, ahora, estadoUsuario) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const empleado = EMPLEADOS[userId];
  if (!empleado) return;

  // Primer paso: pedir para qué día es la ausencia
  estadoUsuario[userId] = {
    tipo: "Ausencia",
    esperandoFecha: true,
    updatedAt: Date.now() // 👈 marcamos creación de estado
  };

  return bot.sendMessage(
    chatId,
    "📅 ¿Para qué día quieres registrar la ausencia?\n\n" +
      "Escribe la fecha en formato *DD/MM/AAAA* o pulsa *📅 Hoy*.",
    {
      parse_mode: "Markdown",
      reply_markup: {
        keyboard: [[{ text: "📅 Hoy" }], [{ text: "❌ Cancelar" }]],
        resize_keyboard: true,
        one_time_keyboard: true
      }
    }
  );
}

async function procesarFechaAusencia(msg, texto, ahora, estadoUsuario) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const empleado = EMPLEADOS[userId];
  if (!empleado) return;

  const estado = estadoUsuario[userId];
  if (!estado || estado.tipo !== "Ausencia" || !estado.esperandoFecha) {
    return;
  }

  let fechaSeleccionada;

  if (texto === "📅 Hoy") {
    fechaSeleccionada = new Date();
  } else {
    const fechaParseada = parsearFechaTexto(texto);
    if (!fechaParseada) {
      return bot.sendMessage(
        chatId,
        "⚠️ Formato de fecha no válido. Escribe la fecha como *DD/MM/AAAA*, por ejemplo: `23/11/2025`.",
        {
          parse_mode: "Markdown"
        }
      );
    }

    // Opcional: no permitir fechas en el pasado
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    fechaParseada.setHours(0, 0, 0, 0);

    if (fechaParseada < hoy) {
      return bot.sendMessage(
        chatId,
        "⚠️ No puedes registrar ausencias en días pasados. Elige hoy o una fecha futura.",
        { parse_mode: "Markdown" }
      );
    }

    fechaSeleccionada = fechaParseada;
  }

  const fechaTexto = formatearFecha(fechaSeleccionada);
  const horaRegistro = new Intl.DateTimeFormat("es-ES", {
    timeZone: "Europe/Madrid",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  }).format(ahora);

  // Guardamos en el estado la fecha elegida y pasamos a la confirmación
  estadoUsuario[userId] = {
    tipo: "Ausencia",
    fecha: fechaTexto,
    hora: horaRegistro,
    esperandoFecha: false,
    updatedAt: Date.now() // 👈 refrescamos hora de última actividad
  };

  return bot.sendMessage(
    chatId,
    `🚫 Vas a notificar que no trabajarás el día:\n\n` +
      `📅 *Fecha:* ${fechaTexto}\n🕒 *Registro:* ${horaRegistro}\n\n` +
      `¿Confirmas la ausencia para ese día?`,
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

async function confirmarAusencia(msg, estadoUsuario) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const empleado = EMPLEADOS[userId];
  if (!empleado || !estadoUsuario[userId]) return;

  const { fecha, hora } = estadoUsuario[userId];
  const nombre = empleado.nombre;
  const canalId = empleado.canal_id;

  const mensaje =
    `🚫 *Aviso de ausencia*\n\n` +
    `👷 *Empleado:* ${nombre}\n` +
    `📅 *Día de ausencia:* ${fecha}\n` +
    `🕒 *Registro:* ${hora}\n` +
    `📌 Ha notificado que no trabajará ese día.`;

  await bot.sendMessage(canalId, mensaje, { parse_mode: "Markdown" });

  await bot.sendMessage(chatId, "✅ Ausencia registrada correctamente.", {
    reply_markup: { remove_keyboard: true }
  });

  // Guardar ausencia en memoria con la fecha seleccionada
  addRegistro({
    userId,
    tipo: "Ausencia",
    fecha,
    hora
  });

  delete estadoUsuario[userId];

  return refrescarTeclado(chatId);
}

async function cancelarAusencia(msg, estadoUsuario) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;

  delete estadoUsuario[userId];

  await bot.sendMessage(chatId, "❌ Ausencia cancelada.", {
    reply_markup: { remove_keyboard: true }
  });

  return refrescarTeclado(chatId);
}

module.exports = {
  handleAusencia,
  procesarFechaAusencia,
  confirmarAusencia,
  cancelarAusencia
};
