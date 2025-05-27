const bot = require("../bot");
const { EMPLEADOS } = require("../config");

function handleUbicacion(msg, ahora, estadoUsuario) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const empleado = EMPLEADOS[userId];
  if (!empleado || !estadoUsuario[userId]?.esperandoUbicacion) return;

  const { tipo, fecha, hora } = estadoUsuario[userId];
  const lat = msg.location.latitude;
  const lon = msg.location.longitude;

  // Guardamos la ubicación en memoria
  estadoUsuario[userId] = {
    ...estadoUsuario[userId],
    ubicacion: { lat, lon },
    esperandoUbicacion: false
  };

  // Mostramos los botones de confirmación
  return bot.sendMessage(chatId, `🕓 ¿Confirmas tu ${tipo.toLowerCase()} del día *${fecha}* a las *${hora}*?`, {
    parse_mode: "Markdown",
    reply_markup: {
      keyboard: [[{ text: "✅ Aceptar" }, { text: "❌ Cancelar" }]],
      resize_keyboard: true,
      one_time_keyboard: false
    }
  });
}

module.exports = { handleUbicacion };
