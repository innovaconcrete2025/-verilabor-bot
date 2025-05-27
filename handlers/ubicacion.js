const bot = require("../bot");
const { EMPLEADOS } = require("../config");
const { guardarEnSheet, refrescarTeclado } = require("../utils");

async function handleUbicacion(msg, ahora) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const empleado = EMPLEADOS[userId];
  if (!empleado) return;

  const nombre = empleado.nombre;
  const canalId = empleado.canal_id;

  const lat = msg.location.latitude;
  const lon = msg.location.longitude;
  const mapsLink = `https://maps.google.com/?q=${lat},${lon}`;

  const fecha = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid" }).format(ahora);
  const hora = ahora.toLocaleTimeString("es-ES", { timeZone: "Europe/Madrid", hour12: false });

  const detalleUbicacion =
    `📍 Ubicación registrada\n` +
    `👷 Empleado: ${nombre}\n` +
    `📅 Fecha: ${fecha}\n` +
    `🕒 Hora: ${hora}\n` +
    `🌍 Ver ubicación: ${mapsLink}`;

  const mensaje = `📍 *Ubicación registrada*\n\n👷 *Empleado:* ${nombre}\n📅 *Fecha:* ${fecha}\n🕒 *Hora:* ${hora}\n🌍 [Ver ubicación](${mapsLink})`;

  await guardarEnSheet(empleado, fecha, hora, "Ubicación", detalleUbicacion);
  await bot.sendMessage(canalId, mensaje, { parse_mode: "Markdown" });

  await bot.sendMessage(chatId, "✅ Resumen enviado.");
  await refrescarTeclado(chatId);
}

module.exports = { handleUbicacion };
