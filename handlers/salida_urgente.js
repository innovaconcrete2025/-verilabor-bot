const bot = require("../bot");
const { EMPLEADOS } = require("../config");
const { guardarEnSheet } = require("../utils");

function iniciarSalidaUrgente(msg, ahora, estadoUsuario) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;

  const fecha = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid" }).format(ahora);
  const hora = ahora.toLocaleTimeString("es-ES", { timeZone: "Europe/Madrid", hour12: false });

  estadoUsuario[userId] = {
    tipo: "SalidaUrgente",
    fecha,
    hora,
    paso: "ubicacion"
  };

  return bot.sendMessage(chatId, `📍 Por favor, envía tu ubicación para registrar la *Salida urgente*`, {
    parse_mode: "Markdown",
    reply_markup: {
      keyboard: [[{ text: "📍 Enviar ubicación", request_location: true }]],
      resize_keyboard: true,
      one_time_keyboard: true
    }
  });
}

async function procesarSalidaUrgente(msg, estadoUsuario) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const datos = estadoUsuario[userId];

  if (!datos) return;

  if (msg.location && datos.paso === "ubicacion") {
    datos.ubicacion = {
      lat: msg.location.latitude,
      lon: msg.location.longitude
    };
    datos.paso = "motivo";
    return bot.sendMessage(chatId, `📝 Escribe el *motivo* de la salida urgente:`, { parse_mode: "Markdown" });
  }

  if (msg.text && datos.paso === "motivo") {
    datos.motivo = msg.text.trim();
    datos.paso = "confirmar";

    return bot.sendMessage(chatId, `¿Confirmas registrar la *salida urgente* con el siguiente motivo?

"${datos.motivo}"`, {
      parse_mode: "Markdown",
      reply_markup: {
        inline_keyboard: [
          [
            { text: "✅ Aceptar", callback_data: "confirmar_salida_urgente" },
            { text: "❌ Cancelar", callback_data: "cancelar_salida_urgente" }
          ]
        ]
      }
    });
  }
}

async function confirmarSalidaUrgente(callbackQuery, estadoUsuario) {
  const userId = callbackQuery.from.id;
  const chatId = callbackQuery.message.chat.id;
  const datos = estadoUsuario[userId];
  const empleado = EMPLEADOS[userId];

  if (!datos || !empleado) return;

  const { fecha, hora, ubicacion, motivo } = datos;

  const mapsLink = `https://maps.google.com/?q=${ubicacion.lat},${ubicacion.lon}`;
  const nombre = empleado.nombre;
  const canalId = empleado.canal_id;

  const detalle = `🔺 Salida urgente registrada\n👷 Empleado: ${nombre}\n📅 Fecha: ${fecha}\n🕒 Hora: ${hora}\n📝 Motivo: ${motivo}\n🌍 Ver ubicación: ${mapsLink}`;

  const mensaje = `🔺 *Salida urgente registrada*\n\n👷 *Empleado:* ${nombre}\n📅 *Fecha:* ${fecha}\n🕒 *Hora:* ${hora}\n📝 *Motivo:* ${motivo}\n🌍 [Ver ubicación](${mapsLink})`;

  await guardarEnSheet(empleado, fecha, hora, "Salida urgente", detalle);
  await bot.sendMessage(canalId, mensaje, { parse_mode: "Markdown" });
  await bot.sendMessage(chatId, "✅ Salida urgente registrada correctamente.", {
    reply_markup: { remove_keyboard: true }
  });

  delete estadoUsuario[userId];
}

async function cancelarSalidaUrgente(callbackQuery, estadoUsuario) {
  const chatId = callbackQuery.message.chat.id;
  const userId = callbackQuery.from.id;
  delete estadoUsuario[userId];
  await bot.sendMessage(chatId, "❌ Salida urgente cancelada.", {
    reply_markup: { remove_keyboard: true }
  });
}

module.exports = {
  iniciarSalidaUrgente,
  procesarSalidaUrgente,
  confirmarSalidaUrgente,
  cancelarSalidaUrgente
};
