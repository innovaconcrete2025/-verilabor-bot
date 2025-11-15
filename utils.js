const bot = require("./bot");

function refrescarTeclado(chatId) {
  return bot.sendMessage(chatId, "✅ Menú actualizado", {
    reply_markup: {
      keyboard: [
        [{ text: "🗓️ Definir horario de hoy" }],
        [{ text: "🟢 Entrada" }],
        [{ text: "🔴 Salida" }],
        [{ text: "🔺 Salida urgente" }],
        [{ text: "💰 Adelanto" }],
        [{ text: "🚫 Avisar ausencia" }],
        [{ text: "🏖️ Registrar vacaciones" }],
        [{ text: "📊 Resumen" }],
        [{ text: "📅 Resumen mensual" }],
        [{ text: "❌ Cancelar" }],
        [{ text: "/ayuda" }]
      ],
      resize_keyboard: true,
      one_time_keyboard: false
    }
  });
}

module.exports = { refrescarTeclado };
