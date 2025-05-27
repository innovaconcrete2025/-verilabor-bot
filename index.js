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
const { handleAyuda } = require("./handlers/ayuda");
const { refrescarTeclado, guardarEnSheet } = require("./utils");
const { iniciarEntrada } = require("./handlers/entrada");
const { handleStart } = require("./handlers/start");

const estadoUsuario = {};

bot.onText(/\/start/, handleStart);
bot.on("message", async (msg) => {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const empleado = EMPLEADOS[userId];
  if (!empleado || msg.from.is_bot) return;
  const nombre = empleado.nombre;
  const canalId = empleado.canal_id;
  const texto = msg.text?.trim();
  const { handleEntrada, estadoUsuario } = require("./handlers/entrada"); 
  if (texto === "📋 Menú") {
  return bot.sendMessage(chatId, "✅ Menú principal:", {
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

  if (texto === "🟢 Entrada") {
  return iniciarEntrada(msg, ahora, estadoUsuario); // ✅ nuevo flujo modular
}

  if (texto === "✅ Aceptar" && estadoUsuario[userId]) {
  const { tipo, fecha, hora } = estadoUsuario[userId];
  const nombre = empleado.nombre;
  const canalId = empleado.canal_id;

  await guardarEnSheet(empleado, fecha, hora, tipo, `🟢 Entrada`);

  const mensaje = `🕓 *🟢 Entrada registrada*\n\n👷 *Empleado:* ${nombre}\n📅 *Fecha:* ${fecha}\n🕒 *Hora:* ${hora}`;
  await bot.sendMessage(canalId, mensaje, { parse_mode: "Markdown" });

  await bot.sendMessage(chatId, "✅ Entrada registrada correctamente.");
  delete estadoUsuario[userId];
  return refrescarTeclado(chatId);
}

if (texto === "❌ Cancelar") {
  delete estadoUsuario[userId];
  await bot.sendMessage(chatId, "❌ Acción cancelada.");
  return refrescarTeclado(chatId);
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
bot.onText(/\/ayuda/, handleAyuda);

bot.onText(/\/menu/, (msg) => {
  const chatId = msg.chat.id;
  return refrescarTeclado(chatId);
});

bot.setMyCommands([
  { command: "start", description: "Iniciar bot y mostrar menú" },
  { command: "ayuda", description: "Ver ayuda del bot" }
]);
