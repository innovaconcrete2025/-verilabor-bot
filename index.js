const express = require("express");
const bodyParser = require("body-parser");
const axios = require("axios");
const fs = require("fs");
const { google } = require("googleapis");
const cron = require("node-cron");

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
app.use(express.json());

async function guardarEnSheet(empleado, fecha, hora, tipo, detalle) {
  let values = [];

  if (tipo === "Entrada") {
    values = [[fecha, hora, "🟢 Entrada", "", "", "", ""]];
  } else if (tipo === "Salida") {
    values = [[fecha, hora, "", "🔴 Salida", "", "", ""]];
  } else if (tipo === "Ubicación") {
    values = [[fecha, hora, "", "", detalle, "", ""]];
  } else if (tipo === "Adelanto") {
    values = [[fecha, hora, "", "", "", detalle, ""]];
  } else if (tipo === "Resumen") {
    values = [[fecha, hora, "", "", "", "", detalle]];
  } else {
    values = [[fecha, hora, detalle, "", "", "", ""]];
  }

  await sheets.spreadsheets.values.append({
    spreadsheetId: empleado.sheet_id,
    range: "A1:G1",
    valueInputOption: "USER_ENTERED",
    requestBody: { values }
  });
}

async function procesarFichaje(empleado, chatId, canalId, tipoFichaje) {
  const fechaObj = new Date();
  const fecha = fechaObj.toLocaleDateString("es-ES");
  const hora = fechaObj.toTimeString().split(" ")[0];
  const nombre = empleado.nombre;

  await guardarEnSheet(empleado, fecha, hora, tipoFichaje, tipoFichaje === "Entrada" ? "🟢 Entrada" : "🔴 Salida");

  const mensaje = `🕓 *${tipoFichaje === "Entrada" ? "🟢 Entrada" : "🔴 Salida"} registrada*

👷 *Empleado:* ${nombre}
📅 *Fecha:* ${fecha}
🕒 *Hora:* ${hora}`;

  await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
    chat_id: canalId,
    text: mensaje,
    parse_mode: "Markdown"
  });

  await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
    chat_id: chatId,
    text: `📍 Ahora envía tu ubicación para completar el fichaje de *${tipoFichaje}*`,
    parse_mode: "Markdown",
    reply_markup: {
      keyboard: [[{ text: "📍 Enviar ubicación", request_location: true }]],
      resize_keyboard: true,
      one_time_keyboard: true
    }
  });
}

function mostrarMenu(chatId) {
  return axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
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

  if (texto === "💰 adelanto") {
    await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
      chat_id: chatId,
      text: "💶 ¿Cuánto dinero necesitas?",
      reply_markup: { force_reply: true }
    });
    return res.send("OK");
  }

  if (msg.reply_to_message && msg.reply_to_message.text.includes("💶 ¿Cuánto dinero necesitas?")) {
    const adelanto = texto;
    const mensaje = `💸 *He recibido un adelanto*

👷 *Empleado:* ${nombre}
📅 *Fecha:* ${fecha}
🕒 *Hora:* ${hora}
💰 *Importe:* ${adelanto}€`;

    await guardarEnSheet(empleado, fecha, hora, "Adelanto", `${adelanto} €`);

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
    const mensaje = `🚫 *Aviso de ausencia*

👷 *Empleado:* ${nombre}
📅 *Fecha:* ${fecha}
🕒 *Hora:* ${hora}
📌 Ha notificado que no trabajará hoy.`;

    await guardarEnSheet(empleado, fecha, hora, "Resumen", "🚫 No trabaja hoy");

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

    const mensaje = `📍 *Ubicación registrada*

👷 *Empleado:* ${nombre}
📅 *Fecha:* ${fecha}
🕒 *Hora:* ${hora}
🌍 [Ver ubicación](${mapsLink})`;

    await guardarEnSheet(empleado, fecha, hora, "Ubicación", mapsLink);

    await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
      chat_id: canalId,
      text: mensaje,
      parse_mode: "Markdown"
    });

    await mostrarMenu(chatId);
    return res.send("OK");
  }

  if (texto === "/start" || texto === "📊 resumen") {
    await mostrarMenu(chatId);
    return res.send("OK");
  }

  res.send("OK");
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Bot Verilabor activo en el puerto ${PORT}`);
});
