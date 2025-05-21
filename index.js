// Bot Verilabor Final - preparado para:
// 1. Adelanto paso a paso
// 2. Fichaje por ubicación con link a Google Maps
// 3. Envío a canal por empleado
// 4. Guardado en Google Sheets (integración futura)
// 5. Recordatorios automáticos

const express = require("express");
const bodyParser = require("body-parser");
const axios = require("axios");
const cron = require("node-cron");

const TELEGRAM_TOKEN = "AQUI_TU_TOKEN";
const ADMIN_ID = 7894135221;
const EMPLEADOS = {
  // Reemplazar luego con Google Sheets o estructura dinámica
  123456789: { nombre: "Juan Pérez", canal_id: "-1001234567890" }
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

  // Botón Adelanto
  if (texto === "💰 adelanto") {
    await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
      chat_id: chatId,
      text: "💶 ¿Cuánto dinero necesitas?",
      reply_markup: { force_reply: true }
    });
    return res.send("OK");
  }

  // Adelanto respuesta
  if (msg.reply_to_message && msg.reply_to_message.text.includes("💶 ¿Cuánto dinero necesitas?")) {
    empleado.ultimo_adelanto = { cantidad: texto };
    await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
      chat_id: chatId,
      text: "📝 ¿Motivo del adelanto?",
      reply_markup: { force_reply: true }
    });
    return res.send("OK");
  }

  if (msg.reply_to_message && msg.reply_to_message.text.includes("📝 ¿Motivo del adelanto?")) {
    const adelanto = empleado.ultimo_adelanto?.cantidad || "";
    const motivo = texto;
    const mensaje = `📋 *Fichaje registrado - Adelanto*

👷 *Empleado:* ${nombre}
📅 *Fecha:* ${fechaFormateada}
🕒 *Hora:* ${hora}
💰 *Adelanto:* ${adelanto}€
🧾 *Motivo:* ${motivo}`;

    await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
      chat_id: canalId,
      text: mensaje,
      parse_mode: "Markdown"
    });
    return res.send("OK");
  }

  // Ubicación directa
  if (msg.location) {
    const lat = msg.location.latitude;
    const lon = msg.location.longitude;
    const mapsLink = `https://maps.google.com/?q=${lat},${lon}`;
    const mensaje = `📋 *Fichaje registrado - Ubicación*

👷 *Empleado:* ${nombre}
📅 *Fecha:* ${fechaFormateada}
🕒 *Hora:* ${hora}
📍 *Ubicación:* [Ver en Google Maps](${mapsLink})`;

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
          [{ text: "📍 Enviar ubicación", request_location: true }]
        ],
        resize_keyboard: true
      }
    });
    return res.send("OK");
  }

  res.send("OK");
});

// Recordatorios automáticos
cron.schedule("0 7 * * *", async () => {
  for (const id in EMPLEADOS) {
    const canalId = EMPLEADOS[id].canal_id;
    await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
      chat_id: canalId,
      text: "⏰ ¡Recuerda fichar tu entrada!"
    });
  }
});

cron.schedule("0 16 * * *", async () => {
  for (const id in EMPLEADOS) {
    const canalId = EMPLEADOS[id].canal_id;
    await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
      chat_id: canalId,
      text: "⏰ ¡No olvides fichar tu salida!"
    });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log("Bot Verilabor corriendo en puerto", PORT);
});
