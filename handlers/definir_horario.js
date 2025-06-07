const bot = require("../bot");
const sheets = require("../sheets");
const { EMPLEADOS } = require("../config");
const { refrescarTeclado } = require("../utils");

function iniciarDefinicionHorario(bot) {
  bot.onText(/🗓️ Definir horario de hoy/, (msg) => {
    const userId = msg.from.id;
    const chatId = msg.chat.id;

    bot.sendMessage(chatId, "🕒 ¿Cuál será tu hora de entrada? (Formato 08:30)", {
      reply_markup: { force_reply: true }
    }).then((sentMsg) => {
      bot.onReplyToMessage(sentMsg.chat.id, sentMsg.message_id, (respuesta) => {
        const horaEntrada = respuesta.text.trim();
        bot.sendMessage(chatId, `Hora de entrada: ${horaEntrada}\n¿Confirmas?`, {
          reply_markup: {
            keyboard: [
              [{ text: "✅ Aceptar hora entrada" }],
              [{ text: "❌ Cancelar horario" }]
            ],
            resize_keyboard: true,
            one_time_keyboard: true
          }
        });

        // Guardamos horaEntrada en estado temporal
        estadoHorario[userId] = { paso: "confirmarEntrada", entrada: horaEntrada };
      });
    });
  });

  bot.on("message", async (msg) => {
    const userId = msg.from.id;
    const chatId = msg.chat.id;
    const texto = msg.text?.trim();
    const empleado = EMPLEADOS[userId];
    if (!empleado || msg.from.is_bot || !estadoHorario[userId]) return;

    const estado = estadoHorario[userId];

    if (texto === "✅ Aceptar hora entrada" && estado.paso === "confirmarEntrada") {
      bot.sendMessage(chatId, "🕔 ¿Cuál será tu hora de salida? (Formato 17:00)", {
        reply_markup: { force_reply: true }
      }).then((sentMsg) => {
        bot.onReplyToMessage(sentMsg.chat.id, sentMsg.message_id, (respuesta) => {
          const horaSalida = respuesta.text.trim();
          bot.sendMessage(chatId, `Hora de salida: ${horaSalida}\n¿Confirmas?`, {
            reply_markup: {
              keyboard: [
                [{ text: "✅ Aceptar hora salida" }],
                [{ text: "❌ Cancelar horario" }]
              ],
              resize_keyboard: true,
              one_time_keyboard: true
            }
          });

          estadoHorario[userId].salida = horaSalida;
          estadoHorario[userId].paso = "confirmarSalida";
        });
      });
    }

    if (texto === "✅ Aceptar hora salida" && estado.paso === "confirmarSalida") {
      bot.sendMessage(chatId, "⏳ ¿Cuánto tiempo de descanso tendrás? (minutos)", {
        reply_markup: { force_reply: true }
      }).then((sentMsg) => {
        bot.onReplyToMessage(sentMsg.chat.id, sentMsg.message_id, (respuesta) => {
          const descanso = respuesta.text.trim();
          bot.sendMessage(chatId, `Descanso: ${descanso} minutos\n¿Confirmas?`, {
            reply_markup: {
              keyboard: [
                [{ text: "✅ Guardar horario completo" }],
                [{ text: "❌ Cancelar horario" }]
              ],
              resize_keyboard: true,
              one_time_keyboard: true
            }
          });

          estadoHorario[userId].descanso = descanso;
          estadoHorario[userId].paso = "confirmarTodo";
        });
      });
    }

    if (texto === "✅ Guardar horario completo" && estado.paso === "confirmarTodo") {
      const { entrada, salida, descanso } = estadoHorario[userId];
      const ahora = new Date();
      const fecha = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid" }).format(ahora);

      await sheets.spreadsheets.values.append({
        spreadsheetId: empleado.sheet_id,
        range: "HorarioDiario!A1:D1",
        valueInputOption: "USER_ENTERED",
        requestBody: {
          values: [[fecha, entrada, salida, descanso]]
        }
      });

      await bot.sendMessage(chatId, "✅ Horario guardado correctamente.", {
        reply_markup: { remove_keyboard: true }
      });
      delete estadoHorario[userId];
    }

    if (texto === "❌ Cancelar horario") {
      delete estadoHorario[userId];
      await bot.sendMessage(chatId, "❌ Configuración de horario cancelada.");
      return refrescarTeclado(chatId);
    }
  });
}

const estadoHorario = {}; // 🔐 Estado temporal por usuario

module.exports = {
  iniciarDefinicionHorario
};
