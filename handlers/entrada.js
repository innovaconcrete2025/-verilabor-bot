const bot = require("../bot");
const { EMPLEADOS } = require("../config");
const { addRegistro, tieneEntradaEnFecha } = require("../storage");

/**
 * ===========================
 *   INICIAR ENTRADA
 * ===========================
 */
function iniciarEntrada(msg, ahora, estadoUsuario) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;

  const fecha = new Intl.DateTimeFormat("es-ES", {
    timeZone: "Europe/Madrid"
  }).format(ahora);

  const hora = ahora.toLocaleTimeString("es-ES", {
    timeZone: "Europe/Madrid",
    hour12: false
  });

  // ⚠️ Ya existe una entrada hoy → bloquear
  if (tieneEntradaEnFecha(userId, fecha)) {
    return bot.sendMessage(
      chatId,
      "⚠️ Ya has registrado una entrada hoy. No puedes registrar otra."
    );
  }

  // 🧠 Guardamos estado temporal
  estadoUsuario[userId] = {
    tipo: "Entrada",
    fecha,
    hora,
    esperandoUbicacion: true,
    // más adelante, cuando integremos la foto:
    // esperandoFoto: false,
    // fotoId: null,
    updatedAt: Date.now() // 👈 importante para limpieza
  };

  return bot.sendMessage(
    chatId,
    "📍 Primero envía tu *ubicación actual* para continuar con el fichaje de *Entrada*.\n\n" +
      "📸 Después te pediré que hagas una *foto en vivo de la zona de trabajo* (no se permiten fotos de galería).",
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
 * ===========================
 *   CONFIRMAR ENTRADA
 * ===========================
 */
async function confirmarEntrada(msg, estadoUsuario) {
  const userId = msg.from.id;
  const chatId = msg.chat.id;
  const empleado = EMPLEADOS[userId];
  if (!empleado || !estadoUsuario[userId]) return;

  const { fecha, hora, ubicacion, fotoId } = estadoUsuario[userId];

  if (!ubicacion) {
    await bot.sendMessage(chatId, "⚠️ No se detectó ubicación. Intenta de nuevo.");
    delete estadoUsuario[userId];
    return;
  }

  const mapsLink = `https://maps.google.com/?q=${ubicacion.lat},${ubicacion.lon}`;
  const nombre = empleado.nombre;
  const canalId = empleado.canal_id;

  const mensaje =
    `🕓 *🟢 Entrada registrada*\n\n` +
    `👷 *Empleado:* ${nombre}\n` +
    `📅 *Fecha:* ${fecha}\n` +
    `🕒 *Hora:* ${hora}\n` +
    `🌍 [Ver ubicación](${mapsLink})`;

  // 📣 Enviar al canal del empleado
  if (fotoId) {
    // Cuando el flujo de foto esté implementado, usaremos esta rama
    await bot.sendPhoto(canalId, fotoId, {
      caption: mensaje,
      parse_mode: "Markdown"
    });
  } else {
    // Comportamiento actual (sin foto) → compatibilidad total
    await bot.sendMessage(canalId, mensaje, { parse_mode: "Markdown" });
  }

  // ✔ Confirmación al empleado
  await bot.sendMessage(chatId, "✅ Entrada registrada correctamente.", {
    reply_markup: { remove_keyboard: true }
  });

  // 💾 Guardar entrada (preparado para foto, sin romper nada)
  addRegistro({
    userId,
    tipo: "Entrada",
    fecha,
    hora,
    fotoId: fotoId || null
  });

  // 🧹 Fin del flujo
  delete estadoUsuario[userId];
}

module.exports = {
  iniciarEntrada,
  confirmarEntrada
};
