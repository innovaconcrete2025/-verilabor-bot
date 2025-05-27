const bot = require("../bot");
const { EMPLEADOS } = require("../config");
const { guardarEnSheet, refrescarTeclado } = require("../utils");

async function handleEntrada(msg, ahora) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const empleado = EMPLEADOS[userId];
  if (!empleado) return;

  const nombre = empleado.nombre;
  const canalId = empleado.canal_id;

  const fecha = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid" }).format(ahora);
  const hora = ahora.toLocaleTimeString("es-ES", { timeZone: "Europe/Madrid", hour12: false });

  await guardarEnSheet(empleado, fecha, hora, "Entrada", `🟢 Entrada`);

  const mensaje = `🕓 *🟢 Entrada registrada*\n\n👷 *Empleado:* ${nombre}\n📅 *Fecha:* ${fecha}\n🕒 *Hora:* ${hora}`;
  await bot.sendMessage(canalId, mensaje, { parse_mode: "Markdown" });

  await bot.sendMessage(chatId, "✅ Fichaje registrado correctamente.");
  await refrescarTeclado(chatId);

  await bot.sendMessage(chatId, `📍 Ahora envía tu ubicación para completar el fichaje de *Entrada*`, {
    parse_mode: "Markdown",
    reply_markup: {
      keyboard: [[{ text: "📍 Enviar ubicación", request_location: true }]],
      resize_keyboard: true,
      one_time_keyboard: true
    }
  });
}

module.exports = { handleEntrada };
