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
 * Horas de recordatorio de entrada.
 * El empleado debe estar en la obra a las 08:45.
 */
const RECORDATORIO_ENTRADA_HORAS = [
  "08:30", // aviso suave
  "08:40", // aviso serio
  "08:45", // ya deberían estar en la obra
  "09:00"  // el trabajo empieza ahora
];

/**
 * Canal del administrador para resúmenes semanales, alertas, etc.
 * Defínelo en Render como ADMIN_CANAL_ID.
 */
const ADMIN_CANAL_ID = process.env.ADMIN_CANAL_ID || null;

/**
 * Config resumen semanal automático
 * RESUMEN_SEMANAL_DIA:
 *   0 = domingo, 1 = lunes, ... 6 = sábado
 * RESUMEN_SEMANAL_HORA: "HH:MM" 24h
 */
const RESUMEN_SEMANAL_DIA = 0;      // domingo
const RESUMEN_SEMANAL_HORA = "20:00"; // 20:00h

module.exports = {
  TELEGRAM_TOKEN,
  EMPLEADOS,
  RECORDATORIO_ENTRADA_HORAS,
  ADMIN_CANAL_ID,
  RESUMEN_SEMANAL_DIA,
  RESUMEN_SEMANAL_HORA
};
