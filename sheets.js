const { google } = require("googleapis");
const { GOOGLE_CREDENTIALS } = require("./config");

const auth = new google.auth.GoogleAuth({
  credentials: GOOGLE_CREDENTIALS,
  scopes: ["https://www.googleapis.com/auth/spreadsheets"]
});

const sheets = google.sheets({ version: "v4", auth });

module.exports = sheets;
