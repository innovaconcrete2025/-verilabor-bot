const bot = require("../bot");
const { EMPLEADOS } = require("../config");
const { refrescarTeclado } = require("../utils");
const { addRegistro } = require("../storage");

/**
 * Paso 1: mostrar la pregunta de importe
 */
function mostrarSolicitudAdelanto(chatId, userId, estadoUsuario) {
  estadoUsuario[userId] = {
    tipo: "Adelanto",
    updatedAt: Date.now() // 👈 marcamos creación del estado
  };

  return bot.sendMessage(chatId, "💶 ¿Qué importe te han entregado?", {
    reply_markup: { force_reply: true }
  });
}

/**
 * Paso 2: procesar el importe escrito por el usuario
 */
async function procesarAdelanto(msg, texto, ahora, estadoUsuario) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const empleado = EMPLEADOS[userId];
  if (!empleado || !estadoUsuario[userId]) return;

  // Validación estricta del formato numérico
  if (!/^(\d+(?:[.,]\d{1,2})?)$/.test(texto.trim())) {
    await bot.sendMessage(
      chatId,
      "⚠️ Solo puedes escribir el importe en números. Ejemplo: `150` o `30,50`",
      { parse_mode: "Markdown" }
    );

    // Re-preguntamos
    return bot.sendMessage(chatId, "💶 ¿Qué importe te han entregado?", {
      reply_markup: { force_reply: true }
    });
  }

  const cantidad = parseFloat(texto.replace(",", "."));
  const fecha = new Intl.DateTimeFormat("es-ES", {
    timeZone: "Europe/Madrid"
  }).format(ahora);
  const hora = ahora.toLocaleTimeString("es-ES", {
    timeZone: "Europe/Madrid",
    hour12: false
  });

  estadoUsuario[userId] = {
    ...estadoUsuario[userId],
    cantidad,
    fecha,
    hora,
    updatedAt: Date.now() // 👈 refrescamos última actividad del flujo
  };

  return bot.sendMessage(
    chatId,
    `💰 ¿Confirmas el adelanto de *${cantidad.toFixed(2)} €*?\n📅 Fecha: ${fecha}\n🕒 Hora: ${hora}`,
    {
      parse_mode: "Markdown",
      reply_markup: {
        keyboard: [[{ text: "✅ Aceptar" }, { text: "❌ Cancelar" }]],
        resize_keyboard: true,
        one_time_keyboard: false
      }
    }
  );
}

/**
 * Paso 3: confirmar adelanto
 */
async function confirmarAdelanto(msg, estadoUsuario) {
  const userId = msg.from.id;
  const chatId = msg.chat.id;
  const empleado = EMPLEADOS[userId];
  if (!empleado || !estadoUsuario[userId]) return;

  const { cantidad, fecha, hora } = estadoUsuario[userId];
  const nombre = empleado.nombre;
  const canalId = empleado.canal_id;

  const mensaje =
    `💸 *He recibido un adelanto*\n\n` +
    `👷 *Empleado:* ${nombre}\n` +
    `📅 *Fecha:* ${fecha}\n` +
    `🕒 *Hora:* ${hora}\n` +
    `💰 *Importe:* ${cantidad.toFixed(2)} €`;

  // Enviar al canal
  await bot.sendMessage(canalId, mensaje, { parse_mode: "Markdown" });

  // Confirmar al empleado y quitar teclado temporal
  await bot.sendMessage(chatId, "✅ Adelanto registrado correctamente.", {
    reply_markup: { remove_keyboard: true }
  });

  // Guardar adelanto en memoria
  addRegistro({
    userId,
    tipo: "Adelanto",
    fecha,
    hora,
    cantidad
  });

  // Limpiar estado
  delete estadoUsuario[userId];

  // Volver a mostrar el menú principal
  await refrescarTeclado(chatId);
}

/**
 * Cancelar flujo de adelanto
 */
async function cancelarAdelanto(msg, estadoUsuario) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;

  if (estadoUsuario[userId]?.tipo === "Adelanto") {
    delete estadoUsuario[userId];
  }

  await bot.sendMessage(chatId, "❌ Adelanto cancelado.", {
    reply_markup: { remove_keyboard: true }
  });

  return refrescarTeclado(chatId);
}

module.exports = {
  mostrarSolicitudAdelanto,
  procesarAdelanto,
  confirmarAdelanto,
  cancelarAdelanto
};
