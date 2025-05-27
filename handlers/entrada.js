const bot = require("../bot");
const { EMPLEADOS } = require("../config");

const estadoUsuario = {}; // solo visible si usas esto separado (ver abajo)

async function handleEntrada(msg, ahora) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const empleado = EMPLEADOS[userId];
  if (!empleado) return;

  const fecha = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid" }).format(ahora);
  const hora = ahora.toLocaleTimeString("es-ES", { timeZone: "Europe/Madrid", hour12: false });

  // Guardamos temporalmente la intención del usuario
  estadoUsuario[userId] = { tipo: "Entrada", fecha, hora };

  await bot.sendMessage(chatId, "🕓 ¿Confirmas tu entrada?", {
    reply_markup: {
      keyboard: [
        [{ text: "✅ Aceptar" }, { text: "❌ Cancelar" }]
      ],
      resize_keyboard: true,
      one_time_keyboard: false
    }
  });
}

module.exports = { handleEntrada, estadoUsuario };
