const bot = require("./bot");
const sheets = require("./sheets");

function refrescarTeclado(chatId) {
  return bot.sendMessage(chatId, "✅ Acción completada.", {
    reply_markup: {
      keyboard: [[{ text: "📋 Menú" }]],
      resize_keyboard: true,
      one_time_keyboard: false
    }
  });
}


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
