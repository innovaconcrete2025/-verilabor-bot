const bot = require("../bot");
const sheets = require("../sheets");
const { EMPLEADOS } = require("../config");
const { refrescarTeclado } = require("../utils");

const estadoHorario = {};

function iniciarDefinicionHorario(bot) {
  bot.onText(/🗓️ Definir horario de hoy/, async (msg) => {
    const chatId = msg.chat.id;
    const userId = msg.from.id;
    const empleado = EMPLEADOS[userId];
    if (!empleado || msg.from.is_bot) return;

    estadoHorario[userId] = { paso: "entrada" };

    await bot.sendMessage(chatId, "🕒 ¿Cuál será tu hora de entrada?\nEjemplo: 08:30 (HH:mm)", {
      reply_markup: { force_reply: true }
    });
  });

  bot.on("message", async (msg) => {
    const chatId = msg.chat.id;
    const userId = msg.from.id;
    const texto = msg.text?.trim();
    const empleado = EMPLEADOS[userId];
    if (!empleado || msg.from.is_bot || !estadoHorario[userId]) return;

    const estado = estadoHorario[userId];

    if (estado.paso === "entrada" && !texto.startsWith("✅") && !texto.startsWith("❌")) {
      estado.entrada = texto;
      estado.paso = "confirmarEntrada";
      return bot.sendMessage(chatId, `Hora de entrada: *${texto}*\n¿Confirmas?`, {
        parse_mode: "Markdown",
        reply_markup: {
          keyboard: [
            [{ text: "✅ Aceptar hora entrada" }],
            [{ text: "❌ Cancelar horario" }]
          ],
          resize_keyboard: true,
          one_time_keyboard: true
        }
      });
    }

    if (texto === "✅ Aceptar hora entrada" && estado.paso === "confirmarEntrada") {
      estado.paso = "salida";
      return bot.sendMessage(chatId, "🕔 ¿Cuál será tu hora de salida?\nEjemplo: 17:00 (HH:mm)", {
        reply_markup: { force_reply: true }
      });
    }

    if (estado.paso === "salida" && !texto.startsWith("✅") && !texto.startsWith("❌")) {
      estado.salida = texto;
      estado.paso = "confirmarSalida";
      return bot.sendMessage(chatId, `Hora de salida: *${texto}*\n¿Confirmas?`, {
        parse_mode: "Markdown",
        reply_markup: {
          keyboard: [
            [{ text: "✅ Aceptar hora salida" }],
            [{ text: "❌ Cancelar horario" }]
          ],
          resize_keyboard: true,
          one_time_keyboard: true
        }
      });
    }

    if (texto === "✅ Aceptar hora salida" && estado.paso === "confirmarSalida") {
      estado.paso = "descanso";
      return bot.sendMessage(chatId, "⏳ ¿Cuánto tiempo de descanso tendrás?\nEjemplo: 30 (minutos)", {
        reply_markup: { force_reply: true }
      });
    }

    if (estado.paso === "descanso" && !texto.startsWith("✅") && !texto.startsWith("❌")) {
      if (!/^\d+$/.test(texto)) {
        return bot.sendMessage(chatId, "❌ El descanso debe ser un número entero en minutos.\nEjemplo: 30");
      }
      estado.descanso = texto;
      estado.paso = "confirmarTodo";

      // Calcular horas trabajadas
      const [hEntrada, mEntrada] = estado.entrada.split(":".trim()).map(Number);
      const [hSalida, mSalida] = estado.salida.split(":".trim()).map(Number);
      let totalMin = (hSalida * 60 + mSalida) - (hEntrada * 60 + mEntrada) - Number(estado.descanso);
      if (totalMin < 0) totalMin = 0;
      const horas = Math.floor(totalMin / 60);
      const minutos = totalMin % 60;
      const totalHoras = `${horas}h ${minutos}min`;

      const resumen =
        `🗓️ *Resumen del horario de hoy:*\n` +
        `📅 Fecha: ${new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid" }).format(new Date())}\n` +
        `🕒 Entrada: ${estado.entrada}\n` +
        `🕔 Salida: ${estado.salida}\n` +
        `⏳ Descanso: ${estado.descanso} minutos\n` +
        `🧮 Total horas trabajadas: ${totalHoras}`;

      estado.totalHoras = totalHoras;

      return bot.sendMessage(chatId, resumen + "\n¿Deseas guardarlo?", {
        parse_mode: "Markdown",
        reply_markup: {
          keyboard: [
            [{ text: "✅ Horario guardado correctamente" }],
            [{ text: "❌ Cancelar horario" }]
          ],
          resize_keyboard: true,
          one_time_keyboard: true
        }
      });
    }

    if (texto === "✅ Horario guardado correctamente" && estado.paso === "confirmarTodo") {
      const ahora = new Date();
      const fecha = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid" }).format(ahora);

      estado.completado = true;

      estado.datos = {
  entradaPrevista: estado.entrada,
  salidaPrevista: estado.salida,
  descanso: `${estado.descanso}min`
};

      await sheets.spreadsheets.values.append({
        spreadsheetId: empleado.sheet_id,
        range: "HorarioDiario!A1:E1",
        valueInputOption: "USER_ENTERED",
        requestBody: {
          values: [[fecha, estado.entrada, estado.salida, estado.descanso, estado.totalHoras]]
        }
      });

      await bot.sendMessage(chatId, "⚠️ *Atención:* ahora debes pulsar el comando *🟢 Entrada* para completar tu fichaje de hoy.", {
        parse_mode: "Markdown"
      });

      estadoHorario[userId].completado = true;
      return refrescarTeclado(chatId);
    }

    if (texto === "❌ Cancelar horario") {
      delete estadoHorario[userId];
      await bot.sendMessage(chatId, "❌ Configuración de horario cancelada.");
      return refrescarTeclado(chatId);
    }
  });
}

module.exports = {
  iniciarDefinicionHorario,
  horariosDelDia: estadoHorario // <== esto es lo importante
};

