const bot = require("./bot");
const { utcToZonedTime, formatInTimeZone } = require("date-fns-tz");

const TZ_MADRID = "Europe/Madrid";

/**
 * Devuelve un Date "shifted" cuyos getters (getHours, getDate, etc.)
 * devuelven los valores de Madrid, independientemente de la TZ del proceso.
 */
function ahoraEnMadrid() {
  return utcToZonedTime(new Date(), TZ_MADRID);
}

/**
 * Formato DD/MM/AAAA en zona horaria de Madrid.
 */
function formatearFechaMadrid(date = new Date()) {
  return formatInTimeZone(date, TZ_MADRID, "dd/MM/yyyy");
}

/**
 * Formato HH:MM (24h) en zona horaria de Madrid.
 */
function formatearHoraMadrid(date = new Date()) {
  return formatInTimeZone(date, TZ_MADRID, "HH:mm");
}

/**
 * =============================
 *   Formatear duración
 * =============================
 * Convierte milisegundos a:
 *   "7h 42m"
 *   "5h"
 *   "12m"
 */
function formatearDuracion(ms) {
  const totalMin = Math.floor(ms / 1000 / 60);
  const horas = Math.floor(totalMin / 60);
  const minutos = totalMin % 60;

  const partes = [];
  if (horas > 0) partes.push(`${horas}h`);
  partes.push(`${minutos}m`);

  return partes.join(" ");
}

/**
 * =============================
 *   Refrescar teclado principal
 * =============================
 */
function refrescarTeclado(chatId) {
  return bot.sendMessage(chatId, "✅ Menú actualizado", {
    reply_markup: {
      keyboard: [
        [{ text: "🟢 Entrada" }],
        [{ text: "🔴 Salida" }],
        [{ text: "🔺 Salida urgente" }],
        [{ text: "💰 Adelanto" }],
        [{ text: "🚫 Avisar ausencia" }],
        [{ text: "🏖️ Registrar vacaciones" }],
        [{ text: "📊 Resumen" }],
        [{ text: "📅 Resumen mensual" }],
        [{ text: "❌ Cancelar" }],
        [{ text: "/ayuda" }]
      ],
      resize_keyboard: true,
      one_time_keyboard: false
    }
  });
}

/**
 * Limpia estados huérfanos (muy antiguos) para evitar que se queden bloqueados.
 * @param {Object} estados - Objeto de estados por userId
 * @param {number} maxAntigMs - Antigüedad máxima permitida (en ms)
 */
function limpiarEstadosAntiguos(estados, maxAntigMs = 15 * 60 * 1000) {
  const ahora = Date.now();
  let borrados = 0;

  for (const [userId, estado] of Object.entries(estados)) {
    const updatedAt = estado.updatedAt || 0;

    if (ahora - updatedAt > maxAntigMs) {
      delete estados[userId];
      borrados++;
    }
  }

  if (borrados > 0) {
    console.log(`🧹 Estados huérfanos limpiados: ${borrados}`);
  }
}

/**
 * =============================
 *   EXPORTS
 * =============================
 */
module.exports = {
  refrescarTeclado,
  formatearDuracion,
  limpiarEstadosAntiguos,
  ahoraEnMadrid,
  formatearFechaMadrid,
  formatearHoraMadrid
};
