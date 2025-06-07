// handlers/configurar_horario.js

const { CONFIG_SHEET_ID, EMPLEADOS } = require("../config");
const sheets = require("../sheets");

const ESTADOS = {}; // Guarda el estado del flujo por usuario

function iniciarConfiguracionHorario(bot) {
  bot.onText(/\/configurar_horario/, async (msg) => {
    const chatId = msg.chat.id;
    const userId = msg.from.id;
    const empleado = EMPLEADOS[userId];

    if (!empleado) {
      return bot.sendMessage(chatId, "❌ No estás autorizado para usar este comando.");
    }

    ESTADOS[userId] = { paso: 1, canal_id: empleado.canal_id, datos: {} };
    bot.sendMessage(chatId, "🕘 ¿Hora de entrada habitual? (Ej: 09:00)");
  });

  bot.on("message", async (msg) => {
    const userId = msg.from.id;
    if (!ESTADOS[userId]) return;

    const chatId = msg.chat.id;
    const texto = msg.text?.trim();
    const estado = ESTADOS[userId];

    if (estado.paso === 1) {
      estado.datos.entrada = texto;
      estado.paso = 2;
      return bot.sendMessage(chatId, "🕕 ¿Hora de salida habitual? (Ej: 17:00)");
    }

    if (estado.paso === 2) {
      estado.datos.salida = texto;
      estado.paso = 3;
      return bot.sendMessage(chatId, "⏱ ¿Cuántas horas debe durar la jornada? (Ej: 8)");
    }

    if (estado.paso === 3) {
      estado.datos.jornada = texto;
      estado.paso = 4;

      const fila = [
        estado.canal_id,
        estado.datos.entrada,
        estado.datos.salida,
        estado.datos.jornada
      ];

      try {
        await sheets.spreadsheets.values.append({
          spreadsheetId: CONFIG_SHEET_ID,
          range: "ConfiguracionEmpresas!A:D",
          valueInputOption: "USER_ENTERED",
          requestBody: {
            values: [fila],
          },
        });

        delete ESTADOS[userId];
        return bot.sendMessage(chatId, `✅ Horario guardado correctamente:\n\n🕘 Entrada: ${fila[1]}\n🕕 Salida: ${fila[2]}\n⏱ Jornada: ${fila[3]}h`);
      } catch (err) {
        console.error("❌ Error al guardar horario:", err);
        return bot.sendMessage(chatId, "❌ Hubo un error al guardar el horario. Intenta más tarde.");
      }
    }
  });
}

module.exports = { iniciarConfiguracionHorario };
