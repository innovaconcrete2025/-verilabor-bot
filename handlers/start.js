const bot = require("../bot");
const { refrescarTeclado } = require("../utils");

function handleStart(msg) {
  const chatId = msg.chat.id;

  bot.sendMessage(chatId, "👋 ¡Bienvenido a Verilabor! Tu asistente de fichajes.");
  refrescarTeclado(chatId);
}

module.exports = { handleStart };
