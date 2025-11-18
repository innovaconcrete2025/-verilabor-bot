// config.js
require("dotenv").config();

const TELEGRAM_TOKEN = process.env.TELEGRAM_TOKEN;
if (!TELEGRAM_TOKEN) {
  throw new Error("Falta TELEGRAM_TOKEN en variables de entorno");
}

/**
 * Lista de empleados
 * Usamos únicamente:
 * - nombre
 * - canal_id
 */
const EMPLEADOS = {
  7094234357: {
    nombre: "Ionut Nicolae",
    canal_id: "-1002697433981"
  },

  7097498571: {
    nombre: "Gerson",
    canal_id: "-1003423184619"
  }
};

/**
 * Horas de recordatorio de entrada (hora del servidor).
 * Recomendado: configurar TZ=Europe/Madrid en Render.
 */
const RECORDATORIO_ENTRADA_HORAS = ["09:05", "09:10", "09:15"];

module.exports = {
  TELEGRAM_TOKEN,
  EMPLEADOS,
  RECORDATORIO_ENTRADA_HORAS
};
