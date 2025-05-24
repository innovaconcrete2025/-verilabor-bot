const express = require("express");
const axios = require("axios");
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

const auth = new google.auth.GoogleAuth({
  credentials: GOOGLE_CREDENTIALS,
  scopes: ["https://www.googleapis.com/auth/spreadsheets"]
});
const sheets = google.sheets({ version: "v4", auth });

const app = express();
app.use(express.json());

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

async function mostrarMenu(chatId) {
  await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
    chat_id: chatId,
    text: "📋 Elige una acción:",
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

async function procesarFichaje(empleado, chatId, canalId, tipo) {
  const fecha = new Date().toLocaleDateString("es-ES");
  const hora = new Date().toTimeString().split(" ")[0];
  const nombre = empleado.nombre;
  const icono = tipo === "Entrada" ? "🟢" : "🔴";

  await guardarEnSheet(empleado, fecha, hora, tipo, `${icono} ${tipo}`);

  const mensaje = `🕓 *${icono} ${tipo} registrada*\n\n👷 *Empleado:* ${nombre}\n📅 *Fecha:* ${fecha}\n🕒 *Hora:* ${hora}`;

  await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
    chat_id: canalId,
    text: mensaje,
    parse_mode: "Markdown"
  });

  await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
    chat_id: chatId,
    text: `📍 Ahora envía tu ubicación para completar el fichaje de *${tipo}*`,
    parse_mode: "Markdown",
    reply_markup: {
      keyboard: [[{ text: "📍 Enviar ubicación", request_location: true }]],
      resize_keyboard: true,
      one_time_keyboard: true
    }
  });
}

app.post("/", async (req, res) => {
  const msg = req.body.message;
  if (!msg || msg.from.is_bot) return res.sendStatus(200);

  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const empleado = EMPLEADOS[userId];
  if (!empleado) return res.send("Usuario no autorizado");

  const texto = msg.text ? msg.text.trim().toLowerCase() : "";
  const fecha = new Date().toLocaleDateString("es-ES");
  const hora = new Date().toTimeString().split(" ")[0];
  const canalId = empleado.canal_id;
  const nombre = empleado.nombre;

  if (texto === "/start" || texto === "📊 resumen") {
    await mostrarMenu(chatId);
    return res.send("OK");
  }

  if (texto === "💰 adelanto") {
    await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
      chat_id: chatId,
      text: "💶 ¿Cuánto dinero necesitas?",
      reply_markup: { force_reply: true }
    });
    return res.send("OK");
  }

  if (msg.reply_to_message?.text.includes("💶 ¿Cuánto dinero necesitas?")) {
    const importe = texto;
    await guardarEnSheet(empleado, fecha, hora, "Adelanto", `${importe} €`);

    const mensaje = `💸 *He recibido un adelanto*\n\n👷 *Empleado:* ${nombre}\n📅 *Fecha:* ${fecha}\n🕒 *Hora:* ${hora}\n💰 *Importe:* ${importe}€`;

    await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
      chat_id: canalId,
      text: mensaje,
      parse_mode: "Markdown"
    });

    await mostrarMenu(chatId);
    return res.send("OK");
  }

  if (texto === "🟢 entrada") {
    await procesarFichaje(empleado, chatId, canalId, "Entrada");
    return res.send("OK");
  }

  if (texto === "🔴 salida") {
    await procesarFichaje(empleado, chatId, canalId, "Salida");
    return res.send("OK");
  }

  if (texto === "🚫 no trabajo hoy") {
    await guardarEnSheet(empleado, fecha, hora, "Resumen", "🚫 No trabaja hoy");

    const mensaje = `🚫 *Aviso de ausencia*\n\n👷 *Empleado:* ${nombre}\n📅 *Fecha:* ${fecha}\n🕒 *Hora:* ${hora}\n📌 Ha notificado que no trabajará hoy.`;

    await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
      chat_id: canalId,
      text: mensaje,
      parse_mode: "Markdown"
    });

    await mostrarMenu(chatId);
    return res.send("OK");
  }

  if (msg.location) {
    const lat = msg.location.latitude;
    const lon = msg.location.longitude;
    const mapsLink = `https://maps.google.com/?q=${lat},${lon}`;

    await guardarEnSheet(empleado, fecha, hora, "Ubicación", mapsLink);

    const mensaje = `📍 *Ubicación registrada*\n\n👷 *Empleado:* ${nombre}\n📅 *Fecha:* ${fecha}\n🕒 *Hora:* ${hora}\n🌍 [Ver ubicación](${mapsLink})`;

    await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
      chat_id: canalId,
      text: mensaje,
      parse_mode: "Markdown"
    });

    await mostrarMenu(chatId);
    return res.send("OK");
  }

  res.send("OK");
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`✅ Bot Verilabor activo en el puerto ${PORT}`);
});
