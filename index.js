// index.js para Background Worker en Render con long polling (NO Webhook)
const bot = require("./bot");
const sheets = require("./sheets");
const { EMPLEADOS } = require("./config");

const { handleEntrada } = require("./handlers/entrada");
const { handleSalida } = require("./handlers/salida");
const { mostrarSolicitudAdelanto, procesarAdelanto } = require("./handlers/adelanto");
const { handleAusencia } = require("./handlers/ausencia");
const { handleUbicacion } = require("./handlers/ubicacion");
const { handleResumen } = require("./handlers/resumen");







const auth = new google.auth.GoogleAuth({
  credentials: GOOGLE_CREDENTIALS,
  scopes: ["https://www.googleapis.com/auth/spreadsheets"]
});
const sheets = google.sheets({ version: "v4", auth });

const { refrescarTeclado, guardarEnSheet } = require("./utils");

const { handleStart } = require("./handlers/start");
bot.onText(/\/start/, handleStart);



bot.on("message", async (msg) => {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const empleado = EMPLEADOS[userId];
  if (!empleado || msg.from.is_bot) return;

  const nombre = empleado.nombre;
  const canalId = empleado.canal_id;
  const texto = msg.text?.trim();
  if (texto === "📋 Menú") {
  return bot.sendMessage(chatId, "Acciones disponibles 👇", {
    reply_markup: {
      keyboard: [
        [{ text: "🟢 Entrada" }],
        [{ text: "🔴 Salida" }],
        [{ text: "💰 Adelanto" }],
        [{ text: "🚫 No trabajo hoy" }],
        [{ text: "📊 Resumen" }],
        [{ text: "❌ Cancelar" }],
        [{ text: "/ayuda" }]
      ],
      resize_keyboard: true,
      one_time_keyboard: false
    }
  });
}

  const ahora = new Date();
  const fecha = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid" }).format(ahora);
  const hora = ahora.toLocaleTimeString("es-ES", { timeZone: "Europe/Madrid", hour12: false });

if (texto === "💰 Adelanto") {
  return mostrarSolicitudAdelanto(chatId);
}

if (msg.reply_to_message?.text.includes("💶 ¿Cuánto dinero necesitas?")) {
  return procesarAdelanto(msg, texto, ahora);
}

  const cantidad = parseFloat(adelantoTexto.replace(",", "."));

  const detalleAdelanto =
    `💸 Adelanto solicitado\n` +
    `👷 Empleado: ${nombre}\n` +
    `📅 Fecha: ${fecha}\n` +
    `🕒 Hora: ${hora}\n` +
    `💰 Importe: ${cantidad.toFixed(2)} €`;

  const mensaje =
    `💸 *He recibido un adelanto*\n\n` +
    `👷 *Empleado:* ${nombre}\n📅 *Fecha:* ${fecha}\n🕒 *Hora:* ${hora}\n💰 *Importe:* ${cantidad.toFixed(2)} €`;

  await guardarEnSheet(empleado, fecha, hora, "Adelanto", detalleAdelanto);
  await bot.sendMessage(canalId, mensaje, { parse_mode: "Markdown" });

  await bot.sendMessage(chatId, "✅ Adelanto registrado correctamente.");
  await refrescarTeclado(chatId); // <-- Esto mostrará el botón azul

  return;
}


  if (texto === "🟢 Entrada") {
  return handleEntrada(msg, ahora);
}

if (texto === "🔴 Salida") {
  return handleSalida(msg, ahora);
}



  if (texto === "🚫 No trabajo hoy") {
  return handleAusencia(msg, ahora);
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

bot.onText(/📊 Resumen/, handleResumen);


bot.on("location", (msg) => {
  const ahora = new Date();
  handleUbicacion(msg, ahora);
});



bot.onText(/\/ayuda/, async (msg) => {
  const chatId = msg.chat.id;
  const ayudaTexto = `ℹ️ *Ayuda del Bot Verilabor*\n\n` +
    `Estas son las funciones disponibles:\n\n` +
    `🟢 *Entrada*: Registra tu hora de entrada al trabajo. Luego debes enviar tu ubicación.\n` +
    `🔴 *Salida*: Registra tu hora de salida. También te pedirá tu ubicación.\n` +
    `💰 *Adelanto*: Solicita un adelanto especificando la cantidad. Se notificará a la empresa.\n` +
    `🚫 *No trabajo hoy*: Marca tu ausencia en el día actual.\n` +
    `📊 *Resumen*: Muestra un resumen del mes actual (entradas, salidas, ausencias y adelantos).\n\n` +
    `📍 *Ubicación*: Se solicita automáticamente al fichar entrada o salida. Asegúrate de tener el GPS activo.\n\n` +
    `✅ *Menú principal*: Escribe /start para mostrar el menú en cualquier momento.\n\n` +
    `Si tienes dudas, contacta con el administrador.`;

  await bot.sendMessage(chatId, ayudaTexto, { parse_mode: "Markdown" });
});
