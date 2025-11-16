const bot = require("../bot");
const { refrescarTeclado } = require("../utils");

function handleStart(msg) {
  const chatId = msg.chat.id;

  bot.sendMessage(
    chatId,
    `👋 *¡Bienvenido a Verilabor!*\n\n` +
      `Este bot te permite realizar tus fichajes diarios de forma rápida y sencilla:\n\n` +
      `🟢 Entrada\n` +
      `🔴 Salida\n` +
      `🔺 Salida urgente\n` +
      `💰 Adelanto\n` +
      `🚫 Ausencia\n` +
      `🏖️ Vacaciones\n` +
      `📊 Resúmenes\n\n` +
      `Pulsa una opción del menú para comenzar.`,
    { parse_mode: "Markdown" }
  );

  refrescarTeclado(chatId);
}

module.exports = { handleStart };
