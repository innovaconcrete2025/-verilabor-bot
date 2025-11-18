const bot = require("../bot");
const { EMPLEADOS } = require("../config");

/**
 * Maneja la ubicación recibida para:
 * - Salida normal (y otros flujos que usen ubicación sin foto)
 *
 * ⚠️ IMPORTANTE:
 * La ENTRADA con foto se gestiona ahora en index.js:
 *  1) ubicación
 *  2) foto
 *  3) confirmar
 * Por eso aquí ignoramos el tipo "Entrada".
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

  // La ENTRADA con foto ya NO se gestiona aquí (se hace en index.js)
  if (estado.tipo === "Entrada") {
    return;
  }

  // Guardar la ubicación en el estado del usuario con formato homogéneo
  estadoUsuario[userId].ubicacion = {
    lat: msg.location.latitude,
    lon: msg.location.longitude
  };
  estadoUsuario[userId].esperandoUbicacion = false;
  estadoUsuario[userId].updatedAt = Date.now(); // 👈 marcamos última actividad

  // Mensaje de confirmación según el tipo
  let textoConfirmacion = "";

  if (estado.tipo === "Salida") {
    textoConfirmacion =
      `Vas a registrar:\n\n` +
      `🔴 *Salida*\n` +
      `📅 *Fecha:* ${estado.fecha}\n` +
      `🕒 *Hora:* ${estado.hora}\n\n` +
      `¿Confirmas el fichaje?`;
  } else {
    // Fallback por si llegara otro tipo
    textoConfirmacion =
      `Vas a registrar una acción con ubicación:\n\n` +
      `📅 *Fecha:* ${estado.fecha}\n` +
      `🕒 *Hora:* ${estado.hora}\n\n` +
      `¿Confirmas la acción?`;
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
