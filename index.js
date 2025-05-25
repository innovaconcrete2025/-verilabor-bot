// index.js para Background Worker (sin Express, con long polling)
const TelegramBot = require("node-telegram-bot-api");
const { google } = require("googleapis");

const TELEGRAM_TOKEN = process.env.TELEGRAM_TOKEN;
const GOOGLE_CREDENTIALS = require(`/etc/secrets/${process.env.GOOGLE_CREDENTIALS_PATH}`);

const EMPLEADOS = {
  7094234357: {
    nombre: "Ionut Nicolae",
    canal_id: "-1002533505465",
    sheet_id: "1MuXZKkT-kzg9Xd42jw2W-mKo7SSSkcl8nt1CbRbUW_E"
  }
};

const bot = new TelegramBot(TELEGRAM_TOKEN, { polling: true });

const auth = new google.auth.GoogleAuth({
  credentials: GOOGLE_CREDENTIALS,
  scopes: ["https://www.googleapis.com/auth/spreadsheets"]
});
const sheets = google.sheets({ version: "v4", auth });

function mostrarMenu(chatId) {
  return bot.sendMessage(chatId, "📋 Elige una acción:", {
    reply_markup: {
      keyboard: [
        [{ text: "🟢 Entrada" }],
        [{ text: "🔴 Salida" }],
        [{ text: "💰 Adelanto" }],
        [{ text: "🚫 No trabajo hoy" }],
        [{ text: "📊 Resumen" }]
      ],
      resize_keyboard: true
    }
  });
}

async function guardarEnSheet(empleado, fecha, hora, tipo, detalle) {
  const row = {
    Entrada: [fecha, hora, "🟢 Entrada", "", "", "", ""],
    Salida: [fecha, hora, "", "🔴 Salida", "", "", ""],
    Ubicación: [fecha, hora, "", "", detalle, "", ""],
    Adelanto: [fecha, hora, "", "", "", detalle, ""],
    Resumen: [fecha, hora, "", "", "", "", detalle]
  }[tipo] || [fecha, hora, detalle, "", "", "", ""];

  await sheets.spreadsheets.values.append({
    spreadsheetId: empleado.sheet_id,
    range: "A1:G1",
    valueInputOption: "USER_ENTERED",
    requestBody: { values: [row] }
  });
}

bot.onText(/\/start|📊 Resumen/, async (msg) => {
  await mostrarMenu(msg.chat.id);
});

bot.on("message", async (msg) => {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const empleado = EMPLEADOS[userId];
  if (!empleado || msg.from.is_bot) return;

  const nombre = empleado.nombre;
  const canalId = empleado.canal_id;
  const texto = msg.text?.trim();
  const ahora = new Date();
  const fecha = new Intl.DateTimeFormat("es-ES", {
  timeZone: "Europe/Madrid",
  year: "numeric",
  month: "2-digit",
  day: "2-digit"
}).format(ahora);

const hora = new Intl.DateTimeFormat("es-ES", {
  timeZone: "Europe/Madrid",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false
}).format(ahora);

  if (texto === "💰 Adelanto") {
    return bot.sendMessage(chatId, "💶 ¿Cuánto dinero necesitas?", {
      reply_markup: { force_reply: true }
    });
  }

  if (msg.reply_to_message?.text.includes("💶 ¿Cuánto dinero necesitas?")) {
    const adelanto = texto;
    await guardarEnSheet(empleado, fecha, hora, "Adelanto", `${adelanto} €`);

    const mensaje = `💸 *He recibido un adelanto*\n\n👷 *Empleado:* ${nombre}\n📅 *Fecha:* ${fecha}\n🕒 *Hora:* ${hora}\n💰 *Importe:* ${adelanto}€`;
    await bot.sendMessage(canalId, mensaje, { parse_mode: "Markdown" });
    return mostrarMenu(chatId);
  }

  if (texto === "🟢 Entrada" || texto === "🔴 Salida") {
    const tipo = texto.includes("Entrada") ? "Entrada" : "Salida";
    const icono = tipo === "Entrada" ? "🟢" : "🔴";
    await guardarEnSheet(empleado, fecha, hora, tipo, `${icono} ${tipo}`);

    const mensaje = `🕓 *${icono} ${tipo} registrada*\n\n👷 *Empleado:* ${nombre}\n📅 *Fecha:* ${fecha}\n🕒 *Hora:* ${hora}`;
    await bot.sendMessage(canalId, mensaje, { parse_mode: "Markdown" });

    return bot.sendMessage(chatId, `📍 Ahora envía tu ubicación para completar el fichaje de *${tipo}*`, {
      parse_mode: "Markdown",
      reply_markup: {
        keyboard: [[{ text: "📍 Enviar ubicación", request_location: true }]],
        resize_keyboard: true,
        one_time_keyboard: true
      }
    });
  }

  if (texto === "🚫 No trabajo hoy") {
    await guardarEnSheet(empleado, fecha, hora, "Resumen", "🚫 No trabaja hoy");
    const mensaje = `🚫 *Aviso de ausencia*\n\n👷 *Empleado:* ${nombre}\n📅 *Fecha:* ${fecha}\n🕒 *Hora:* ${hora}\n📌 Ha notificado que no trabajará hoy.`;
    await bot.sendMessage(canalId, mensaje, { parse_mode: "Markdown" });
    return mostrarMenu(chatId);
  }
});

bot.on("location", async (msg) => {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const empleado = EMPLEADOS[userId];
  if (!empleado) return;

  const lat = msg.location.latitude;
  const lon = msg.location.longitude;
  const mapsLink = `https://maps.google.com/?q=${lat},${lon}`;
  const fecha = new Date().toLocaleDateString("es-ES");
  const hora = new Date().toTimeString().split(" ")[0];
  const nombre = empleado.nombre;
  const canalId = empleado.canal_id;

  await guardarEnSheet(empleado, fecha, hora, "Ubicación", mapsLink);

  const mensaje = `📍 *Ubicación registrada*\n\n👷 *Empleado:* ${nombre}\n📅 *Fecha:* ${fecha}\n🕒 *Hora:* ${hora}\n🌍 [Ver ubicación](${mapsLink})`;
  await bot.sendMessage(canalId, mensaje, { parse_mode: "Markdown" });
  await mostrarMenu(chatId);
});
