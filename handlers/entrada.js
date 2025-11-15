const bot = require("../bot");
const { EMPLEADOS } = require("../config");
// const { horariosDelDia } = require("./definir_horario"); // ❌ Ya no hace falta
const { addRegistro } = require("../storage"); // 👈 nuevo

function iniciarEntrada(msg, ahora, estadoUsuario) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;

  // ❌ Eliminado: ya no obligamos a definir horario antes de la entrada
  // if (!horariosDelDia[userId] || !horariosDelDia[userId].completado) {
  //   return bot.sendMessage(
  //     chatId,
  //     "⚠️ Debes definir tu horario del día antes de fichar entrada. Usa el botón 🗓️ del menú."
  //   );
  // }

  const fecha = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid" }).format(ahora);
  const hora = ahora.toLocaleTimeString("es-ES", { timeZone: "Europe/Madrid", hour12: false });

  estadoUsuario[userId] = {
    tipo: "Entrada",
    fecha,
    hora,
    esperandoUbicacion: true
  };

  return bot.sendMessage(
    chatId,
    `📍 Por favor, envía tu ubicación para continuar con el fichaje de *Entrada*`,
    {
      parse_mode: "Markdown",
      reply_markup: {
        keyboard: [[{ text: "📍 Enviar ubicación", request_location: true }]],
        resize_keyboard: true,
        one_time_keyboard: true
      }
    }
  );
}

async function confirmarEntrada(msg, estadoUsuario) {
  const userId = msg.from.id;
  const chatId = msg.chat.id;
  const empleado = EMPLEADOS[userId];
  if (!empleado || !estadoUsuario[userId]) return;

  const { fecha, hora, ubicacion } = estadoUsuario[userId];
  if (!ubicacion) {
    await bot.sendMessage(chatId, "⚠️ No se detectó ubicación. Intenta de nuevo.");
    delete estadoUsuario[userId];
    return;
  }

  const mapsLink = `https://maps.google.com/?q=${ubicacion.lat},${ubicacion.lon}`;
  const nombre = empleado.nombre;
  const canalId = empleado.canal_id;

  const mensaje =
    `🕓 *🟢 Entrada registrada*\n\n` +
    `👷 *Empleado:* ${nombre}\n` +
    `📅 *Fecha:* ${fecha}\n` +
    `🕒 *Hora:* ${hora}\n` +
    `🌍 [Ver ubicación](${mapsLink})`;

  await bot.sendMessage(canalId, mensaje, { parse_mode: "Markdown" });

  await bot.sendMessage(chatId, "✅ Entrada registrada correctamente.", {
    reply_markup: { remove_keyboard: true }
  });

  // Guardar entrada en memoria
  addRegistro({
    userId,
    tipo: "Entrada",
    fecha,
    hora
  });

  delete estadoUsuario[userId];
}

module.exports = {
  iniciarEntrada,
  confirmarEntrada
};
