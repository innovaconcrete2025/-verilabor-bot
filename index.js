// index.js para Background Worker en Render con long polling (NO Webhook)
const bot = require("./bot");
const { EMPLEADOS } = require("./config");
const { handleStart } = require("./handlers/start");
const { iniciarEntrada, confirmarEntrada } = require("./handlers/entrada");
const { iniciarSalida, confirmarSalida } = require("./handlers/salida");
const {
  iniciarSalidaUrgente,
  procesarMotivoSalidaUrgente,
  confirmarSalidaUrgente,
  cancelarSalidaUrgente
} = require("./handlers/salida_urgente");

const {
  mostrarSolicitudAdelanto,
  procesarAdelanto,
  confirmarAdelanto,
  cancelarAdelanto
} = require("./handlers/adelanto");

const {
  handleAusencia,
  procesarFechaAusencia,
  confirmarAusencia,
  cancelarAusencia
} = require("./handlers/ausencia");
const { handleUbicacion } = require("./handlers/ubicacion");
require("./handlers/vacaciones");

const {
  handleResumen,
  confirmarResumen,
  cancelarResumen
} = require("./handlers/resumen");
const { generarResumenMensual } = require("./handlers/resumen_mensual");
const { handleAyuda } = require("./handlers/ayuda");

// 👇 NUEVO: importamos el scheduler
const { startSchedulers } = require("./scheduler");

// 👇 Antes solo importabas refrescarTeclado
const { refrescarTeclado, limpiarEstadosAntiguos } = require("./utils");

// 🧠 Estado en memoria por usuario
const estadoUsuario = {};

// 🧹 Limpieza periódica de estados huérfanos
// Cada 5 minutos limpia estados con más de 15 minutos sin actividad
setInterval(() => {
  limpiarEstadosAntiguos(estadoUsuario, 15 * 60 * 1000);
}, 5 * 60 * 1000);

bot.onText(/\/start/, handleStart);

bot.on("message", async (msg) => {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const empleado = EMPLEADOS[userId];
  if (!empleado || msg.from.is_bot) return;
  const nombre = empleado.nombre;
  const canalId = empleado.canal_id;
  const texto = msg.text?.trim();

  // 👉 Comandos principales que NO deben interpretarse como una fecha
  const COMANDOS_PRINCIPALES = [
    "🟢 Entrada",
    "🔴 Salida",
    "🔺 Salida urgente",
    "💰 Adelanto",
    "🚫 Avisar ausencia",
    "📊 Resumen",
    "📅 Resumen mensual",
    "❌ Cancelar",
    "📋 Menú",
    "/start",
    "/menu",
    "/ayuda"
  ];

  if (texto === "📋 Menú") {
    return bot.sendMessage(chatId, "✅ Menú principal:", {
      reply_markup: {
        keyboard: [
          [{ text: "🟢 Entrada" }],
          [{ text: "🔴 Salida" }],
          [{ text: "🔺 Salida urgente" }],
          [{ text: "💰 Adelanto" }],
          [{ text: "🚫 Avisar ausencia" }],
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

  const ahora = new Date();
  const fecha = new Intl.DateTimeFormat("es-ES", {
    timeZone: "Europe/Madrid"
  }).format(ahora);
  const hora = ahora.toLocaleTimeString("es-ES", {
    timeZone: "Europe/Madrid",
    hour12: false
  });

  // 👉 Paso intermedio: elección de fecha para ausencia
  // Solo tratamos el texto como fecha si NO es un comando del menú
  if (
    estadoUsuario[userId]?.tipo === "Ausencia" &&
    estadoUsuario[userId]?.esperandoFecha &&
    texto &&
    !COMANDOS_PRINCIPALES.includes(texto)
  ) {
    return procesarFechaAusencia(msg, texto, ahora, estadoUsuario);
  }

  if (texto === "💰 Adelanto") {
    return mostrarSolicitudAdelanto(chatId, userId, estadoUsuario);
  }

  if (msg.reply_to_message?.text.includes("💶 ¿Qué importe te han entregado?")) {
    return procesarAdelanto(msg, texto, ahora, estadoUsuario);
  }

  if (texto === "✅ Aceptar" && estadoUsuario[userId]) {
    const datos = estadoUsuario[userId];
    const { tipo, fecha, hora, ubicacion, resumenTexto } = datos;

    if (tipo === "Entrada") {
      return confirmarEntrada(msg, estadoUsuario);
    }

    if (tipo === "Salida") {
      return confirmarSalida(msg, estadoUsuario);
    }

    if (tipo === "Ausencia") {
      return confirmarAusencia(msg, estadoUsuario);
    }

    if (tipo === "Adelanto") {
      return confirmarAdelanto(msg, estadoUsuario);
    }

    if (tipo === "Resumen") {
      return confirmarResumen(msg, estadoUsuario);
    }
  }

  if (texto === "❌ Cancelar") {
    if (estadoUsuario[userId]?.tipo === "Adelanto") {
      return cancelarAdelanto(msg, estadoUsuario);
    }

    if (estadoUsuario[userId]?.tipo === "Ausencia") {
      return cancelarAusencia(msg, estadoUsuario);
    }

    delete estadoUsuario[userId];
    await bot.sendMessage(chatId, "❌ Acción cancelada.");
    return refrescarTeclado(chatId);
  }

  if (estadoUsuario[userId]?.tipo === "Resumen") {
    return cancelarResumen(msg, estadoUsuario);
  }

  if (texto === "🟢 Entrada") {
    return iniciarEntrada(msg, ahora, estadoUsuario);
  }

  if (texto === "🔴 Salida") {
    return iniciarSalida(msg, ahora, estadoUsuario);
  }

  if (texto === "🔺 Salida urgente") {
    return iniciarSalidaUrgente(msg, ahora, estadoUsuario);
  }

  if (
    estadoUsuario[userId]?.tipo === "SalidaUrgente" &&
    estadoUsuario[userId]?.esperandoMotivo
  ) {
    return procesarMotivoSalidaUrgente(msg, estadoUsuario);
  }

  if (texto === "📅 Resumen mensual") {
    const dia = ahora.getDate();

    if (dia === 1) {
      await bot.sendMessage(chatId, "⏳ Generando resumen mensual...");
      await generarResumenMensual();
    } else {
      await bot.sendMessage(
        chatId,
        "⚠️ El resumen mensual solo puede generarse el *día 1* del mes.",
        {
          parse_mode: "Markdown"
        }
      );
    }
    return;
  }

  if (estadoUsuario[userId]?.tipo === "SalidaUrgente" && texto === "✅ Aceptar") {
    return confirmarSalidaUrgente(msg, estadoUsuario);
  }

  if (estadoUsuario[userId]?.tipo === "SalidaUrgente" && texto === "❌ Cancelar") {
    return cancelarSalidaUrgente(msg, estadoUsuario);
  }

  if (texto?.includes("Avisar ausencia")) {
    return handleAusencia(msg, ahora, estadoUsuario);
  }
});

function esFechaValidaDelMes(fechaTexto, mesActual, añoActual) {
  const partes = fechaTexto.split("/");
  if (partes.length !== 3) return false;
  const [dia, mes, año] = partes.map(Number);
  if (!dia || !mes || !año) return false;
  const fecha = new Date(año, mes - 1, dia);
  return (
    fecha instanceof Date &&
    !isNaN(fecha) &&
    fecha.getMonth() + 1 === mesActual &&
    fecha.getFullYear() === añoActual
  );
}

bot.onText(/📊 Resumen/, (msg) => {
  const ahora = new Date();
  return handleResumen(msg, estadoUsuario);
});

bot.on("location", async (msg) => {
  const ahora = new Date();
  const userId = msg.from.id;

  try {
    // 👉 Si es salida urgente, guarda ubicación y pide el motivo
    if (
      estadoUsuario[userId]?.tipo === "SalidaUrgente" &&
      estadoUsuario[userId]?.esperandoUbicacion
    ) {
      estadoUsuario[userId].ubicacion = msg.location;
      estadoUsuario[userId].esperandoUbicacion = false;
      estadoUsuario[userId].esperandoMotivo = true;
      estadoUsuario[userId].updatedAt = Date.now(); // 🔄 refrescamos estado

      return bot.sendMessage(msg.chat.id, "📝 Escribe el motivo de la salida urgente:");
    }

    // 👉 Si no, procesa ubicación como siempre (entrada o salida normales)
    await handleUbicacion(msg, ahora, estadoUsuario);
  } catch (err) {
    console.error("Error procesando ubicación:", err);
    await bot.sendMessage(
      msg.chat.id,
      "⚠️ Ha ocurrido un error al procesar tu ubicación. Intenta de nuevo."
    );
  }
});

bot.onText(/\/ayuda/, handleAyuda);

bot.onText(/\/menu/, (msg) => {
  const chatId = msg.chat.id;
  return refrescarTeclado(chatId);
});

function esUltimoDiaDelMesHoy() {
  const ahora = new Date();
  const hoy = ahora.getDate();
  const mes = ahora.getMonth();
  const año = ahora.getFullYear();
  const ultimoDia = new Date(año, mes + 1, 0).getDate();
  return hoy === ultimoDia;
}

// ⏰ Ejecutar cada minuto para verificar si es momento del resumen mensual
setInterval(async () => {
  const ahora = new Date();
  const hora = ahora.getHours();
  const minutos = ahora.getMinutes();

  if (esUltimoDiaDelMesHoy() && hora === 23 && minutos === 59) {
    console.log("📅 Ejecutando resumen mensual automático...");
    await generarResumenMensual();
  }
}, 1000 * 60); // Cada minuto

// 👇 NUEVO: arrancamos los recordatorios automáticos
startSchedulers(bot);

bot.setMyCommands([
  { command: "start", description: "Iniciar bot y mostrar menú" },
  { command: "ayuda", description: "Ver ayuda del bot" }
]);
