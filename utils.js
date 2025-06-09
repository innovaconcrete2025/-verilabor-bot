const bot = require("./bot");
const sheets = require("./sheets");

function refrescarTeclado(chatId) {
  return bot.sendMessage(chatId, "✅ Menú actualizado", {
    reply_markup: {
      keyboard: [
        [{ text: "🗓️ Definir horario de hoy" }],
        [{ text: "🟢 Entrada" }],
        [{ text: "🔴 Salida" }],
        [{ text: "🔺 Salida urgente" }],
        [{ text: "💰 Adelanto" }],
        [{ text: "🚫 Avisar ausencia" }],
        [{ text: "🏖️ Registrar vacaciones" }],
        [{ text: "📊 Resumen" }],
        [{ text: "/ayuda" }]
      ],
      resize_keyboard: true,
      one_time_keyboard: false // 👈 esto es lo más importante
    }
  });
}
module.exports = { refrescarTeclado };


async function guardarEnSheet(empleado, fecha, hora, tipo, detalle, horasExtras = {}) {
  const nombre = empleado.nombre;

  let mensajeDetallado = "";
  if (tipo === "Entrada") {
    mensajeDetallado = `🕓 🟢 Entrada registrada\n👷 Empleado: ${nombre}\n📅 Fecha: ${fecha}\n🕒 Hora: ${hora}`;
  } else if (tipo === "Salida") {
    mensajeDetallado = `🕓 🔴 Salida registrada\n👷 Empleado: ${nombre}\n📅 Fecha: ${fecha}\n🕒 Hora: ${hora}`;
  } else if (tipo === "Salida urgente") {
    mensajeDetallado = `🔺 Salida urgente\n👷 Empleado: ${nombre}\n📅 Fecha: ${fecha}\n🕒 Hora: ${hora}`;
  }

  const row = {
    Entrada: [fecha, hora, mensajeDetallado, "", "", "", "", "", "", "", "", "", ""],
    Salida: [fecha, hora, "", mensajeDetallado, "", "", "", "", horasExtras.horasTrabajadas || "", horasExtras.descanso || "", horasExtras.netas || "", horasExtras.extras || "", ""],
    "Salida urgente": [fecha, hora, "", "", mensajeDetallado, "", "", "", "", "", "", "", ""],
    Ubicación: [fecha, hora, "", "", "", detalle, "", "", "", "", "", "", ""],
    Adelanto: [fecha, hora, "", "", "", "", detalle, "", "", "", "", "", ""],
    Ausencia: [fecha, hora, "", "", "", "", "", detalle, "", "", "", "", ""],
    Vacaciones: [fecha, hora, "", "", "", "", "", "", "", "", "", "", detalle],
    Resumen: [fecha, hora, "", "", "", "", "", "", "", "", "", "", detalle]
  }[tipo] || [fecha, hora, detalle, "", "", "", "", "", "", "", "", "", ""];

  await sheets.spreadsheets.values.append({
    spreadsheetId: empleado.sheet_id,
    range: "A1:M1", // A–M = 13 columnas
    valueInputOption: "USER_ENTERED",
    requestBody: { values: [row] }
  });
}

module.exports = {
  refrescarTeclado,
  guardarEnSheet
};
