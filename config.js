require("dotenv").config();

const GOOGLE_CREDENTIALS = require(`/etc/secrets/${process.env.GOOGLE_CREDENTIALS_PATH}`);

// ID del Google Sheets donde está la pestaña 'ConfiguracionEmpresas'
const CONFIG_SHEET_ID = "1MuXZKkT-kzg9Xd42jw2W-mKo7SSSkcl8nt1Cb";

module.exports = {
  TELEGRAM_TOKEN: process.env.TELEGRAM_TOKEN,
  GOOGLE_CREDENTIALS,
  CONFIG_SHEET_ID,
  EMPLEADOS: {
    7094234357: {
      nombre: "Ionut Nicolae",
      canal_id: "-1002697433981",
      sheet_id: "1MuXZKkT-kzg9Xd42jw2W-mKo7SSSkcl8nt1CbRbUW_E"
    }
  }
};

