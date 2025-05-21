
const express = require("express");
const bodyParser = require("body-parser");
const axios = require("axios");

const app = express();
app.use(bodyParser.json());

const TELEGRAM_TOKEN = "7815400614:AAGxfTNdYNYv5QEQOWM6fBlUaqGcJxmbW0o";
const GROUP_ID = "-1002189079000";

const lastFichajes = {};

app.post("/", async (req, res) => {
  const msg = req.body.message;
  if (!msg || msg.from.is_bot || msg.chat.type !== "private") return res.sendStatus(200);

  const chatId = msg.chat.id;
  const nombre = msg.from.first_name + (msg.from.last_name ? " " + msg.from.last_name : "");
  const texto = msg.text ? msg.text.trim().toLowerCase() : "";
  const fecha = new Date();
  const hora = fecha.toTimeString().split(" ")[0];
  const fechaFormateada = fecha.toLocaleDateString("es-ES");

  const userId = msg.from.id;
  const now = Date.now();
  if (lastFichajes[userId] && now - lastFichajes[userId] < 15000) return res.send("Wait");
  lastFichajes[userId] = now;

  if (texto === "/start") {
    await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
      chat_id: chatId,
      text: "📋 Elige una acción para fichar:",
      reply_markup: {
        keyboard: [
          [{ text: "📥 Entrada" }, { text: "📤 Salida" }],
          [{ text: "💰 Adelanto" }],
          [{ text: "📍 Enviar ubicación", request_location: true }]
        ],
        resize_keyboard: true
      }
    });
    if (msg.chat.type === "channel") {
  const canalID = msg.chat.id;
  const canalNombre = msg.chat.title || "(Sin nombre)";
  await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
    chat_id: 7894135221,
    text: `📢 Canal detectado: *${canalNombre}*\n🆔 ID: \`${canalID}\``,
    parse_mode: "Markdown"
  });
}

    return res.send("OK");
  }

  let tipo = "Otro";
  let adelanto = "";
  let motivo = "";

  if (texto === "📥 entrada") tipo = "Entrada";
  else if (texto === "📤 salida") tipo = "Salida";
  else if (texto.startsWith("💰 adelanto")) {
    tipo = "Adelanto";
    const partes = texto.split(" ");
    adelanto = partes[2] || "";
    motivo = partes.slice(3).join(" ") || "";
  }

  if (msg.location && tipo === "Otro") tipo = "Ubicación enviada";

  if (tipo === "Otro" && !msg.location) return res.send("Invalid");

  const ubicacion = msg.location ? `${msg.location.latitude}, ${msg.location.longitude}` : "";

  const mensaje = `📋 *Fichaje registrado*

👷 *Empleado:* ${nombre}
📅 *Fecha:* ${fechaFormateada}
🕒 *Hora:* ${hora}
📝 *Tipo:* ${tipo}${adelanto ? `\n💰 *Adelanto:* ${adelanto}€` : ""}${motivo ? `\n🧾 *Motivo:* ${motivo}` : ""}${ubicacion ? `\n📍 *Ubicación:* ${ubicacion}` : ""}`;

  await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
    chat_id: GROUP_ID,
    text: mensaje,
    parse_mode: "Markdown"
  });

  res.send("OK");
});

app.get("/", (req, res) => {
  res.send("Bot activo");
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log("Bot corriendo en puerto", PORT);
});
