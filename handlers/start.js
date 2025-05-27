const bot = require("../bot");
const { refrescarTeclado } = require("../utils");

function handleStart(msg) {
  refrescarTeclado(msg.chat.id);
}

module.exports = { handleStart };
