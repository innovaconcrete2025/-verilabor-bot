// handlers/vacaciones.js
// Flujo para registrar vacaciones (sin Google Sheets)

const bot = require("../bot");
const { EMPLEADOS } = require("../config");
const { refrescarTeclado } = require("../utils");
const { addRegistro } = require("../storage"); // 👈 nuevo

const estadosVacaciones = {};

// Iniciar flujo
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

// Manejo del flujo
bot.on("message", async (msg) => {
  const userId = msg.from.id;
  const estado = estadosVacaciones[userId];
  if (!estado || msg.from.is_bot) return;

  const chatId = msg.chat.id;
  const empleado = EMPLEADOS[userId];
  const canalId = empleado.canal_id;
  const nombre = empleado.nombre;
  const texto = (msg.text || "").trim();

  // Paso 1: Fecha de inicio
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

  // Paso 2: Fecha de fin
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
          keyboard: [["✅ Aceptar", "❌ Cancelar"]],
          resize_keyboard: true,
          one_time_keyboard: true
        }
      }
    );
  }

  // Paso 3: Confirmación final
  if (estado.paso === 3) {
    const { fechaInicio, fechaFin } = estado;

    if (texto === "❌ Cancelar") {
      bot.sendMessage(chatId, "❌ Registro de vacaciones cancelado.");
      delete estadosVacaciones[userId];
      return refrescarTeclado(chatId);
    }

    if (texto === "✅ Aceptar") {
      const [di, mi, ai] = fechaInicio.split("/").map(Number);
      const [df, mf, af] = fechaFin.split("/").map(Number);

      const inicio = new Date(ai, mi - 1, di);
      const fin = new Date(af, mf - 1, df);

      if (fin < inicio) {
        bot.sendMessage(chatId, "❗ La fecha final no puede ser anterior a la inicial. Intenta de nuevo.");
        delete estadosVacaciones[userId];
        return refrescarTeclado(chatId);
      }

      const dias = Math.floor((fin - inicio) / (1000 * 60 * 60 * 24)) + 1;

      const mensajeCanal =
        `📢 *Registro de vacaciones*\n\n` +
        `👷 *Empleado:* ${nombre}\n` +
        `📅 *Desde:* ${fechaInicio}\n` +
        `📅 *Hasta:* ${fechaFin}\n` +
        `☀️ *Total:* ${dias} días`;

      const mensajeUsuario =
        `✅ Vacaciones registradas del ${fechaInicio} al ${fechaFin} (${dias} días).`;

      bot.sendMessage(chatId, mensajeUsuario);
      bot.sendMessage(canalId, mensajeCanal, { parse_mode: "Markdown" });

      delete estadosVacaciones[userId];
      return refrescarTeclado(chatId);
    }
  }
});
