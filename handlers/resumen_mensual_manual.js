const bot = require("../bot");
const { generarResumenMensual } = require("./resumen_mensual");

// Evitar que un empleado o administrador ejecute dos veces el mismo mes manualmente
let ultimoMesGenerado = null;

async function handleResumenMensualManual(msg) {
  const chatId = msg.chat.id;
  const ahora = new Date();

  // Mes y año actuales (para evitar doble generación)
  const mesActual = ahora.getMonth() + 1;
  const añoActual = ahora.getFullYear();

  // Comprobación para evitar generar el mismo mes dos veces
  const claveMes = `${mesActual}-${añoActual}`;

  if (ultimoMesGenerado === claveMes) {
    return bot.sendMessage(
      chatId,
      "⚠️ Ya has generado el resumen mensual manualmente este mes."
    );
  }

  // Recomendación: solo ejecutar manual el DÍA 1
  const dia = ahora.getDate();
  if (dia !== 1) {
    return bot.sendMessage(
      chatId,
      "📅 El resumen mensual manual solo puede generarse el *día 1*, ya que resume el mes anterior.",
      { parse_mode: "Markdown" }
    );
  }

  // Aviso al usuario
  await bot.sendMessage(chatId, "📊 Generando resumen mensual del mes anterior...");

  // Ejecutar generación real (leer JSON, agrupar, calcular, enviar a cada canal)
  await generarResumenMensual();

  ultimoMesGenerado = claveMes;

  return bot.sendMessage(chatId, "✅ Resumen mensual generado y enviado al canal.");
}

module.exports = { handleResumenMensualManual };
