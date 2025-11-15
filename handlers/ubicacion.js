const bot = require("../bot");
const { EMPLEADOS } = require("../config");

function handleUbicacion(msg, ahora, estadoUsuario) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const empleado = EMPLEADOS[userId];

  // Si no es un empleado registrado o no estaba esperando ubicación, salir
  if (!empleado || !estadoUsuario[userId]?.esperandoUbicacion) return;

  const { tipo, fecha, hora } = estadoUsuario[userId];

  // Guardar ubicación recibida
  const lat = msg.location.latitude;
  const lon = msg.location.longitude;

  estadoUsuario[userId] = {
    ...estadoUsuario[userId],
    ubicacion: { lat, lon },
    esperandoUbicacion: false
  };

  return bot.sendMessage(
    chatId,
    `🕓 ¿Confirmas tu ${tipo.toLowerCase()} del día *${fecha}* a las *${hora}*?`,
    {
      parse_mode: "Markdown",
      reply_markup: {
        keyboard: [
          [{ text: "✅ Aceptar" }, { text: "❌ Cancelar" }]
        ],
        resize_keyboard: true,
        one_time_keyboard: false
      }
    }
  );
}

module.exports = { handleUbicacion };
