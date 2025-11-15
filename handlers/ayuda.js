const bot = require("../bot");

async function handleAyuda(msg) {
  const chatId = msg.chat.id;

  const ayudaTexto =
`ℹ️ *Ayuda del Bot Verilabor*

Estas son las funciones disponibles:

🟢 *Entrada*  
Registra tu hora de entrada y te pedirá tu ubicación.

🔴 *Salida*  
Registra tu hora de salida y solicitará la ubicación.

🔺 *Salida urgente*  
Registra una salida antes de tiempo. Se pedirá ubicación y el motivo.

💰 *Adelanto*  
Permite solicitar un adelanto indicando la cantidad exacta.

🚫 *Avisar ausencia*  
Registra que no trabajarás hoy.

🏖️ *Registrar vacaciones*  
Permite indicar un rango de días de vacaciones.

📊 *Resumen*  
Muestra el resumen del día actual: entradas, salidas, horas trabajadas y otros registros.

📅 *Resumen mensual*  
Disponible solo el día 1. Genera el resumen del mes anterior.

📍 *Ubicación*  
Se solicita automáticamente al fichar entrada, salida o salida urgente.

🎛️ *Menú principal*  
Usa /start o el botón 📋 Menú para ver las opciones.

Si necesitas ayuda adicional, contacta con el administrador.`;

  await bot.sendMessage(chatId, ayudaTexto, { parse_mode: "Markdown" });
}

module.exports = { handleAyuda };
