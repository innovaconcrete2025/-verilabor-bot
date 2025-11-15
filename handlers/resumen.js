const bot = require("../bot");
const { EMPLEADOS } = require("../config");
const { refrescarTeclado } = require("../utils");
const { getRegistrosMes } = require("../storage");

async function handleResumen(msg, estadoUsuario) {
  const userId = msg.from.id;
  const empleado = EMPLEADOS[userId];
  if (!empleado) return;

  const ahora = new Date();
  const mesActual = ahora.getMonth() + 1;
  const añoActual = ahora.getFullYear();

  const registros = getRegistrosMes(userId, añoActual, mesActual);

  let entradas = 0;
  let salidas = 0;
  let ausencias = 0;
  let diasVacaciones = 0;
  let adelantos = 0;
  let totalAdelanto = 0;
  let minutosNetosTotales = 0;
  let minutosExtrasTotales = 0;

  const diasTrabajadosSet = new Set();

  for (const r of registros) {
    switch (r.tipo) {
      case "Entrada":
        entradas++;
        diasTrabajadosSet.add(r.fecha);
        break;
      case "Salida":
        salidas++;
        diasTrabajadosSet.add(r.fecha);
        if (r.minutosNetos) minutosNetosTotales += r.minutosNetos;
        if (r.minutosExtras) minutosExtrasTotales += r.minutosExtras;
        break;
      case "Ausencia":
        ausencias++;
        break;
      case "Vacaciones":
        diasVacaciones += r.diasVacaciones || 0;
        break;
      case "Adelanto":
        adelantos++;
        totalAdelanto += r.cantidad || 0;
        break;
      default:
        break;
    }
  }

  const horasNetas = Math.floor(minutosNetosTotales / 60);
  const minutosNetos = minutosNetosTotales % 60;

  const horasExtras = Math.floor(minutosExtrasTotales / 60);
  const minutosExtras = minutosExtrasTotales % 60;

  const resumenTexto =
`📊 *Resumen actual*

🗓️ Mes: ${String(mesActual).padStart(2, "0")}/${añoActual}

🟢 Entradas: ${entradas}
🔴 Salidas: ${salidas}
📅 Días trabajados: ${diasTrabajadosSet.size}
🚫 Ausencias: ${ausencias}
☀️ Días de vacaciones: ${diasVacaciones}

🕐 Horas trabajadas (netas): ${horasNetas}h ${minutosNetos}min
🕐 Horas extra: ${horasExtras}h ${minutosExtras}min

💰 Adelantos: ${adelantos}
💶 Total adelantos: ${totalAdelanto.toFixed(2)} €`;

  const fecha = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid" }).format(ahora);
  const hora = ahora.toLocaleTimeString("es-ES", {
    timeZone: "Europe/Madrid",
    hour12: false
  });

  estadoUsuario[userId] = {
    tipo: "Resumen",
    resumenTexto,
    fecha,
    hora
  };

  // 👉 Lo ve el empleado en su Telegram
  await bot.sendMessage(msg.chat.id, resumenTexto, {
    parse_mode: "Markdown",
    reply_markup: {
      keyboard: [["✅ Aceptar", "❌ Cancelar"]],
      resize_keyboard: true,
      one_time_keyboard: false
    }
  });
}

async function confirmarResumen(msg, estadoUsuario) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const empleado = EMPLEADOS[userId];
  if (!empleado || !estadoUsuario[userId]) return;

  const { resumenTexto } = estadoUsuario[userId];
  const canalId = empleado.canal_id;

  // 👉 Se envía también al canal
  await bot.sendMessage(canalId, resumenTexto, { parse_mode: "Markdown" });

  await bot.sendMessage(chatId, "✅ Resumen enviado al canal.", {
    reply_markup: { remove_keyboard: true }
  });

  delete estadoUsuario[userId];
}

async function cancelarResumen(msg, estadoUsuario) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;

  delete estadoUsuario[userId];
  await bot.sendMessage(chatId, "❌ Resumen cancelado.");
  return refrescarTeclado(chatId);
}

module.exports = {
  handleResumen,
  confirmarResumen,
  cancelarResumen
};
