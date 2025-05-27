const bot = require("./bot");
const sheets = require("./sheets");

const bot = require("./bot");

function refrescarTeclado(chatId) {
  return bot.sendMessage(chatId, "✅ Menú actualizado", {
    reply_markup: {
      keyboard: [
        [{ text: "🟢 Entrada" }],
        [{ text: "🔴 Salida" }],
        [{ text: "💰 Adelanto" }],
        [{ text: "🚫 No trabajo hoy" }],
        [{ text: "📊 Resumen" }],
        [{ text: "❌ Cancelar" }],
        [{ text: "/ayuda" }]
      ],
      resize_keyboard: true,
      one_time_keyboard: false // 👈 esto es lo más importante
    }
  });
}
module.exports = { refrescarTeclado };



async function guardarEnSheet(empleado, fecha, hora, tipo, detalle) {
  const nombre = empleado.nombre;

  let mensajeDetallado = "";
  if (tipo === "Entrada") {
    mensajeDetallado = `🕓 🟢 Entrada registrada\n👷 Empleado: ${nombre}\n📅 Fecha: ${fecha}\n🕒 Hora: ${hora}`;
  } else if (tipo === "Salida") {
    mensajeDetallado = `🕓 🔴 Salida registrada\n👷 Empleado: ${nombre}\n📅 Fecha: ${fecha}\n🕒 Hora: ${hora}`;
  }

  const row = {
    Entrada: [fecha, hora, mensajeDetallado, "", "", "", "", ""],
    Salida: [fecha, hora, "", mensajeDetallado, "", "", "", ""],
    Ubicación: [fecha, hora, "", "", detalle, "", "", ""],
    Adelanto: [fecha, hora, "", "", "", detalle, "", ""],
    Ausencia: [fecha, hora, "", "", "", "", detalle, ""],
    Resumen: [fecha, hora, "", "", "", "", "", detalle]
  }[tipo] || [fecha, hora, detalle, "", "", "", "", ""];

  await sheets.spreadsheets.values.append({
    spreadsheetId: empleado.sheet_id,
    range: "A1:H1",
    valueInputOption: "USER_ENTERED",
    requestBody: { values: [row] }
  });
}

module.exports = {
  refrescarTeclado,
  guardarEnSheet
};
