const bot = require("../bot");
const { EMPLEADOS } = require("../config");
const { refrescarTeclado } = require("../utils");

async function handleResumen(msg, estadoUsuario) {
  const userId = msg.from.id;
  const empleado = EMPLEADOS[userId];
  if (!empleado) return;

  const ahora = new Date();
  const fecha = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid" }).format(ahora);
  const hora = ahora.toLocaleTimeString("es-ES", {
    timeZone: "Europe/Madrid",
    hour12: false
  });

  // Como ya no usamos Google Sheets, dejamos un resumen informativo básico
  const resumenTexto =
`📊 *Resumen actual (modo sin Google Sheets)*

De momento el resumen detallado de entradas, salidas, horas y adelantos
está desactivado porque el sistema ya no utiliza Google Sheets.

Puedes seguir usando con normalidad:
• 🟢 Entrada
• 🔴 Salida
• 🔺 Salida urgente
• 💰 Adelanto
• 🚫 Avisar ausencia
• 🗓️ Definir horario de hoy
• 🏖️ Registrar vacaciones

Si necesitas un informe detallado, consúltalo con el administrador.`;

  // Mantenemos el flujo de confirmación
  estadoUsuario[userId] = {
    tipo: "Resumen",
    resumenTexto,
    fecha,
    hora
  };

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

  // Enviamos el mismo resumen (informativo) al canal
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
