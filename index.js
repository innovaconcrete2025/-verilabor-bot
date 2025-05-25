// index.js para Background Worker (sin Express, con long polling)
const TelegramBot = require("node-telegram-bot-api");
const { google } = require("googleapis");
const { parse } = require("date-fns");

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
  const nombre = empleado.nombre;

  // Generar mensaje de resumen tipo canal (solo para ausencias)
  const resumenCompleto = (tipo === "Resumen" && detalle.includes("🚫"))
    ? `🚫 *Aviso de ausencia*\n👷 Empleado: ${nombre}\n📅 Fecha: ${fecha}\n🕒 Hora: ${hora}\n📌 Ha notificado que no trabajará hoy.`
    : {
        Entrada: "🟢 Entrada registrada",
        Salida: "🔴 Salida registrada",
        Ubicación: `📍 Ubicación enviada: ${detalle}`,
        Adelanto: `💰 Adelanto solicitado: ${detalle}`,
        Resumen: detalle // para otros tipos de resumen
      }[tipo] || detalle;

  // Fila de datos con resumen textual al final
  const row = {
    Entrada: [fecha, hora, "🟢 Entrada", "", "", "", "", resumenCompleto],
    Salida: [fecha, hora, "", "🔴 Salida", "", "", "", resumenCompleto],
    Ubicación: [fecha, hora, "", "", detalle, "", "", resumenCompleto],
    Adelanto: [fecha, hora, "", "", "", detalle, "", resumenCompleto],
    Resumen: [fecha, hora, "", "", "", "", "🚫 No trabaja hoy", resumenCompleto]
  }[tipo] || [fecha, hora, detalle, "", "", "", "", resumenCompleto];

  await sheets.spreadsheets.values.append({
    spreadsheetId: empleado.sheet_id,
    range: "A1:H1",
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

  if (texto === "📊 Resumen") {
    const res = await sheets.spreadsheets.values.get({
      spreadsheetId: empleado.sheet_id,
      range: "A:G"
    });

    const filas = res.data.values || [];
    const ahora = new Date();
    const mesActual = ahora.getMonth() + 1;
    const añoActual = ahora.getFullYear();

    let entradas = 0;
    let salidas = 0;
    let adelantos = 0;
    let totalAdelanto = 0;
    let ausencias = 0;
    let diasTrabajados = new Set();

    for (let i = 1; i < filas.length; i++) {
      const [fechaF, , entrada, salida, , adelanto, resumen] = filas[i];
      if (!fechaF) continue;

      const [dia, mes, año] = fechaF.split("/");
      if (parseInt(mes) !== mesActual || parseInt(año) !== añoActual) continue;

      const fechaKey = `${dia}/${mes}/${año}`;

      if (entrada) {
        entradas++;
        diasTrabajados.add(fechaKey);
      }
      if (salida) {
        salidas++;
        diasTrabajados.add(fechaKey);
      }
      if (resumen?.includes("🚫")) {
        ausencias++;
      }
      if (adelanto) {
        adelantos++;
        const match = adelanto.match(/(\d+(?:[\.,]\d+)?)/);
        if (match) totalAdelanto += parseFloat(match[1].replace(",", "."));
      }
    }

    const resumenMsg = `📊 *Resumen del mes actual*\n\n👷 *Empleado:* ${empleado.nombre}\n📅 *Mes:* ${ahora.toLocaleDateString("es-ES", { month: "long", year: "numeric" })}

✅ *Entradas:* ${entradas}
⛔️ *Salidas:* ${salidas}
📅 *Días trabajados:* ${diasTrabajados.size}
🚫 *Ausencias:* ${ausencias}
💰 *Adelantos:* ${adelantos}
💶 *Total:* ${totalAdelanto.toFixed(2)} €`;

    await bot.sendMessage(canalId, resumenMsg, { parse_mode: "Markdown" });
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

  const nombre = empleado.nombre;
  const canalId = empleado.canal_id;

  await guardarEnSheet(empleado, fecha, hora, "Ubicación", mapsLink);

  const mensaje = `📍 *Ubicación registrada*\n\n👷 *Empleado:* ${nombre}\n📅 *Fecha:* ${fecha}\n🕒 *Hora:* ${hora}\n🌍 [Ver ubicación](${mapsLink})`;
  await bot.sendMessage(canalId, mensaje, { parse_mode: "Markdown" });
  await mostrarMenu(chatId);
});
