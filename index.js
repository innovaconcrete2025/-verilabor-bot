// index.js para Background Worker en Render con long polling (NO Webhook)
const TelegramBot = require("node-telegram-bot-api");
const { google } = require("googleapis");

const TELEGRAM_TOKEN = process.env.TELEGRAM_TOKEN;
const GOOGLE_CREDENTIALS = require(`/etc/secrets/${process.env.GOOGLE_CREDENTIALS_PATH}`);

const EMPLEADOS = {
  7094234357: {
    nombre: "Ionut Nicolae",
    canal_id: "-1002697433981",
    sheet_id: "1MuXZKkT-kzg9Xd42jw2W-mKo7SSSkcl8nt1CbRbUW_E"
  }
};

const bot = new TelegramBot(TELEGRAM_TOKEN, { polling: true });
bot.setWebHook("");

const auth = new google.auth.GoogleAuth({
  credentials: GOOGLE_CREDENTIALS,
  scopes: ["https://www.googleapis.com/auth/spreadsheets"]
});
const sheets = google.sheets({ version: "v4", auth });

const mostrarMenu = (chatId) => {
  return bot.sendMessage(chatId, "📋 Selecciona una opción:", {
    reply_markup: {
      keyboard: [
        [{ text: "🟢 Fichar entrada" }],
        [{ text: "🔴 Fichar salida" }],
        [{ text: "💰 Solicitar adelanto" }],
        [{ text: "🚫 No trabajo hoy" }],
        [{ text: "📊 Ver resumen del mes" }],
        [{ text: "ℹ️ Ver ayuda del bot" }]
      ],
      resize_keyboard: true,
      one_time_keyboard: false
    }
  });
};

async function guardarEnSheet(empleado, fecha, hora, tipo, detalle) {
  const nombre = empleado.nombre;

  let mensajeDetallado = "";
  if (tipo === "Entrada") {
    mensajeDetallado =
      `🕓 🟢 Entrada registrada\n` +
      `👷 Empleado: ${nombre}\n` +
      `📅 Fecha: ${fecha}\n` +
      `🕒 Hora: ${hora}`;
  } else if (tipo === "Salida") {
    mensajeDetallado =
      `🕓 🔴 Salida registrada\n` +
      `👷 Empleado: ${nombre}\n` +
      `📅 Fecha: ${fecha}\n` +
      `🕒 Hora: ${hora}`;
  }

  const row = {
    Entrada: [fecha, hora, mensajeDetallado, "", "", "", "", ""],
    Salida: [fecha, hora, "", mensajeDetallado, "", "", "", ""],
    Ubicación: [fecha, hora, "", "", detalle, "", "", ""],
    Adelanto: [fecha, hora, "", "", "", detalle, "", ""],
    Ausencia: [fecha, hora, "", "", "", "", detalle, ""],
    Resumen: [fecha, hora, "", "", "", "", "", detalle]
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

  const ahora = new Date();
  const fecha = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid" }).format(ahora);
  const hora = ahora.toLocaleTimeString("es-ES", { timeZone: "Europe/Madrid", hour12: false });

  if (texto === "💰 Solicitar adelanto") {
    return bot.sendMessage(chatId, "💶 ¿Cuánto dinero necesitas?", {
      reply_markup: { force_reply: true }
    });
  }

  if (msg.reply_to_message?.text.includes("💶 ¿Cuánto dinero necesitas?")) {
    const adelantoTexto = texto.trim();

    if (!/^(\d+(?:[.,]\d{1,2})?)$/.test(adelantoTexto)) {
      await bot.sendMessage(chatId, "⚠️ Solo puedes escribir el importe en números. Ejemplo: `150` o `30,50`", {
        parse_mode: "Markdown"
      });

      await bot.sendMessage(chatId, "💶 ¿Cuánto dinero necesitas?", {
        reply_markup: { force_reply: true }
      });

      return;
    }

    const cantidad = parseFloat(adelantoTexto.replace(",", "."));

    const detalleAdelanto =
      `💸 Adelanto solicitado\n` +
      `👷 Empleado: ${nombre}\n` +
      `📅 Fecha: ${fecha}\n` +
      `🕒 Hora: ${hora}\n` +
      `💰 Importe: ${cantidad.toFixed(2)} €`;

    const mensaje =
      `💸 *He recibido un adelanto*\n\n` +
      `👷 *Empleado:* ${nombre}\n📅 *Fecha:* ${fecha}\n🕒 *Hora:* ${hora}\n💰 *Importe:* ${cantidad.toFixed(2)} €`;

    await guardarEnSheet(empleado, fecha, hora, "Adelanto", detalleAdelanto);
    await bot.sendMessage(canalId, mensaje, { parse_mode: "Markdown" });
    await bot.sendMessage(chatId, "✅ Adelanto registrado correctamente.");
    return;
  }

  if (texto === "🟢 Fichar entrada" || texto === "🔴 Fichar salida") {
    const tipo = texto.includes("entrada") ? "Entrada" : "Salida";
    const icono = tipo === "Entrada" ? "🟢" : "🔴";

    await guardarEnSheet(empleado, fecha, hora, tipo, `${icono} ${tipo}`);

    const mensaje = `🕓 *${icono} ${tipo} registrada*\n\n👷 *Empleado:* ${nombre}\n📅 *Fecha:* ${fecha}\n🕒 *Hora:* ${hora}`;
    await bot.sendMessage(canalId, mensaje, { parse_mode: "Markdown" });
    await bot.sendMessage(chatId, "✅ Fichaje registrado correctamente.");

    return bot.sendMessage(chatId, `📍 Ahora envía tu ubicación para completar el fichaje de *${tipo}*`, {
      parse_mode: "Markdown",
      reply_markup: {
        keyboard: [[{ text: "📍 Enviar ubicación", request_location: true }]],
        resize_keyboard: true,
        one_time_keyboard: true
      }
if (texto === "📊 Resumen") {
    const ahora = new Date();

    const res = await sheets.spreadsheets.values.get({
      spreadsheetId: empleado.sheet_id,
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
      try {
        if (!esFechaValidaDelMes(fechaF, mesActual, añoActual)) continue;
        const fechaKey = fechaF;

        if (entrada) entradas++, diasTrabajados.add(fechaKey);
        if (salida) salidas++, diasTrabajados.add(fechaKey);
        if (ausencia?.includes("🚫")) ausencias++;
        if (adelanto) {
          const match = adelanto.match(/💰 Importe:\s*([\d.,]+)/);
          if (match && match[1]) {
            const cantidad = parseFloat(match[1].replace(",", "."));
            if (!isNaN(cantidad)) {
              adelantos++;
              totalAdelanto += cantidad;
              detalleAdelantos.push(`- ${fechaKey} → ${cantidad.toFixed(2)} €`);
            }
          }
        }
      } catch (e) {
        continue;
      }
    }

    const resumenTexto = `📊 *Resumen actual*\n\n✅ Entradas: ${entradas}\n🔚 Salidas: ${salidas}\n📅 Días trabajados: ${diasTrabajados.size}\n🚫 Ausencias: ${ausencias}\n💰 Adelantos:\n${detalleAdelantos.join("\n") || "-"}\n💶 Total: ${totalAdelanto.toFixed(2)} €`;

    await bot.sendMessage(canalId, resumenTexto, { parse_mode: "Markdown" });

    const fecha = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid" }).format(ahora);
    const hora = ahora.toLocaleTimeString("es-ES", { timeZone: "Europe/Madrid", hour12: false });

    await sheets.spreadsheets.values.append({
      spreadsheetId: empleado.sheet_id,
      range: "A1:H1",
      valueInputOption: "USER_ENTERED",
      requestBody: {
        values: [[fecha, hora, "", "", "", "", "", resumenTexto]]
      }
    });

    return;
  }
if (texto === "ℹ️ Ver ayuda del bot") {
    const ayudaTexto = `ℹ️ *Ayuda del Bot Verilabor*\n\n` +
      `Estas son las funciones disponibles:\n\n` +
      `🟢 *Entrada*: Registra tu hora de entrada al trabajo. Luego debes enviar tu ubicación.\n` +
      `🔴 *Salida*: Registra tu hora de salida. También te pedirá tu ubicación.\n` +
      `💰 *Adelanto*: Solicita un adelanto especificando la cantidad. Se notificará a la empresa.\n` +
      `🚫 *No trabajo hoy*: Marca tu ausencia en el día actual.\n` +
      `📊 *Resumen*: Muestra un resumen del mes actual (entradas, salidas, ausencias y adelantos).\n\n` +
      `📍 *Ubicación*: Se solicita automáticamente al fichar entrada o salida. Asegúrate de tener el GPS activo.\n\n` +
      `✅ *Menú principal*: Escribe /start para mostrar el menú en cualquier momento.\n\n` +
      `Si tienes dudas, contacta con el administrador.`;

    await bot.sendMessage(chatId, ayudaTexto, { parse_mode: "Markdown" });
    return;
  }
    });
  }

  if (texto === "🚫 No trabajo hoy") {
    const mensaje = `🚫 *Aviso de ausencia*\n\n👷 *Empleado:* ${nombre}\n📅 *Fecha:* ${fecha}\n🕒 *Hora:* ${hora}\n📌 Ha notificado que no trabajará hoy.`;

    await guardarEnSheet(empleado, fecha, hora, "Ausencia", mensaje);
    await bot.sendMessage(canalId, mensaje, { parse_mode: "Markdown" });
    await bot.sendMessage(chatId, "✅ Ausencia registrada correctamente.");
    return;
  }

if (texto === "📊 Resumen") {
    const ahora = new Date();

    const res = await sheets.spreadsheets.values.get({
      spreadsheetId: empleado.sheet_id,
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
      try {
        if (!esFechaValidaDelMes(fechaF, mesActual, añoActual)) continue;
        const fechaKey = fechaF;

        if (entrada) entradas++, diasTrabajados.add(fechaKey);
        if (salida) salidas++, diasTrabajados.add(fechaKey);
        if (ausencia?.includes("🚫")) ausencias++;
        if (adelanto) {
          const match = adelanto.match(/💰 Importe:\s*([\d.,]+)/);
          if (match && match[1]) {
            const cantidad = parseFloat(match[1].replace(",", "."));
            if (!isNaN(cantidad)) {
              adelantos++;
              totalAdelanto += cantidad;
              detalleAdelantos.push(`- ${fechaKey} → ${cantidad.toFixed(2)} €`);
            }
          }
        }
      } catch (e) {
        continue;
      }
    }

    const resumenTexto = `📊 *Resumen actual*\n\n✅ Entradas: ${entradas}\n🔚 Salidas: ${salidas}\n📅 Días trabajados: ${diasTrabajados.size}\n🚫 Ausencias: ${ausencias}\n💰 Adelantos:\n${detalleAdelantos.join("\n") || "-"}\n💶 Total: ${totalAdelanto.toFixed(2)} €`;

    await bot.sendMessage(canalId, resumenTexto, { parse_mode: "Markdown" });

    const fecha = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid" }).format(ahora);
    const hora = ahora.toLocaleTimeString("es-ES", { timeZone: "Europe/Madrid", hour12: false });

    await sheets.spreadsheets.values.append({
      spreadsheetId: empleado.sheet_id,
      range: "A1:H1",
      valueInputOption: "USER_ENTERED",
      requestBody: {
        values: [[fecha, hora, "", "", "", "", "", resumenTexto]]
      }
    });

    await bot.sendMessage(chatId, "✅ Resumen enviado.");
    return;
  }
if (texto === "ℹ️ Ver ayuda del bot") {
    const ayudaTexto = `ℹ️ *Ayuda del Bot Verilabor*\n\n` +
      `Estas son las funciones disponibles:\n\n` +
      `🟢 *Entrada*: Registra tu hora de entrada al trabajo. Luego debes enviar tu ubicación.\n` +
      `🔴 *Salida*: Registra tu hora de salida. También te pedirá tu ubicación.\n` +
      `💰 *Adelanto*: Solicita un adelanto especificando la cantidad. Se notificará a la empresa.\n` +
      `🚫 *No trabajo hoy*: Marca tu ausencia en el día actual.\n` +
      `📊 *Resumen*: Muestra un resumen del mes actual (entradas, salidas, ausencias y adelantos).\n\n` +
      `📍 *Ubicación*: Se solicita automáticamente al fichar entrada o salida. Asegúrate de tener el GPS activo.\n\n` +
      `✅ *Menú principal*: Escribe /start para mostrar el menú en cualquier momento.\n\n` +
      `Si tienes dudas, contacta con el administrador.`;

    await bot.sendMessage(chatId, ayudaTexto, { parse_mode: "Markdown" });
    return;
  }
  await mostrarMenu(chatId);
});


function esFechaValidaDelMes(fechaTexto, mesActual, añoActual) {
  const partes = fechaTexto.split("/");
  if (partes.length !== 3) return false;

  const [dia, mes, año] = partes.map(Number);
  if (!dia || !mes || !año) return false;

  const fecha = new Date(año, mes - 1, dia);
  return (
    fecha instanceof Date &&
    !isNaN(fecha) &&
    fecha.getMonth() + 1 === mesActual &&
    fecha.getFullYear() === añoActual
  );
}

  if (texto === "📊 Resumen") {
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
      try {
        if (!esFechaValidaDelMes(fechaF, mesActual, añoActual)) continue;
        const fechaKey = fechaF;

        if (entrada) entradas++, diasTrabajados.add(fechaKey);
        if (salida) salidas++, diasTrabajados.add(fechaKey);
        if (ausencia?.includes("🚫")) ausencias++;
        if (adelanto) {
          const match = adelanto.match(/💰 Importe:\s*([\d.,]+)/);
          if (match && match[1]) {
            const cantidad = parseFloat(match[1].replace(",", "."));
            if (!isNaN(cantidad)) {
              adelantos++;
              totalAdelanto += cantidad;
              detalleAdelantos.push(`- ${fechaKey} → ${cantidad.toFixed(2)} €`);
            }
          }
        }
      } catch (e) {
        continue;
      }
    }

    const resumenTexto = `📊 *Resumen actual*\n\n✅ Entradas: ${entradas}\n🔚 Salidas: ${salidas}\n📅 Días trabajados: ${diasTrabajados.size}\n🚫 Ausencias: ${ausencias}\n💰 Adelantos:\n${detalleAdelantos.join("\n") || "-"}\n💶 Total: ${totalAdelanto.toFixed(2)} €`;

    await bot.sendMessage(canalId, resumenTexto, { parse_mode: "Markdown" });

    const fecha = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid" }).format(ahora);
    const hora = ahora.toLocaleTimeString("es-ES", { timeZone: "Europe/Madrid", hour12: false });

    await sheets.spreadsheets.values.append({
      spreadsheetId: sheetId,
      range: "A1:H1",
      valueInputOption: "USER_ENTERED",
      requestBody: {
        values: [[fecha, hora, "", "", "", "", "", resumenTexto]]
      }
    });

    await bot.sendMessage(chatId, "✅ Resumen enviado.");
    return;
  } else {
    await mostrarMenu(chatId);
  }
});

bot.on("location", async (msg) => {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const empleado = EMPLEADOS[userId];
  if (!empleado) return;

  const lat = msg.location.latitude;
  const lon = msg.location.longitude;
  const mapsLink = `https://maps.google.com/?q=${lat},${lon}`;  // <--- solo aquí

  const ahora = new Date();
  const fecha = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid" }).format(ahora);
  const hora = ahora.toLocaleTimeString("es-ES", { timeZone: "Europe/Madrid", hour12: false });

  const nombre = empleado.nombre;
  const canalId = empleado.canal_id;

  const detalleUbicacion =
  `📍 Ubicación registrada\n` +
  `👷 Empleado: ${nombre}\n` +
  `📅 Fecha: ${fecha}\n` +
  `🕒 Hora: ${hora}\n` +
  `🌍 Ver ubicación: https://maps.google.com/?q=${lat},${lon}`;


  await guardarEnSheet(empleado, fecha, hora, "Ubicación", detalleUbicacion);

  const mensaje = `📍 *Ubicación registrada*\n\n👷 *Empleado:* ${nombre}\n📅 *Fecha:* ${fecha}\n🕒 *Hora:* ${hora}\n🌍 [Ver ubicación](${mapsLink})`;
  await bot.sendMessage(canalId, mensaje, { parse_mode: "Markdown" });

  await bot.sendMessage(msg.chat.id, "✅ Resumen enviado.");
  await refrescarTeclado(msg.chat.id);

}); // <-- CIERRE CORRECTO del bot.on("location", ...)


if (texto === "ℹ️ Ver ayuda del bot") {
  const ayudaTexto = `ℹ️ *Ayuda del Bot Verilabor*\n\n` +
    `Estas son las funciones disponibles:\n\n` +
    `🟢 *Entrada*: Registra tu hora de entrada al trabajo. Luego debes enviar tu ubicación.\n` +
    `🔴 *Salida*: Registra tu hora de salida. También te pedirá tu ubicación.\n` +
    `💰 *Adelanto*: Solicita un adelanto especificando la cantidad. Se notificará a la empresa.\n` +
    `🚫 *No trabajo hoy*: Marca tu ausencia en el día actual.\n` +
    `📊 *Resumen*: Muestra un resumen del mes actual (entradas, salidas, ausencias y adelantos).\n\n` +
    `📍 *Ubicación*: Se solicita automáticamente al fichar entrada o salida. Asegúrate de tener el GPS activo.\n\n` +
    `✅ *Menú principal*: Escribe /start para mostrar el menú en cualquier momento.\n\n` +
    `Si tienes dudas, contacta con el administrador.`;

  await bot.sendMessage(chatId, ayudaTexto, { parse_mode: "Markdown" });
  return;
}
