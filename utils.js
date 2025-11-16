const fs = require("fs");
const path = require("path");
const bot = require("./bot");

/**
 * =============================
 *   RUTA DEL ARCHIVO JSON
 * =============================
 */
const RUTA_REGISTROS = path.join(__dirname, "data", "registros.json");

/**
 * =============================
 *   Cargar registros JSON
 * =============================
 */
function cargarRegistros() {
  try {
    if (!fs.existsSync(RUTA_REGISTROS)) {
      return [];
    }

    const contenido = fs.readFileSync(RUTA_REGISTROS, "utf8");

    if (!contenido.trim()) return [];

    return JSON.parse(contenido);
  } catch (err) {
    console.error("❌ Error cargando registros:", err);
    return [];
  }
}

/**
 * =============================
 *   Guardar registros JSON
 * =============================
 */
function guardarRegistros(registros) {
  try {
    fs.writeFileSync(
      RUTA_REGISTROS,
      JSON.stringify(registros, null, 2),
      "utf8"
    );
  } catch (err) {
    console.error("❌ Error guardando registros:", err);
  }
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
  cargarRegistros,
  guardarRegistros,
  formatearDuracion,
  limpiarEstadosAntiguos
};
