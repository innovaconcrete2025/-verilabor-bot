const bot = require("../bot");
const { EMPLEADOS } = require("../config");

/**
 * Maneja la ubicación recibida para Entrada y Salida normales.
 * La Salida urgente se gestiona aparte en index.js.
 */
async function handleUbicacion(msg, ahora, estadoUsuario) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const empleado = EMPLEADOS[userId];

  // Si no es empleado conocido, ignoramos
  if (!empleado) return;

  const estado = estadoUsuario[userId];

  // Si no hay estado activo o no se espera ubicación, ignoramos
  if (!estado || !estado.esperandoUbicacion) {
    return;
  }

  // Guardar la ubicación en el estado del usuario
  estadoUsuario[userId].ubicacion = msg.location;
  estadoUsuario[userId].esperandoUbicacion = false;
  estadoUsuario[userId].updatedAt = Date.now(); // 👈 marcamos última actividad

  // Mensaje de confirmación según el tipo
  let textoConfirmacion = "";

  if (estado.tipo === "Entrada") {
    textoConfirmacion =
      `Vas a registrar:\n\n` +
      `🟢 *Entrada*\n` +
      `📅 *Fecha:* ${estado.fecha}\n` +
      `🕒 *Hora:* ${estado.hora}\n\n` +
      `¿Confirmas el fichaje?`;
  } else if (estado.tipo === "Salida") {
    textoConfirmacion =
      `Vas a registrar:\n\n` +
      `🔴 *Salida*\n` +
      `📅 *Fecha:* ${estado.fecha}\n` +
      `🕒 *Hora:* ${estado.hora}\n\n` +
      `¿Confirmas el fichaje?`;
  } else {
    // Fallback por si llegara otro tipo
    textoConfirmacion = `¿Confirmas la acción?`;
  }

  await bot.sendMessage(chatId, textoConfirmacion, {
    parse_mode: "Markdown",
    reply_markup: {
      keyboard: [
        [{ text: "✅ Aceptar" }],
        [{ text: "❌ Cancelar" }]
      ],
      resize_keyboard: true,
      one_time_keyboard: true
    }
  });
}

module.exports = { handleUbicacion };
