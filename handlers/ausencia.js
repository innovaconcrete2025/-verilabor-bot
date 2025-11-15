const bot = require("../bot");
const { EMPLEADOS } = require("../config");
const { refrescarTeclado } = require("../utils");
const { addRegistro } = require("../storage"); // 👈 nuevo


function handleAusencia(msg, ahora, estadoUsuario) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const empleado = EMPLEADOS[userId];
  if (!empleado) return;

  const fecha = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid" }).format(ahora);
  const hora = ahora.toLocaleTimeString("es-ES", { timeZone: "Europe/Madrid", hour12: false });

  estadoUsuario[userId] = {
    tipo: "Ausencia",
    fecha,
    hora
  };

  return bot.sendMessage(chatId, `🚫 Vas a notificar que no trabajarás hoy\n📅 *Fecha:* ${fecha}\n🕒 *Hora:* ${hora}\n\n¿Confirmas?`, {
    parse_mode: "Markdown",
    reply_markup: {
      keyboard: [["✅ Aceptar", "❌ Cancelar"]],
      resize_keyboard: true,
      one_time_keyboard: true
    }
  });
}

async function confirmarAusencia(msg, estadoUsuario) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const empleado = EMPLEADOS[userId];
  if (!empleado || !estadoUsuario[userId]) return;

  const { fecha, hora } = estadoUsuario[userId];
  const nombre = empleado.nombre;
  const canalId = empleado.canal_id;

  const mensaje = `🚫 *Aviso de ausencia*\n\n👷 *Empleado:* ${nombre}\n📅 *Fecha:* ${fecha}\n🕒 *Hora:* ${hora}\n📌 Ha notificado que no trabajará hoy.`;

  await bot.sendMessage(canalId, mensaje, { parse_mode: "Markdown" });

  // 👇 Cierra el teclado
  await bot.sendMessage(chatId, "✅ Ausencia registrada correctamente.", {
    reply_markup: { remove_keyboard: true }
  });
  // Guardar ausencia en memoria
  addRegistro({
    userId,
    tipo: "Ausencia",
    fecha,
    hora
  });

  delete estadoUsuario[userId];
}
async function cancelarAusencia(msg, estadoUsuario) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;

  delete estadoUsuario[userId];
  await bot.sendMessage(chatId, "❌ Ausencia cancelada.");
  return refrescarTeclado(chatId); // 👈 aquí está la clave
}
module.exports = {
  handleAusencia,
  confirmarAusencia,
  cancelarAusencia
};

