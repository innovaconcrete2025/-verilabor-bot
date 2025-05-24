const express = require("express");
const bodyParser = require("body-parser");
const axios = require("axios");
const fs = require("fs");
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

const SCOPES = ["https://www.googleapis.com/auth/spreadsheets"];
const auth = new google.auth.GoogleAuth({
  credentials: GOOGLE_CREDENTIALS,
  scopes: SCOPES
});
const sheets = google.sheets({ version: "v4", auth });

const app = express();
app.use(bodyParser.json());

async function guardarEnSheet(empleado, fecha, hora, tipo, detalle) {
  const values = [[fecha, hora, tipo, detalle]];
  await sheets.spreadsheets.values.append({
    spreadsheetId: empleado.sheet_id,
    range: "A1:D1",
    valueInputOption: "USER_ENTERED",
    requestBody: { values }
  });
}

app.post("/", async (req, res) => {
  const msg = req.body.message;
  if (!msg || msg.from.is_bot) return res.sendStatus(200);

  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const empleado = EMPLEADOS[userId];
  if (!empleado) return res.send("Usuario no autorizado");

  const nombre = empleado.nombre;
  const canalId = empleado.canal_id;
  const texto = msg.text ? msg.text.trim().toLowerCase() : '';
  const fechaObj = new Date();
  const hora = fechaObj.toTimeString().split(" ")[0];
  const fecha = fechaObj.toLocaleDateString("es-ES");

  // Adelanto
  if (texto === "💰 adelanto") {
    await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
      chat_id: chatId,
      text: "💶 ¿Cuánto dinero necesitas?",
      reply_markup: { force_reply: true }
    });
    return res.send("OK");
  }

  // Respuesta al adelanto
  if (msg.reply_to_message && msg.reply_to_message.text.includes("💶 ¿Cuánto dinero necesitas?")) {
    const adelanto = texto;
    const mensaje = `💸 *He recibido un adelanto*

👷 *Empleado:* ${nombre}
📅 *Fecha:* ${fecha}
🕒 *Hora:* ${hora}
💰 *Importe:* ${adelanto}€`;

    await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
      chat_id: canalId,
      text: mensaje,
      parse_mode: "Markdown"
    });

    await guardarEnSheet(empleado, fecha, hora, "Adelanto", `${adelanto} €`);
    return res.send("OK");
  }

  // Fichaje con ubicación (Entrada o Salida)
  if (msg.location) {
    const lat = msg.location.latitude;
    const lon = msg.location.longitude;
    const mapsLink = `https://maps.google.com/?q=${lat},${lon}`;
    const mensajeOriginal = msg.reply_to_message?.text || "";

    let tipo = "Ubicación";
    if (mensajeOriginal.includes("🔛 Entrada")) tipo = "Entrada";
    if (mensajeOriginal.includes("🔚 Salida")) tipo = "Salida";

    const mensaje = `🕓 *${tipo} registrada*

👷 *Empleado:* ${nombre}
📅 *Fecha:* ${fecha}
🕒 *Hora:* ${hora}
🌍 [Ver ubicación](${mapsLink})`;

    await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
      chat_id: canalId,
      text: mensaje,
      parse_mode: "Markdown"
    });

    await guardarEnSheet(empleado, fecha, hora, tipo, mapsLink);
    return res.send("OK");
  }

  // Ausencia
  if (texto === "🚫 no trabajo hoy") {
    const mensaje = `🚫 *Aviso de ausencia*

👷 *Empleado:* ${nombre}
📅 *Fecha:* ${fecha}
🕒 *Hora:* ${hora}
📌 Ha notificado que no trabajará hoy.`;

    await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
      chat_id: canalId,
      text: mensaje,
      parse_mode: "Markdown"
    });

    await guardarEnSheet(empleado, fecha, hora, "Ausencia", "No trabaja hoy");
    return res.send("OK");
  }

  // /start - mostrar botones
  if (texto === "/start") {
    await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
      chat_id: chatId,
      text: "📋 Elige una acción:",
      reply_markup: {
        keyboard: [
          [{ text: "🔛 Entrada", request_location: true }],
          [{ text: "🔚 Salida", request_location: true }],
          [{ text: "💰 Adelanto" }],
          [{ text: "🚫 No trabajo hoy" }]
        ],
        resize_keyboard: true
      }
    });
    return res.send("OK");
  }

  res.send("OK");
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log("Bot Verilabor con Google Sheets activo en puerto", PORT);
});
