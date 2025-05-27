const bot = require("../bot");
const { EMPLEADOS } = require("../config");
const { guardarEnSheet, refrescarTeclado } = require("../utils");

function mostrarSolicitudAdelanto(chatId) {
  return bot.sendMessage(chatId, "💶 ¿Cuánto dinero necesitas?", {
    reply_markup: { force_reply: true }
  });
}

async function procesarAdelanto(msg, texto, ahora) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const empleado = EMPLEADOS[userId];
  if (!empleado) return;

  const nombre = empleado.nombre;
  const canalId = empleado.canal_id;

  const fecha = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid" }).format(ahora);
  const hora = ahora.toLocaleTimeString("es-ES", { timeZone: "Europe/Madrid", hour12: false });

  if (!/^(\d+(?:[.,]\d{1,2})?)$/.test(texto)) {
    await bot.sendMessage(chatId, "⚠️ Solo puedes escribir el importe en números. Ejemplo: `150` o `30,50`", {
      parse_mode: "Markdown"
    });
    return mostrarSolicitudAdelanto(chatId);
  }

  const cantidad = parseFloat(texto.replace(",", "."));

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
  await refrescarTeclado(chatId);
}

module.exports = { mostrarSolicitudAdelanto, procesarAdelanto };
