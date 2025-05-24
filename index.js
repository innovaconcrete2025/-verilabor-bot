const express = require("express");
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

async function guardarEnSheet(empleado, fecha, hora, tipo, detalle) {
  let values = [];
  if (tipo === "Entrada") values = [[fecha, hora, detalle, "", "", "", ""]];
  else if (tipo === "Salida") values = [[fecha, hora, "", detalle, "", "", ""]];
  else if (tipo === "Ubicación") values = [[fecha, hora, "", "", detalle, "", ""]];
  else if (tipo === "Adelanto") values = [[fecha, hora, "", "", "", detalle, ""]];
  else if (tipo === "Resumen") values = [[fecha, hora, "", "", "", "", detalle]];
  else values = [[fecha, hora, detalle, "", "", "", ""]];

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

  const range = "A1:G1000";
  try {
    const res = await sheets.spreadsheets.values.get({ spreadsheetId: empleado.sheet_id, range });
    const rows = res.data.values || [];

    let entradas = 0, salidas = 0, ausencias = 0, totalAdelantos = 0;
    const diasTrabajados = new Set();

    for (const row of rows) {
      const [fecha, , entrada, salida, , adelanto, resumen] = row;
      const partes = fecha?.split("/");
      if (!partes || partes.length !== 3) continue;
      const [d, m, y] = partes;
      const f = new Date(Number(y), Number(m) - 1, Number(d));
      if (isNaN(f)) continue;
      if (modo === "auto" && (f.getMonth() !== mes || f.getFullYear() !== añoFinal)) continue;
      if (modo === "manual") {
        const hoy = new Date();
        if (f.getMonth() !== mes || f.getFullYear() !== añoFinal || f > hoy) continue;
      }
      if (entrada) { entradas++; diasTrabajados.add(fecha); }
      if (salida) { salidas++; diasTrabajados.add(fecha); }
      if (resumen?.toLowerCase().includes("no trabaja")) ausencias++;
      if (adelanto) {
        const match = adelanto.replace("€", "").match(/([\d,.]+)/);
        if (match) totalAdelantos += parseFloat(match[1].replace(",", "."));
      }
    }

    const meses = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
    const nombreMes = meses[mes];
    const resumenTexto = `📊 Resumen mensual – ${nombreMes} ${añoFinal}\n👷 Empleado: ${empleado.nombre}\n📆 Días trabajados: ${diasTrabajados.size}\n✅ Entradas: ${entradas}\n🔚 Salidas: ${salidas}\n🚫 Ausencias: ${ausencias}\n💰 Adelantos: ${totalAdelantos.toFixed(2)} €`;

    await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
      chat_id: empleado.canal_id,
      text: resumenTexto,
      parse_mode: "Markdown"
    });

    const fechaResumen = now.toLocaleDateString("es-ES");
    const horaResumen = now.toTimeString().split(" ")[0];
    await guardarEnSheet(empleado, fechaResumen, horaResumen, "Resumen", resumenTexto);
  } catch (err) {
    console.error("Error generando resumen:", err);
  }
}

// Tarea programada automática
cron.schedule("5 0 1 * *", async () => {
  for (const id in EMPLEADOS) await generarResumenMensual(EMPLEADOS[id], "auto");
});

// Long polling principal
let offset = 0;
async function escucharTelegram() {
  try {
    const res = await axios.get(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/getUpdates`, {
      params: { offset, timeout: 30 }
    });

    for (const update of res.data.result) {
      offset = update.update_id + 1;
      const msg = update.message;
      if (!msg || msg.from.is_bot) continue;
      const empleado = EMPLEADOS[msg.from.id];
      if (!empleado) continue;
      const texto = msg.text?.trim().toLowerCase();
      const chatId = msg.chat.id;
      const canalId = empleado.canal_id;
      const fechaObj = new Date();
      const hora = fechaObj.toTimeString().split(" ")[0];
      const fecha = fechaObj.toLocaleDateString("es-ES");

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
      } else if (texto === "💰 adelanto") {
        await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
          chat_id: chatId,
          text: "💶 ¿Cuánto dinero necesitas?",
          reply_markup: { force_reply: true }
        });
      } else if (msg.reply_to_message?.text.includes("💶 ¿Cuánto dinero necesitas?")) {
        await guardarEnSheet(empleado, fecha, hora, "Adelanto", `${msg.text} €`);
        await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
          chat_id: canalId,
          text: `💸 Adelanto de ${msg.text}€ registrado para ${empleado.nombre}`,
          parse_mode: "Markdown"
        });
      } else if (texto === "📊 resumen" || texto === "/resumen") {
        await generarResumenMensual(empleado, "manual");
      } else if (texto === "🔛 entrada" || texto === "🔚 salida") {
        const tipo = texto.includes("entrada") ? "Entrada" : "Salida";
        await guardarEnSheet(empleado, fecha, hora, tipo, "-");
        await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
          chat_id: chatId,
          text: `🕓 *${tipo} registrada*\n📅 ${fecha} 🕒 ${hora}`,
          parse_mode: "Markdown"
        });
      } else if (texto === "🚫 no trabajo hoy") {
        await guardarEnSheet(empleado, fecha, hora, "Resumen", "No trabaja hoy");
        await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
          chat_id: canalId,
          text: `🚫 ${empleado.nombre} ha notificado que no trabaja hoy.`,
          parse_mode: "Markdown"
        });
      }
    }
  } catch (err) {
    console.error("Error en polling:", err.message);
  } finally {
    setTimeout(escucharTelegram, 1000);
  }
}
escucharTelegram();
