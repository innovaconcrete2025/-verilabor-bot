const bot = require("../bot");
const { generarResumenMensual } = require("./resumen_mensual");

let ultimoMesGenerado = null;

async function handleResumenMensualManual(msg) {
  const ahora = new Date();
  const chatId = msg.chat.id;

  const mesActual = ahora.getMonth() + 1;
  const añoActual = ahora.getFullYear();

  // Evitar generar varias veces el mismo mes
  if (ultimoMesGenerado === `${mesActual}-${añoActual}`) {
    return bot.sendMessage(
      chatId,
      "⚠️ Ya se ha generado el resumen mensual para este mes."
    );
  }

  // Solo primeros días del mes (por ejemplo, resumen del mes anterior)
  const diaActual = ahora.getDate();
  if (diaActual > 3) {
    return bot.sendMessage(
      chatId,
      "⏳ El resumen mensual solo puede solicitarse a principios de mes."
    );
  }

  await bot.sendMessage(chatId, "📊 Generando el resumen mensual...");
  await generarResumenMensual();

  ultimoMesGenerado = `${mesActual}-${añoActual}`;
  await bot.sendMessage(chatId, "✅ Resumen mensual generado y enviado al canal.");
}

module.exports = { handleResumenMensualManual };
