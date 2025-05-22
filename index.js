const express = require("express");
const bodyParser = require("body-parser");
const axios = require("axios");
const cron = require("node-cron");

const TELEGRAM_TOKEN = "7815400614:AAGxfTNdYNYv5QEQOWM6fBlUaqGcJxmbW0o"; // Reemplaza con tu token real
const ADMIN_ID = 7894135221;

const EMPLEADOS = {
  7094234357: {
    nombre: "Ionut Nicolae",
    canal_id: "-1002533505465"
  }
};

const app = express();
app.use(bodyParser.json());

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
  const fecha = new Date();
  const hora = fecha.toTimeString().split(" ")[0];
  const fechaFormateada = fecha.toLocaleDateString("es-ES");

  // Adelanto
  if (texto === "💰 adelanto") {
    await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
      chat_id: chatId,
      text: "💶 ¿Qué cantidad has recibido?",
      reply_markup: { force_reply: true }
    });
    return res.send("OK");
  }

  // Respuesta al adelanto
  if (msg.reply_to_message && msg.reply_to_message.text.includes("💶 ¿Qué cantidad has recibido?")) {
    const adelanto = texto;
    const mensaje = `💸 *He recibido un adelanto*

👷 *Empleado:* ${nombre}
📅 *Fecha:* ${fechaFormateada}
🕒 *Hora:* ${hora}
💰 *Importe:* ${adelanto}€`;

    await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
      chat_id: canalId,
      text: mensaje,
      parse_mode: "Markdown"
    });
    return res.send("OK");
  }

  // Fichaje ubicación
  if (msg.location) {
    const lat = msg.location.latitude;
    const lon = msg.location.longitude;
    const mapsLink = `https://maps.google.com/?q=${lat},${lon}`;
    const mensaje = `📍 *Fichaje de ubicación*

👷 *Empleado:* ${nombre}
📅 *Fecha:* ${fechaFormateada}
🕒 *Hora:* ${hora}
🌍 [Ver ubicación](${mapsLink})`;

    await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
      chat_id: canalId,
      text: mensaje,
      parse_mode: "Markdown"
    });
    return res.send("OK");
  }

  // Ausencia
  if (texto === "🚫 no trabajo hoy") {
    const mensaje = `🚫 *Aviso de ausencia*

👷 *Empleado:* ${nombre}
📅 *Fecha:* ${fechaFormateada}
🕒 *Hora:* ${hora}
📌 Ha notificado que no trabajará hoy.`;

    await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
      chat_id: canalId,
      text: mensaje,
      parse_mode: "Markdown"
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
          [{ text: "💰 Adelanto" }],
          [{ text: "📍 Enviar ubicación", request_location: true }],
          [{ text: "🚫 No trabajo hoy" }]
        ],
        resize_keyboard: true
      }
    });
    return res.send("OK");
  }

  res.send("OK");
});

// Recordatorios automáticos

// Lunes a jueves
cron.schedule("50 7 * * 1-4", async () => {
  for (const id in EMPLEADOS) {
    const canalId = EMPLEADOS[id].canal_id;
    await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
      chat_id: canalId,
      text: `🔔 *¡RECUERDA FICHAR TU ENTRADA!*
🕖 Hora actual: 07:50`,
      parse_mode: "Markdown",
      disable_notification: false
    });
  }
});

cron.schedule("0 17 * * 1-4", async () => {
  for (const id in EMPLEADOS) {
    const canalId = EMPLEADOS[id].canal_id;
    await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
      chat_id: canalId,
      text: `🔔 *¡NO OLVIDES FICHAR TU SALIDA!*
🕔 Hora actual: 17:00`,
      parse_mode: "Markdown",
      disable_notification: false
    });
  }
});

// Viernes
cron.schedule("50 7 * * 5", async () => {
  for (const id in EMPLEADOS) {
    const canalId = EMPLEADOS[id].canal_id;
    await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
      chat_id: canalId,
      text: `🔔 *¡RECUERDA FICHAR TU ENTRADA!*
🕖 Hora actual: 07:50`,
      parse_mode: "Markdown",
      disable_notification: false
    });
  }
});

cron.schedule("30 14 * * 5", async () => {
  for (const id in EMPLEADOS) {
    const canalId = EMPLEADOS[id].canal_id;
    await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
      chat_id: canalId,
      text: `🔔 *¡NO OLVIDES FICHAR TU SALIDA!*
🕝 Hora actual: 14:30`,
      parse_mode: "Markdown",
      disable_notification: false
    });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log("Bot Verilabor corriendo en puerto", PORT);
});
