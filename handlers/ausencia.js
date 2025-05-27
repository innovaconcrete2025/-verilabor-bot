const bot = require("../bot");
const { EMPLEADOS } = require("../config");
const { guardarEnSheet, refrescarTeclado } = require("../utils");

async function handleAusencia(msg, ahora) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const empleado = EMPLEADOS[userId];
  if (!empleado) return;

  const nombre = empleado.nombre;
  const canalId = empleado.canal_id;

  const fecha = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid" }).format(ahora);
  const hora = ahora.toLocaleTimeString("es-ES", { timeZone: "Europe/Madrid", hour12: false });

  const mensaje = `🚫 *Aviso de ausencia*\n\n👷 *Empleado:* ${nombre}\n📅 *Fecha:* ${fecha}\n🕒 *Hora:* ${hora}\n📌 Ha notificado que no trabajará hoy.`;

  await guardarEnSheet(empleado, fecha, hora, "Ausencia", mensaje);
  await bot.sendMessage(canalId, mensaje, { parse_mode: "Markdown" });

  await bot.sendMessage(chatId, "✅ Ausencia registrada correctamente.");
  await refrescarTeclado(chatId);
}

module.exports = { handleAusencia };
