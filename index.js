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
app.use(bodyParser.json());

async function guardarEnSheet(empleado, fecha, hora, tipo, detalle) {
  let values = [];

  if (tipo === "Entrada") {
    values = [[fecha, hora, detalle, "", "", "", ""]];
  } else if (tipo === "Salida") {
    values = [[fecha, hora, "", detalle, "", "", ""]];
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



async function generarResumenMensual(empleado, modo = "auto") {
  const now = new Date();
  let mes, añoFinal;

  if (modo === "auto") {
    const mesAnterior = now.getMonth();
    mes = mesAnterior === 0 ? 11 : mesAnterior - 1;
    añoFinal = mesAnterior === 0 ? now.getFullYear() - 1 : now.getFullYear();
  } else {
    mes = now.getMonth();
    añoFinal = now.getFullYear();
  }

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
    const diasTrabajados = new Set();

    for (const row of rows) {
  const fechaTexto = row[0];
  const entrada = row[2];
  const salida = row[3];
  const adelanto = row[5];
  const resumen = row[6];
        const partes = fechaTexto?.split("/");
  if (!partes || partes.length !== 3) continue;
  const [dia, mesStr, añoStr] = partes;
  const f = new Date(Number(añoStr), Number(mesStr) - 1, Number(dia));
  if (isNaN(f)) continue;

  if (modo === "auto") {
    if (f.getMonth() !== mes || f.getFullYear() !== añoFinal) continue;
  } else {
    const hoy = new Date();
    if (f.getMonth() !== mes || f.getFullYear() !== añoFinal || f > hoy) continue;
  }

  if (entrada) {
    entradas++;
    diasTrabajados.add(fechaTexto);
  }
  if (salida) {
    salidas++;
    diasTrabajados.add(fechaTexto);
  }
  if (resumen && resumen.toLowerCase().includes("no trabaja")) ausencias++;
  if (adelanto) {
    const match = adelanto.replace("€", "").match(/([\\d,.]+)/);
    if (match) {
      const valor = parseFloat(match[1].replace(",", "."));
      if (!isNaN(valor)) totalAdelantos += valor;
    }
  }
}


      const partes = fechaTexto.split("/");
      if (partes.length !== 3) continue;
      const [dia, mesStr, añoStr] = partes;
      const f = new Date(Number(añoStr), Number(mesStr) - 1, Number(dia));
      if (isNaN(f)) continue;

      if (modo === "auto") {
        if (f.getMonth() !== mes || f.getFullYear() !== añoFinal) continue;
      } else {
        const hoy = new Date();
        if (f.getMonth() !== mes || f.getFullYear() !== añoFinal || f > hoy) continue;
      }

      if (tipo === "Entrada") {
        entradas++;
        diasTrabajados.add(fechaTexto);
      }
      if (tipo === "Salida") {
        salidas++;
        diasTrabajados.add(fechaTexto);
      }
      if (tipo === "Ausencia") ausencias++;
      if (tipo === "Adelanto") {
        const match = detalle.replace("€", "").match(/([\d,.]+)/);
        if (match) {
          const valor = parseFloat(match[1].replace(",", "."));
          if (!isNaN(valor)) totalAdelantos += valor;
        }
      }
    }

    const meses = [
      "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
      "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
    ];

    const nombreMes = meses[mes];
    const mensaje = `📊 *Resumen mensual – ${nombreMes} ${añoFinal}*

👷 *Empleado:* ${nombre}
📆 *Días trabajados:* ${diasTrabajados.size}
✅ *Entradas:* ${entradas}
🔚 *Salidas:* ${salidas}
🚫 *Ausencias:* ${ausencias}
💰 *Adelantos:* ${totalAdelantos.toFixed(2)} €`;

    await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
      chat_id: canalId,
      text: mensaje,
      parse_mode: "Markdown"
    });

    const resumenTexto = `📊 Resumen mensual – ${nombreMes} ${añoFinal}
👷 Empleado: ${nombre}
📆 Días trabajados: ${diasTrabajados.size}
✅ Entradas: ${entradas}
🔚 Salidas: ${salidas}
🚫 Ausencias: ${ausencias}
💰 Adelantos: ${totalAdelantos.toFixed(2)} €`;

    const fechaResumen = new Date().toLocaleDateString("es-ES");
    const horaResumen = new Date().toTimeString().split(" ")[0];

    await guardarEnSheet(empleado, fechaResumen, horaResumen, "Resumen", resumenTexto);

    console.log(`Resumen mensual (${modo}) enviado para ${nombre}`);
  } catch (err) {
    console.error("Error al generar resumen mensual:", err.message);
  }
}

cron.schedule("5 0 1 * *", async () => {
  console.log("⏱ Ejecutando resumen mensual automático...");
  for (const id in EMPLEADOS) {
    await generarResumenMensual(EMPLEADOS[id], "auto");
  }
});

async function procesarFichaje(empleado, chatId, canalId, tipoFichaje) {
  const fechaObj = new Date();
  const fecha = fechaObj.toLocaleDateString("es-ES");
  const hora = fechaObj.toTimeString().split(" ")[0];
  const nombre = empleado.nombre;

  await guardarEnSheet(empleado, fecha, hora, tipoFichaje, "-");

  const mensaje = `🕓 *${tipoFichaje} registrada*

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

  if (texto === "🔛 entrada") {
    await procesarFichaje(empleado, chatId, canalId, "Entrada");
    return res.send("OK");
  }

  if (texto === "🔚 salida") {
    await procesarFichaje(empleado, chatId, canalId, "Salida");
    return res.send("OK");
  }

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
    await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
  chat_id: chatId,
  text: "✅ Adelanto registrado. ¿Qué deseas hacer ahora?",
  reply_markup: {
    keyboard: [
      [{ text: "🔛 Entrada" }],
      [{ text: "🔚 Salida" }],
      [{ text: "💰 Adelanto" }],
      [{ text: "🚫 No trabajo hoy" }],
      [{ text: "📊 Resumen" }]
    ],
    resize_keyboard: true
  }
});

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

    await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
      chat_id: canalId,
      text: mensaje,
      parse_mode: "Markdown"
    });

    await guardarEnSheet(empleado, fecha, hora, "Ubicación", mapsLink);
    // Restaurar teclado principal
await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
  chat_id: chatId,
  text: "✅ Ubicación registrada. ¿Qué deseas hacer ahora?",
  reply_markup: {
    keyboard: [
      [{ text: "🔛 Entrada" }],
      [{ text: "🔚 Salida" }],
      [{ text: "💰 Adelanto" }],
      [{ text: "🚫 No trabajo hoy" }],
      [{ text: "📊 Resumen" }]
    ],
    resize_keyboard: true
  }
});

    return res.send("OK");
  }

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

  if (texto === "/resumen" || texto === "📊 resumen") {
    await generarResumenMensual(empleado, "manual");
    await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
      chat_id: chatId,
      text: "✅ Resumen mensual solicitado. Revisa el canal."
    });
    return res.send("OK");
  }

  if (texto === "/start") {
    await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
      chat_id: chatId,
      text: "📋 Elige una acción:",
      reply_markup: {
        keyboard: [
          [{ text: "🔛 Entrada" }],
          [{ text: "🔚 Salida" }],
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

app.get("/", (req, res) => {
  res.send("✅ Verilabor bot está activo.");
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log("Bot Verilabor con Google Sheets activo en puerto", PORT);
});
