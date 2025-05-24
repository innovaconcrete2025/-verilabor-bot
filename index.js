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
  const values = [[fecha, hora, tipo, detalle]];
  await sheets.spreadsheets.values.append({
    spreadsheetId: empleado.sheet_id,
    range: "A1:D1",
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

    for (const [fechaTexto, , tipo, detalle] of rows) {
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

    console.log(`Resumen mensual (${modo}) enviado para ${nombre}`);
  } catch (err) {
    console.error("Error al generar resumen mensual:", err.message);
  }
}

// Ruta GET para evitar errores de Render
app.get("/", (req, res) => {
  res.send("✅ Verilabor bot está activo.");
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log("Bot Verilabor con Google Sheets activo en puerto", PORT);
});
