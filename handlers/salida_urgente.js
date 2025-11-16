const bot = require("../bot");
const { EMPLEADOS } = require("../config");
const { refrescarTeclado } = require("../utils");
const { addRegistro } = require("../storage");

/**
 * Iniciar salida urgente:
 * - Guarda fecha/hora
 * - Pide ubicación
 */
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
    esperandoUbicacion: true,
    esperandoMotivo: false,
    updatedAt: Date.now() // 👈 importante para limpieza de estados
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

/**
 * Procesar motivo de salida urgente:
 * - Se llama cuando ya tenemos ubicación
 * - Guarda el motivo y pasa a pantalla de confirmación
 */
function procesarMotivoSalidaUrgente(msg, estadoUsuario) {
  const userId = msg.from.id;
  const chatId = msg.chat.id;

  const estado = estadoUsuario[userId];
  if (!estado || estado.tipo !== "SalidaUrgente") {
    return;
  }

  estado.motivo = msg.text;
  estado.esperandoMotivo = false;
  estado.updatedAt = Date.now(); // 👈 actualizamos última actividad

  const { fecha, hora, motivo } = estado;

  const resumen =
    `🔺 *Salida urgente*\n\n` +
    `📝 Motivo: ${motivo}\n` +
    `📅 Fecha: ${fecha}\n` +
    `🕒 Hora: ${hora}\n\n` +
    `¿Confirmas la salida urgente?`;

  return bot.sendMessage(chatId, resumen, {
    parse_mode: "Markdown",
    reply_markup: {
      keyboard: [["✅ Aceptar", "❌ Cancelar"]],
      resize_keyboard: true,
      one_time_keyboard: true
    }
  });
}

/**
 * Confirmar salida urgente:
 * - Envía al canal
 * - Guarda registro
 * - Limpia estado
 */
async function confirmarSalidaUrgente(msg, estadoUsuario) {
  const userId = msg.from.id;
  const chatId = msg.chat.id;
  const empleado = EMPLEADOS[userId];

  const estado = estadoUsuario[userId];
  if (!estado || !empleado) return;

  const { fecha, hora, ubicacion, motivo } = estado;
  const nombre = empleado.nombre;
  const canalId = empleado.canal_id;

  if (!ubicacion) {
    await bot.sendMessage(
      chatId,
      "⚠️ No se detectó ubicación para la salida urgente. Intenta de nuevo."
    );
    delete estadoUsuario[userId];
    return refrescarTeclado(chatId);
  }

  const mapsLink = `https://maps.google.com/?q=${ubicacion.lat},${ubicacion.lon}`;

  const mensaje =
    `🔺 *Salida urgente registrada*\n\n` +
    `👷 *Empleado:* ${nombre}\n` +
    `📅 *Fecha:* ${fecha}\n` +
    `🕒 *Hora:* ${hora}\n` +
    `📝 *Motivo:* ${motivo}\n` +
    `🌍 [Ver ubicación](${mapsLink})`;

  // Enviar al canal
  await bot.sendMessage(canalId, mensaje, { parse_mode: "Markdown" });

  // Confirmar al empleado
  await bot.sendMessage(chatId, "✅ Salida urgente registrada correctamente.", {
    reply_markup: { remove_keyboard: true }
  });

  // Guardar salida urgente en memoria (sin cálculo de horas)
  addRegistro({
    userId,
    tipo: "SalidaUrgente",
    fecha,
    hora,
    motivo
  });

  // Limpiar estado y mostrar menú
  delete estadoUsuario[userId];
  return refrescarTeclado(chatId);
}

/**
 * Cancelar salida urgente
 */
function cancelarSalidaUrgente(msg, estadoUsuario) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;

  if (estadoUsuario[userId]?.tipo === "SalidaUrgente") {
    delete estadoUsuario[userId];
  }

  bot.sendMessage(chatId, "❌ Salida urgente cancelada.", {
    reply_markup: { remove_keyboard: true }
  });

  return refrescarTeclado(chatId);
}

module.exports = {
  iniciarSalidaUrgente,
  procesarMotivoSalidaUrgente,
  confirmarSalidaUrgente,
  cancelarSalidaUrgente
};
