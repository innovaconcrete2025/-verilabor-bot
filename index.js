const express = require("express");
const bodyParser = require("body-parser");
const axios = require("axios");
const fs = require("fs");
const { google } = require("googleapis");
const cron = require("node-cron"); // <- añadido para la tarea automática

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

// Función reutilizable de resumen mensual
async function generarResumenMensual(empleado) {
  const now = new Date();
  const mesAnterior = now.getMonth();
  const año = now.getFullYear();

  const mes = mesAnterior === 0 ? 11 : mesAnterior - 1;
  const añoFinal = mesAnterior === 0 ? año - 1 : año;

  const sheetId = empleado.sheet_id;
  const nombre = empleado.nombre;
  const canalId = empleado.canal_id;

  const range = "A1:D1000";

  try {
    const result = await sheets.spreadsheets.values.get({
      spreadsheetId: sheetId,
      range
    });

    const rows = result.data.values || [];

    let entradas = 0;
    let salidas = 0;
    let ausencias = 0;
    let totalAdelantos = 0;

    for (const [fechaTexto, , tipo, detalle] of rows) {
     const [dia, mesStr, añoStr] = fechaTexto.split("/");
     const f = new Date(Number(añoStr), Number(mesStr) - 1, Number(dia));
     if (f.getMonth() !== mes || f.getFullYear() !== añoFinal) continue;

      if (tipo === "Entrada") entradas++;
      if (tipo === "Salida") salidas++;
      if (tipo === "Ausencia") ausencias++;
      if (tipo === "Adelanto") {
        const match = detalle.match(/([\d,.]+)/);
        if (match) totalAdelantos += parseFloat(match[1].replace(",", "."));
      }
    }

    const meses = [
      "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
      "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
    ];

    const nombreMes = meses[mes];
    const mensaje = `📊 *Resumen mensual – ${nombreMes} ${añoFinal}*

👷 *Empleado:* ${nombre}
✅ *Entradas:* ${entradas}
🔚 *Salidas:* ${salidas}
🚫 *Ausencias:* ${ausencias}
💰 *Adelantos:* ${totalAdelantos.toFixed(2)} €`;

    await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
      chat_id: canalId,
      text: mensaje,
      parse_mode: "Markdown"
    });

    console.log(`Resumen mensual enviado para ${nombre}`);
  } catch (err) {
    console.error("Error al generar resumen mensual:", err.message);
  }
}

// Programación automática el día 1 de cada mes a las 00:05
cron.schedule("5 0 1 * *", async () => {
  console.log("⏱ Ejecutando resumen mensual automático...");
  for (const id in EMPLEADOS) {
    await generarResumenMensual(EMPLEADOS[id]);
  }
});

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

  // Comando /resumen manual
  if (texto === "/resumen" || texto === "📊 resumen") {
  await generarResumenMensual(empleado);
  await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
    chat_id: chatId,
    text: "✅ Resumen mensual solicitado. Revisa el canal."
  });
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
        [{ text: "🚫 No trabajo hoy" }],
        [{ text: "📊 Resumen" }]
      ],
      resize_keyboard: true
    }
  });
  return res.send("OK");
}

  res.send("OK");
});

const PORT = process.env.PORT || 3000;
// Ruta GET para evitar 404 desde Render o navegadores
app.get("/", (req, res) => {
  res.send("✅ Verilabor bot está activo.");
});

app.listen(PORT, () => {
  console.log("Bot Verilabor con Google Sheets activo en puerto", PORT);
});
