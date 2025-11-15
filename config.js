// config.js
require("dotenv").config();

/** Carga robusta de credenciales desde la env GOOGLE_CREDENTIALS */
function loadGoogleCreds() {
  const raw = process.env.GOOGLE_CREDENTIALS;
  if (!raw) {
    throw new Error("Falta GOOGLE_CREDENTIALS en variables de entorno");
  }
  try {
    // Caso normal: JSON en una sola línea o multilínea tal cual
    return JSON.parse(raw);
  } catch {
    // Si viniera con saltos sin escapar, los normalizamos
    const fixed = raw.replace(/\r?\n/g, "\\n");
    return JSON.parse(fixed);
  }
}

const GOOGLE_CREDENTIALS = loadGoogleCreds();

const TELEGRAM_TOKEN = process.env.TELEGRAM_TOKEN;
if (!TELEGRAM_TOKEN) {
  throw new Error("Falta TELEGRAM_TOKEN en variables de entorno");
}

/** 👇 Deja tus empleados tal cual (he respetado tu entrada) */
const EMPLEADOS = {
  7094234357: {
    nombre: "Ionut Nicolae",
    canal_id: "-1002697433981",
    sheet_id: "1MuXZKkT-kzg9Xd42jw2W-mKo7SSSkcl8nt1CbRbUW_E"
  }
};

module.exports = {
  TELEGRAM_TOKEN,
  GOOGLE_CREDENTIALS,
  EMPLEADOS
};
