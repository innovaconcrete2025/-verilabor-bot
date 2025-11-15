const bot = require("../bot");
const { EMPLEADOS } = require("../config");
const { refrescarTeclado } = require("../utils");
const { addRegistro } = require("../storage"); // 👈 nuevo

function iniciarSalidaUrgente(msg, ahora, estadoUsuario) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;

  const fecha = new Intl.DateTimeFormat("es-ES", {
    timeZone: "Europe/Madrid"
  }).format(ahora);

  const hora = ahora.toLocaleTimeString("es-ES", {
    timeZone: "Europe/Madrid",
    hour12: false
  });

  estadoUsuario[userId] = {
    tipo: "SalidaUrgente",
    fecha,
    hora,
    esperandoUbicacion: true
  };

  return bot.sendMessage(
    chatId,
    `📍 Por favor, envía tu ubicación para registrar la *Salida urgente*`,
    {
      parse_mode: "Markdown",
      reply_markup: {
        keyboard: [[{ text: "📍 Enviar ubicación", request_location: true }]],
        resize_keyboard: true,
        one_time_keyboard: true
      }
    }
  );
}

function procesarMotivoSalidaUrgente(msg, estadoUsuario) {
  const userId = msg.from.id;
  const chatId = msg.chat.id;

  estadoUsuario[userId].motivo = msg.text;
  estadoUsuario[userId].esperandoMotivo = false;

  const { fecha, hora, motivo } = estadoUsuario[userId];

  const resumen =
    `📝 Motivo: ${motivo}\n📅 Fecha: ${fecha}\n🕒 Hora: ${hora}\n\n¿Confirmas la salida urgente?`;

  return bot.sendMessage(chatId, resumen, {
    reply_markup: {
      keyboard: [["✅ Aceptar", "❌ Cancelar"]],
      resize_keyboard: true,
      one_time_keyboard: true
    }
  });
}

async function confirmarSalidaUrgente(msg, estadoUsuario) {
  const userId = msg.from.id;
  const chatId = msg.chat.id;
  const empleado = EMPLEADOS[userId];

  if (!estadoUsuario[userId] || !empleado) return;

  const { fecha, hora, ubicacion, motivo } = estadoUsuario[userId];
  const nombre = empleado.nombre;
  const canalId = empleado.canal_id;

  const mapsLink = `https://maps.google.com/?q=${ubicacion.lat},${ubicacion.lon}`;

  const mensaje =
    `🔺 *Salida urgente registrada*\n\n` +
    `👷 *Empleado:* ${nombre}\n` +
    `📅 *Fecha:* ${fecha}\n` +
    `🕒 *Hora:* ${hora}\n` +
    `📝 *Motivo:* ${motivo}\n` +
    `🌍 [Ver ubicación](${mapsLink})`;

  // YA SIN GOOGLE SHEETS
  await bot.sendMessage(canalId, mensaje, { parse_mode: "Markdown" });

  await bot.sendMessage(chatId, "✅ Salida urgente registrada correctamente.", {
    reply_markup: { remove_keyboard: true }
  });
  // Guardar salida urgente en memoria (sin horas)
  addRegistro({
    userId,
    tipo: "SalidaUrgente",
    fecha,
    hora
  });

  delete estadoUsuario[userId];
  return refrescarTeclado(chatId);
}

function cancelarSalidaUrgente(msg, estadoUsuario) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;

  delete estadoUsuario[userId];
  bot.sendMessage(chatId, "❌ Salida urgente cancelada.");
  return refrescarTeclado(chatId);
}

module.exports = {
  iniciarSalidaUrgente,
  procesarMotivoSalidaUrgente,
  confirmarSalidaUrgente,
  cancelarSalidaUrgente
};
