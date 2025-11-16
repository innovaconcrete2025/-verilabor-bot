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

  // 👉 Sustituye GERSON_USER_ID por el número real de Telegram de Gerson
  GERSON_USER_ID: {
    nombre: "Gerson",
    canal_id: "-1003423184619"
  }
};

module.exports = {
  TELEGRAM_TOKEN,
  EMPLEADOS
};
