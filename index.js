// index.js para Background Worker en Render con long polling (NO Webhook)
const bot = require("./bot");
const sheets = require("./sheets");
const { EMPLEADOS } = require("./config");
const { handleStart } = require("./handlers/start");
const { handleEntrada } = require("./handlers/entrada");
const { iniciarEntrada } = require("./handlers/entrada");
const { handleSalida } = require("./handlers/salida");
const { iniciarSalida } = require("./handlers/salida");
const {
  mostrarSolicitudAdelanto,
  procesarAdelanto,
  confirmarAdelanto,
  cancelarAdelanto
} = require("./handlers/adelanto");

const { handleAusencia } = require("./handlers/ausencia");
const { handleUbicacion } = require("./handlers/ubicacion");
const { handleResumen } = require("./handlers/resumen");
const { handleAyuda } = require("./handlers/ayuda");
const { refrescarTeclado, guardarEnSheet } = require("./utils");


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
  return mostrarSolicitudAdelanto(chatId, userId, estadoUsuario);
}
if (msg.reply_to_message?.text.includes("💶 ¿Cuánto dinero necesitas?")) {
  return procesarAdelanto(msg, texto, ahora, estadoUsuario);
}
if (texto === "✅ Aceptar" && estadoUsuario[userId]) {
  const datos = estadoUsuario[userId];
  const { tipo, fecha, hora, ubicacion, resumenTexto } = datos;

  if (tipo === "Entrada" || tipo === "Salida") {
    if (!ubicacion) {
      await bot.sendMessage(chatId, "⚠️ No se detectó ubicación. Intenta de nuevo.");
      delete estadoUsuario[userId];
      return refrescarTeclado(chatId);
    }

    const mapsLink = `https://maps.google.com/?q=${ubicacion.lat},${ubicacion.lon}`;
    const nombre = empleado.nombre;
    const canalId = empleado.canal_id;

    const detalle =
      `🕓 ${tipo === "Entrada" ? "🟢" : "🔴"} ${tipo} registrada\n` +
      `👷 Empleado: ${nombre}\n` +
      `📅 Fecha: ${fecha}\n` +
      `🕒 Hora: ${hora}\n` +
      `🌍 Ver ubicación: ${mapsLink}`;

    const mensaje =
      `🕓 *${tipo === "Entrada" ? "🟢" : "🔴"} ${tipo} registrada*\n\n` +
      `👷 *Empleado:* ${nombre}\n📅 *Fecha:* ${fecha}\n🕒 *Hora:* ${hora}\n🌍 [Ver ubicación](${mapsLink})`;

    await guardarEnSheet(empleado, fecha, hora, tipo, detalle);
    await bot.sendMessage(canalId, mensaje, { parse_mode: "Markdown" });

    await bot.sendMessage(chatId, `✅ ${tipo} registrada correctamente.`, {
      reply_markup: { remove_keyboard: true }
    });

    delete estadoUsuario[userId];
    await refrescarTeclado(chatId);
    return;
  }
  if (tipo === "Ausencia") {
  const nombre = empleado.nombre;
  const canalId = empleado.canal_id;

  const mensaje = `🚫 *Aviso de ausencia*\n\n👷 *Empleado:* ${nombre}\n📅 *Fecha:* ${fecha}\n🕒 *Hora:* ${hora}\n📌 Ha notificado que no trabajará hoy.`;

  await guardarEnSheet(empleado, fecha, hora, "Ausencia", mensaje);
  await bot.sendMessage(canalId, mensaje, { parse_mode: "Markdown" });

  await bot.sendMessage(chatId, "✅ Ausencia registrada correctamente.", {
    reply_markup: { remove_keyboard: true }
  });

  delete estadoUsuario[userId];
  await refrescarTeclado(chatId);
  return;
}

  if (tipo === "Adelanto") {
    return confirmarAdelanto(msg, estadoUsuario);
  }
  if (tipo === "Resumen") {
    const { resumenTexto } = datos;
    const canalId = empleado.canal_id;
    const sheetId = empleado.sheet_id;

    await bot.sendMessage(canalId, resumenTexto, { parse_mode: "Markdown" });

    await sheets.spreadsheets.values.append({
      spreadsheetId: sheetId,
      range: "A1:H1",
      valueInputOption: "USER_ENTERED",
      requestBody: {
        values: [[fecha, hora, "", "", "", "", "", resumenTexto]]
      }
    });

    await bot.sendMessage(chatId, "✅ Resumen registrado correctamente.", {
      reply_markup: { remove_keyboard: true }
    });

    delete estadoUsuario[userId];
    await refrescarTeclado(chatId);
    return;
  }

}

if (texto === "❌ Cancelar") {
  return cancelarAdelanto(msg, estadoUsuario);
}

if (texto === "🟢 Entrada") {
  return iniciarEntrada(msg, ahora, estadoUsuario);
}


if (texto === "❌ Cancelar") {
  delete estadoUsuario[userId];
  await bot.sendMessage(chatId, "❌ Acción cancelada.");
  return refrescarTeclado(chatId);
}

if (texto === "🔴 Salida") {
  return iniciarSalida(msg, ahora, estadoUsuario);
}
if (texto === "🚫 No trabajo hoy") {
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

bot.on("location", (msg) => {
  const ahora = new Date();
  handleUbicacion(msg, ahora, estadoUsuario); 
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
