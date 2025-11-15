const bot = require("../bot");

async function handleAyuda(msg) {
  const chatId = msg.chat.id;

  const ayudaTexto =
`ℹ️ *Ayuda del Bot Verilabor*

Estas son las funciones disponibles:

🟢 *Entrada*  
Registra tu hora de entrada. Después debes enviar tu ubicación.

🔴 *Salida*  
Registra la hora de salida. También te pedirá tu ubicación.

🔺 *Salida urgente*  
Permite registrar una salida antes de tiempo, indicando el motivo.

🗓️ *Definir horario de hoy*  
Registra tu hora prevista de entrada, salida y descanso.

💰 *Adelanto*  
Solicita un adelanto indicando la cantidad exacta.

🚫 *Avisar ausencia*  
Registra que no trabajarás hoy.

🏖️ *Registrar vacaciones*  
Indica días de vacaciones.

📊 *Resumen*  
Muestra el resumen del mes en curso.

📅 *Resumen mensual*  
Disponible el día 1 del mes, genera el resumen del mes anterior.

📍 *Ubicación*  
Se solicita automáticamente al fichar entrada, salida o salida urgente.

🎛️ *Menú principal*  
Escribe /start para ver el menú en cualquier momento.

Si necesitas ayuda adicional, contacta con el administrador.`;

  await bot.sendMessage(chatId, ayudaTexto, { parse_mode: "Markdown" });
}

module.exports = { handleAyuda };
