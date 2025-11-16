const bot = require("../bot");
const { EMPLEADOS } = require("../config");
const { addRegistro, tieneSalidaEnFecha, tieneEntradaEnFecha } = require("../storage");
const { cargarRegistros, formatearDuracion } = require("../utils");

/**
 * Une fecha ES ("16/11/2025") + hora ("14:32" o "14:32:10")
 * y devuelve un objeto Date.
 */
function combinarFechaHoraES(fechaES, horaStr) {
  const [dia, mes, anio] = fechaES.split("/").map(Number);
  const partesHora = horaStr.split(":").map(Number);
  const h = partesHora[0] || 0;
  const m = partesHora[1] || 0;
  const s = partesHora[2] || 0;

  return new Date(anio, mes - 1, dia, h, m, s);
}

/**
 * ==========================
 *  INICIAR SALIDA
 * ==========================
 */
function iniciarSalida(msg, ahora, estadoUsuario) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;

  const fechaHoy = new Intl.DateTimeFormat("es-ES", {
    timeZone: "Europe/Madrid"
  }).format(ahora);

  const hora = ahora.toLocaleTimeString("es-ES", {
    timeZone: "Europe/Madrid",
    hour12: false
  });

  // 1) No permitir salida sin entrada previa
  if (!tieneEntradaEnFecha(userId, fechaHoy)) {
    return bot.sendMessage(
      chatId,
      "⚠️ No puedes fichar salida sin haber registrado una entrada hoy."
    );
  }

  // 2) No permitir más de una salida al día
  if (tieneSalidaEnFecha(userId, fechaHoy)) {
    return bot.sendMessage(
      chatId,
      "⚠️ Ya has registrado una salida hoy. No puedes registrar otra."
    );
  }

  // Guardamos estado temporal
  estadoUsuario[userId] = {
    tipo: "Salida",
    fecha: fechaHoy,
    hora,
    esperandoUbicacion: true
  };

  return bot.sendMessage(
    chatId,
    `📍 Por favor, envía tu ubicación para continuar con el fichaje de *Salida*`,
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
 * ==========================
 *  CONFIRMAR SALIDA
 * ==========================
 */
async function confirmarSalida(msg, estadoUsuario) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;

  const empleado = EMPLEADOS[userId];
  if (!empleado || !estadoUsuario[userId]) return;

  const { fecha, hora, ubicacion } = estadoUsuario[userId];

  if (!ubicacion) {
    await bot.sendMessage(chatId, "⚠️ No se detectó ubicación. Intenta de nuevo.");
    delete estadoUsuario[userId];
    return;
  }

  const mapsLink = `https://maps.google.com/?q=${ubicacion.lat},${ubicacion.lon}`;
  const nombre = empleado.nombre;
  const canalId = empleado.canal_id;

  // Cargamos registros guardados
  const registros = cargarRegistros();

  // Buscar la última ENTRADA de ese día
  const entradasHoy = registros.filter(
    (r) =>
      r.userId === userId &&
      r.tipo === "Entrada" &&
      r.fecha === fecha
  );

  let textoHoras = "";
  if (entradasHoy.length > 0) {
    const ultimaEntrada = entradasHoy[entradasHoy.length - 1];

    if (ultimaEntrada.hora && ultimaEntrada.fecha) {
      const inicio = combinarFechaHoraES(ultimaEntrada.fecha, ultimaEntrada.hora);
      const fin = combinarFechaHoraES(fecha, hora);

      const diffMs = fin - inicio;

      if (diffMs > 0) {
        textoHoras = formatearDuracion(diffMs);
      }
    }
  }

  // Mensaje al canal del empleado
  let mensaje =
    `🕓 *🔴 Salida registrada*\n\n` +
    `👷 *Empleado:* ${nombre}\n` +
    `📅 *Fecha:* ${fecha}\n` +
    `🕒 *Hora:* ${hora}\n` +
    `🌍 [Ver ubicación](${mapsLink})`;

  if (textoHoras) {
    mensaje += `\n⏱️ *Tiempo trabajado:* ${textoHoras}`;
  }

  await bot.sendMessage(canalId, mensaje, { parse_mode: "Markdown" });

  // Mensaje para el empleado
  let msgEmpleado = "✅ Salida registrada correctamente.";
  if (textoHoras) {
    msgEmpleado += `\nHas trabajado *${textoHoras}* hoy.`;
  }

  await bot.sendMessage(chatId, msgEmpleado, {
    parse_mode: "Markdown",
    reply_markup: { remove_keyboard: true }
  });

  // Guardar registro
  addRegistro({
    userId,
    tipo: "Salida",
    fecha,
    hora
  });

  delete estadoUsuario[userId];
}

module.exports = {
  iniciarSalida,
  confirmarSalida
};
