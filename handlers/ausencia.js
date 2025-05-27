const bot = require("../bot");
const { EMPLEADOS } = require("../config");

function handleAusencia(msg, ahora, estadoUsuario) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const empleado = EMPLEADOS[userId];
  if (!empleado) return;

  const fecha = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid" }).format(ahora);
  const hora = ahora.toLocaleTimeString("es-ES", { timeZone: "Europe/Madrid", hour12: false });

  estadoUsuario[userId] = {
    tipo: "Ausencia",
    fecha,
    hora
  };

  return bot.sendMessage(chatId, `🚫 Vas a notificar que no trabajarás hoy\n📅 *Fecha:* ${fecha}\n🕒 *Hora:* ${hora}\n\n¿Confirmas?`, {
    parse_mode: "Markdown",
    reply_markup: {
      keyboard: [["✅ Aceptar", "❌ Cancelar"]],
      resize_keyboard: true,
      one_time_keyboard: true
    }
  });
}

module.exports = { handleAusencia };
