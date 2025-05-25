// index.js para Background Worker (sin Express, con long polling)
const TelegramBot = require("node-telegram-bot-api");
const { google } = require("googleapis");
const { parse } = require("date-fns");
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
  const resumenCompleto = (tipo === "Resumen" && detalle.includes("🚫"))
    ? `🚫 *Aviso de ausencia*\n👷 Empleado: ${nombre}\n📅 Fecha: ${fecha}\n🕒 Hora: ${hora}\n📌 Ha notificado que no trabajará hoy.`
    : "";

  const row = {
    Entrada: [fecha, hora, "🟢 Entrada", "", "", "", "", ""],
    Salida: [fecha, hora, "", "🔴 Salida", "", "", "", ""],
    Ubicación: [fecha, hora, "", "", detalle, "", "", ""],
    Adelanto: [fecha, hora, "", "", "", detalle, "", ""],
    Resumen: [fecha, hora, "", "", "", "", "🚫 No trabaja hoy", resumenCompleto]
  }[tipo] || [fecha, hora, detalle, "", "", "", "", ""];

  await sheets.spreadsheets.values.append({
    spreadsheetId: empleado.sheet_id,
    range: "A1:H1",
    valueInputOption: "USER_ENTERED",
    requestBody: { values: [row] }
  });
}

bot.onText(/\/start/, async (msg) => {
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
  if (texto === "📊 Resumen") return;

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

bot.onText(/📊 Resumen/, async (msg) => {
  const userId = msg.from.id;
  const empleado = EMPLEADOS[userId];
  if (!empleado) return;

  const canalId = empleado.canal_id;
  const sheetId = empleado.sheet_id;
  const ahora = new Date();

  const resumen = await generarResumen(empleado, ahora, "📊 *Resumen actual*");
  await bot.sendMessage(canalId, resumen.mensaje, { parse_mode: "Markdown" });

  await sheets.spreadsheets.values.append({
    spreadsheetId: sheetId,
    range: "A1:H1",
    valueInputOption: "USER_ENTERED",
    requestBody: {
      values: [[resumen.fecha, resumen.hora, "", "", "", "", "", resumen.mensaje]]
    }
  });
});

cron.schedule("55 23 28-31 * *", async () => {
  const hoy = new Date();
  const mañana = new Date(hoy);
  mañana.setDate(hoy.getDate() + 1);
  if (mañana.getDate() === 1) {
    for (const id in EMPLEADOS) {
      const empleado = EMPLEADOS[id];
      const resumen = await generarResumen(empleado, hoy, "📊 *Resumen mensual*");
      await bot.sendMessage(empleado.canal_id, resumen.mensaje, { parse_mode: "Markdown" });
      await sheets.spreadsheets.values.append({
        spreadsheetId: empleado.sheet_id,
        range: "A1:H1",
        valueInputOption: "USER_ENTERED",
        requestBody: {
          values: [[resumen.fecha, resumen.hora, "", "", "", "", "", resumen.mensaje]]
        }
      });
    }
  }
});

async function generarResumen(empleado, fechaReferencia, titulo) {
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: empleado.sheet_id,
    range: "A:H"
  });

  const filas = res.data.values || [];
  const mes = fechaReferencia.getMonth() + 1;
  const año = fechaReferencia.getFullYear();

  let entradas = 0;
  let salidas = 0;
  let adelantos = 0;
  let totalAdelanto = 0;
  let detalleAdelantos = [];
  let ausencias = 0;
  let diasTrabajados = new Set();

  for (let i = 2; i < filas.length; i++) {
    const [fechaF, , entrada, salida, , adelanto, ausencia] = filas[i];
    if (!fechaF) continue;
    const [añoF, mesF, diaF] = new Date(fechaF).toISOString().split("T")[0].split("-");
    if (parseInt(mesF) !== mes || parseInt(añoF) !== año) continue;

    const fechaKey = `${diaF}/${mesF}/${añoF}`;
    if (entrada) {
      entradas++;
      diasTrabajados.add(fechaKey);
    }
    if (salida) {
      salidas++;
      diasTrabajados.add(fechaKey);
    }
    if (ausencia?.includes("🚫")) {
      ausencias++;
    }
    if (adelanto) {
      adelantos++;
      const match = adelanto.match(/(\d{2}\/\d{2}\/\d{4})?.*?(\d+(?:[\.,]\d+)?)/);
      const cantidad = match ? parseFloat(match[2].replace(",", ".")) : 0;
      totalAdelanto += cantidad;
      detalleAdelantos.push(`- ${fechaKey} → ${cantidad.toFixed(2)} €`);
    }
  }

  const mensaje = `${titulo}\n\n✅ Entradas: ${entradas}\n🔚 Salidas: ${salidas}\n📅 Días trabajados: ${diasTrabajados.size}\n🚫 Ausencias: ${ausencias}\n💰 Adelantos:\n${detalleAdelantos.join("\n") || "-"}\n💶 Total: ${totalAdelanto.toFixed(2)} €`;

  const fecha = new Intl.DateTimeFormat("es-ES", {
    timeZone: "Europe/Madrid",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(fechaReferencia);

  const hora = new Intl.DateTimeFormat("es-ES", {
    timeZone: "Europe/Madrid",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  }).format(fechaReferencia);

  return { mensaje, fecha, hora };
}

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
bot.onText(/📊 Resumen/, async (msg) => {
  const userId = msg.from.id;
  const empleado = EMPLEADOS[userId];
  if (!empleado) return;

  const canalId = empleado.canal_id;
  const sheetId = empleado.sheet_id;
  const ahora = new Date();

  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: sheetId,
    range: "A:H"
  });

  const filas = res.data.values || [];
  const mesActual = ahora.getMonth() + 1;
  const añoActual = ahora.getFullYear();

  let entradas = 0;
  let salidas = 0;
  let adelantos = 0;
  let totalAdelanto = 0;
  let detalleAdelantos = [];
  let ausencias = 0;
  let diasTrabajados = new Set();

  for (let i = 2; i < filas.length; i++) {
    const [fechaF, , entrada, salida, , adelanto, ausencia] = filas[i];
    if (!fechaF) continue;

    const [añoF, mesF, diaF] = new Date(fechaF).toISOString().split("T")[0].split("-");
    if (parseInt(mesF) !== mesActual || parseInt(añoF) !== añoActual) continue;

    const fechaKey = `${diaF}/${mesF}/${añoF}`;

    if (entrada) {
      entradas++;
      diasTrabajados.add(fechaKey);
    }
    if (salida) {
      salidas++;
      diasTrabajados.add(fechaKey);
    }
    if (ausencia?.includes("🚫")) {
      ausencias++;
    }
    if (adelanto) {
      adelantos++;
      const match = adelanto.match(/(\\d{2}\\/\\d{2}\\/\\d{4})?.*?(\\d+(?:[\\.,]\\d+)?)/);
      const cantidad = match ? parseFloat(match[2].replace(",", ".")) : 0;
      totalAdelanto += cantidad;
      detalleAdelantos.push(`- ${fechaKey} → ${cantidad.toFixed(2)} €`);
    }
  }

  const resumenTexto = `📊 *Resumen actual*\n\n✅ Entradas: ${entradas}\n🔚 Salidas: ${salidas}\n📅 Días trabajados: ${diasTrabajados.size}\n🚫 Ausencias: ${ausencias}\n💰 Adelantos:\n${detalleAdelantos.join("\n") || "-"}\n💶 Total: ${totalAdelanto.toFixed(2)} €`;

  await bot.sendMessage(canalId, resumenTexto, { parse_mode: "Markdown" });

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

  await sheets.spreadsheets.values.append({
    spreadsheetId: sheetId,
    range: "A1:H1",
    valueInputOption: "USER_ENTERED",
    requestBody: {
      values: [[fecha, hora, "", "", "", "", "", resumenTexto]]
    }
  });
});


