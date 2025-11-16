// config.js
require("dotenv").config();

const TELEGRAM_TOKEN = process.env.TELEGRAM_TOKEN;
if (!TELEGRAM_TOKEN) {
  throw new Error("Falta TELEGRAM_TOKEN en variables de entorno");
}

/**
 * Lista de empleados
 * Sin Google Sheets → no necesitamos sheet_id
 * Cada empleado solo necesita:
 * - nombre
 * - canal_id donde se envían los registros
 */
const EMPLEADOS = {
  7094234357: {
    nombre: "Ionut Nicolae",
    canal_id: "-1002697433981"
  }
};

 // 👇 Añadir aquí cuando tengas el userId de Gerson:
  GERSON_USER_ID: {
    nombre: "Gerson",
    canal_id: "-1003423184619"
  }
}

module.exports = {
  TELEGRAM_TOKEN,
  EMPLEADOS
};
