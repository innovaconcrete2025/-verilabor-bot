// handlers/vacaciones.js
// Flujo para registrar vacaciones (sin Google Sheets)

const bot = require("../bot");
const { EMPLEADOS } = require("../config");
const { refrescarTeclado, limpiarEstadosAntiguos } = require("../utils");
const { addRegistro } = require("../storage");

// Estado específico para el flujo de vacaciones
const estadosVacaciones = {};

// 🧹 Limpieza periódica de estados huérfanos de vacaciones
// (mismo criterio que estadoUsuario: 15 min de inactividad, revisión cada 5 min)
setInterval(() => {
  limpiarEstadosAntiguos(estadosVacaciones, 15 * 60 * 1000);
}, 5 * 60 * 1000);

// 👉 Iniciar flujo de vacaciones
bot.onText(/^🏖️ Registrar vacaciones$/, (msg) => {
  const userId = msg.from.id;
  const empleado = EMPLEADOS[userId];
  if (!empleado || msg.from.is_bot) return;

  estadosVacaciones[userId] = {
    paso: 1,
    updatedAt: Date.now()
  };

  bot.sendMessage(
    msg.chat.id,
    "📅 ¿Desde qué fecha comienzan tus vacaciones? (DD/MM/AAAA)"
  );
});

// 👉 Manejo del flujo de vacaciones
bot.on("message", async (msg) => {
  const userId = msg.from.id;
  const estado = estadosVacaciones[userId];
  if (!estado || msg.from.is_bot) return;

  const chatId = msg.chat.id;
  const empleado = EMPLEADOS[userId];
  if (!empleado) {
    delete estadosVacaciones[userId];
    return;
  }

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
    estado.updatedAt = Date.now(); // 👈 actualizamos último movimiento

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
    estado.updatedAt = Date.now(); // 👈 seguimos manteniendo vivo el estado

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
      bot.sendMessage(chatId, "❌ Registro de vacaciones cancelado.", {
        reply_markup: { remove_keyboard: true }
      });
      delete estadosVacaciones[userId];
      return refrescarTeclado(chatId);
    }

    if (texto === "✅ Aceptar") {
      const [di, mi, ai] = fechaInicio.split("/").map(Number);
      const [df, mf, af] = fechaFin.split("/").map(Number);

      const inicio = new Date(ai, mi - 1, di);
      const fin = new Date(af, mf - 1, df);

      if (fin < inicio) {
        bot.sendMessage(
          chatId,
          "❗ La fecha final no puede ser anterior a la inicial. Intenta de nuevo.",
          { reply_markup: { remove_keyboard: true } }
        );
        delete estadosVacaciones[userId];
        return refrescarTeclado(chatId);
      }

      const msPorDia = 1000 * 60 * 60 * 24;
      const dias = Math.floor((fin - inicio) / msPorDia) + 1;

      const mensajeCanal =
        `📢 *Registro de vacaciones*\n\n` +
        `👷 *Empleado:* ${nombre}\n` +
        `📅 *Desde:* ${fechaInicio}\n` +
        `📅 *Hasta:* ${fechaFin}\n` +
        `☀️ *Total:* ${dias} días`;

      const mensajeUsuario =
        `✅ Vacaciones registradas del ${fechaInicio} al ${fechaFin} (${dias} días).`;

      // Enviar confirmaciones
      await bot.sendMessage(chatId, mensajeUsuario, {
        reply_markup: { remove_keyboard: true }
      });
      await bot.sendMessage(canalId, mensajeCanal, { parse_mode: "Markdown" });

      // 💾 Registrar en registros.json UN REGISTRO POR CADA DÍA DE VACACIONES
      // para que aparezca en resumen diario y mensual
      const opcionesFecha = {
        timeZone: "Europe/Madrid"
      };

      const fechaFormateador = new Intl.DateTimeFormat("es-ES", opcionesFecha);

      for (
        let d = new Date(inicio.getTime());
        d <= fin;
        d = new Date(d.getTime() + msPorDia)
      ) {
        const fechaDia = fechaFormateador.format(d); // "DD/MM/AAAA"

        addRegistro({
          userId,
          tipo: "Vacaciones",
          fecha: fechaDia
        });
      }

      delete estadosVacaciones[userId];
      return refrescarTeclado(chatId);
    }
  }
});
