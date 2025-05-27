const bot = require("../bot");

async function handleAyuda(msg) {
  const chatId = msg.chat.id;

  const ayudaTexto = `ℹ️ *Ayuda del Bot Verilabor*\n\n` +
    `Estas son las funciones disponibles:\n\n` +
    `🟢 *Entrada*: Registra tu hora de entrada al trabajo. Luego debes enviar tu ubicación.\n` +
    `🔴 *Salida*: Registra tu hora de salida. También te pedirá tu ubicación.\n` +
    `💰 *Adelanto*: Solicita un adelanto especificando la cantidad. Se notificará a la empresa.\n` +
    `🚫 *No trabajo hoy*: Marca tu ausencia en el día actual.\n` +
    `📊 *Resumen*: Muestra un resumen del mes actual (entradas, salidas, ausencias y adelantos).\n\n` +
    `📍 *Ubicación*: Se solicita automáticamente al fichar entrada o salida. Asegúrate de tener el GPS activo.\n\n` +
    `✅ *Menú principal*: Escribe /start para mostrar el menú en cualquier momento.\n\n` +
    `Si tienes dudas, contacta con el administrador.`;

  await bot.sendMessage(chatId, ayudaTexto, { parse_mode: "Markdown" });
}

module.exports = { handleAyuda };
