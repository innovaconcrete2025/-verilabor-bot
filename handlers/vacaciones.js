// handlers/vacaciones.js
// Flujo para registrar vacaciones (registradas en la columna ☀️ Vacaciones en hoja principal)

const bot = require("../bot");
const { EMPLEADOS } = require("../config");
const { refrescarTeclado, guardarEnSheet } = require("../utils");

const estadosVacaciones = {};

bot.onText(/^🏖️ Registrar vacaciones$/, (msg) => {
  const userId = msg.from.id;
  const empleado = EMPLEADOS[userId];
  if (!empleado || msg.from.is_bot) return;

  estadosVacaciones[userId] = { paso: 1 };
  bot.sendMessage(
    msg.chat.id,
    "📅 ¿Desde qué fecha comienzan tus vacaciones? (DD/MM/AAAA)"
  );
});

bot.on("message", async (msg) => {
  const userId = msg.from.id;
  const estado = estadosVacaciones[userId];
  if (!estado || msg.from.is_bot) return;

  const chatId = msg.chat.id;
  const empleado = EMPLEADOS[userId];
  const canalId = empleado.canal_id;
  const nombre = empleado.nombre;
  const texto = (msg.text || "").trim();

  if (estado.paso === 1) {
    if (!/^\d{2}\/\d{2}\/\d{4}$/.test(texto)) {
      return bot.sendMessage(chatId, "❗ Formato incorrecto. Usa DD/MM/AAAA");
    }
    estado.fechaInicio = texto;
    estado.paso = 2;
    return bot.sendMessage(
      chatId,
      "📅 ¿Hasta qué fecha finalizan tus vacaciones? (DD/MM/AAAA)"
    );
  }

  if (estado.paso === 2) {
    if (!/^\d{2}\/\d{2}\/\d{4}$/.test(texto)) {
      return bot.sendMessage(chatId, "❗ Formato incorrecto. Usa DD/MM/AAAA");
    }
    estado.fechaFin = texto;
    estado.paso = 3;

    return bot.sendMessage(
      chatId,
      `☀️ ¿Confirmas registrar vacaciones del ${estado.fechaInicio} al ${estado.fechaFin}?`,
      {
        reply_markup: {
          keyboard: [[{ text: "✅ Aceptar" }, { text: "❌ Cancelar" }]],
          resize_keyboard: true,
          one_time_keyboard: true,
        },
      }
    );
  }

  if (estado.paso === 3) {
    if (texto === "✅ Aceptar") {
      const { fechaInicio, fechaFin } = estado;
      const [di, mi, ai] = fechaInicio.split("/").map(Number);
      const [df, mf, af] = fechaFin.split("/").map(Number);

      const inicio = new Date(ai, mi - 1, di);
      const fin = new Date(af, mf - 1, df);

      if (fin < inicio) {
        bot.sendMessage(
          chatId,
          "❗ La fecha final no puede ser anterior a la inicial. Intenta de nuevo."
        );
        delete estadosVacaciones[userId];
        return refrescarTeclado(chatId);
      }

      const cursor = new Date(inicio);
      const dias = [];
      while (cursor <= fin) {
        dias.push(new Date(cursor));
        cursor.setDate(cursor.getDate() + 1);
      }

      try {
        for (const fechaObj of dias) {
          const fecha = fechaObj.toLocaleDateString("es-ES");
          const hora = "-";
          const mensaje = `☀️ Día de vacaciones\n👷 Empleado: ${nombre}\n📅 Del ${fechaInicio} al ${fechaFin}\n🗓️ Total: ${dias.length} días`;
          await guardarEnSheet(empleado, fecha, hora, "Vacaciones", mensaje);
        }

        bot.sendMessage(
          chatId,
          `✅ Vacaciones registradas del ${fechaInicio} al ${fechaFin} (${dias.length} días).`
        );
        bot.sendMessage(
          canalId,
          `📢 Registro de vacaciones\n👷 ${nombre}\n📅 Del ${fechaInicio} al ${fechaFin}\n☀️ ${dias.length} días`
        );
      } catch (error) {
        console.error("Error al registrar vacaciones:", error);
        bot.sendMessage(
          chatId,
          "⚠️ Hubo un problema al registrar las vacaciones. Inténtalo de nuevo más tarde."
        );
      }
    } else {
      bot.sendMessage(chatId, "❌ Registro de vacaciones cancelado.");
    }

    delete estadosVacaciones[userId];
    return refrescarTeclado(chatId);
  }
});
