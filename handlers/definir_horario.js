// handlers/definir_horario.js
const horariosDelDia = {}; // Memoria temporal por userId

function iniciarDefinicionHorario(bot) {
  bot.onText(/🗓️ Definir horario de hoy/, (msg) => {
    const chatId = msg.chat.id;
    const userId = msg.from.id;

    horariosDelDia[userId] = { paso: 1, datos: {} };
    bot.sendMessage(chatId, "🕘 ¿Cuál será tu hora de entrada hoy? (Ej: 09:00)");
  });

  bot.on("message", (msg) => {
    const userId = msg.from.id;
    const chatId = msg.chat.id;
    const texto = msg.text?.trim();

    if (!horariosDelDia[userId]) return;
    const estado = horariosDelDia[userId];

    if (estado.paso === 1) {
      estado.datos.entradaPrevista = texto;
      estado.paso = 2;
      return bot.sendMessage(chatId, "🕕 ¿Cuál será tu hora de salida hoy? (Ej: 18:00)");
    }

    if (estado.paso === 2) {
      estado.datos.salidaPrevista = texto;
      estado.paso = 3;
      return bot.sendMessage(chatId, "⏱ ¿Cuánto tiempo de descanso tendrás hoy? (Ej: 1h, 30min)");
    }

    if (estado.paso === 3) {
      estado.datos.descanso = texto;

      const { entradaPrevista, salidaPrevista, descanso } = estado.datos;
      bot.sendMessage(chatId, `✅ Horario definido:\n🕘 Entrada: ${entradaPrevista}\n🕕 Salida: ${salidaPrevista}\n⏱ Descanso: ${descanso}`);

      delete estado.paso;
      estado.completado = true;
    }
  });
}

module.exports = {
  iniciarDefinicionHorario,
  horariosDelDia // exportamos para usarlo desde entrada.js
};
