const bot = require("../bot");
const { EMPLEADOS } = require("../config");

function iniciarEntrada(msg, ahora, estadoUsuario) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;

  const fecha = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid" }).format(ahora);
  const hora = ahora.toLocaleTimeString("es-ES", { timeZone: "Europe/Madrid", hour12: false });

  estadoUsuario[userId] = {
    tipo: "Entrada",
    fecha,
    hora,
    esperandoUbicacion: true
  };

  return bot.sendMessage(chatId, `📍 Por favor, envía tu ubicación para continuar con el fichaje de *Entrada*`, {
    parse_mode: "Markdown",
    reply_markup: {
      keyboard: [[{ text: "📍 Enviar ubicación", request_location: true }]],
      resize_keyboard: true,
      one_time_keyboard: true
    }
  });
}

module.exports = { iniciarEntrada };
