const bot = require("../bot");
const { EMPLEADOS } = require("../config");
const { guardarEnSheet } = require("../utils");
const { horariosDelDia } = require("./definir_horario");
const { google } = require("googleapis"); // para el append

function iniciarSalida(msg, ahora, estadoUsuario) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const horario = horariosDelDia[userId];

  // ⛔ Bloquear si no ha definido horario
  if (!horario || !horario.datos) {
    return bot.sendMessage(chatId, "⛔ Debes definir tu *horario del día* antes de fichar la salida.");
  }

  const fecha = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid" }).format(ahora);
  const hora = ahora.toLocaleTimeString("es-ES", { timeZone: "Europe/Madrid", hour12: false });

  estadoUsuario[userId] = {
    tipo: "Salida",
    fecha,
    hora,
    esperandoUbicacion: true
  };

  return bot.sendMessage(chatId, `📍 Por favor, envía tu ubicación para continuar con el fichaje de *Salida*`, {
    parse_mode: "Markdown",
    reply_markup: {
      keyboard: [[{ text: "📍 Enviar ubicación", request_location: true }]],
      resize_keyboard: true,
      one_time_keyboard: true
    }
  });
}

async function confirmarSalida(msg, estadoUsuario) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const empleado = EMPLEADOS[userId];
  if (!empleado || !estadoUsuario[userId]) return;

  const { fecha, hora, ubicacion } = estadoUsuario[userId];
  if (!ubicacion) {
    await bot.sendMessage(chatId, "⚠️ No se detectó ubicación. Intenta de nuevo.");
    delete estadoUsuario[userId];
    return;
  }

  const entradaInfo = estadoUsuario[userId];
  const horarioDelDia = horariosDelDia[userId];

  const parseHora = (str) => {
    const [h, m] = str.split(":").map(Number);
    return h * 60 + m;
  };

  const minutosReales = parseHora(hora);
  const minutosPrevistos = parseHora(horarioDelDia.datos.salida);

  // ⛔ Bloquear si intenta salir antes de la hora prevista
  if (minutosReales < minutosPrevistos) {
    await bot.sendMessage(chatId, `⛔ No puedes registrar la salida antes de tu hora prevista: ${horarioDelDia.datos.salida}`);
    delete estadoUsuario[userId];
    return;
  }

  const minutosEntradaReal = parseHora(entradaInfo.hora);
  const minutosTrabajados = minutosReales - minutosEntradaReal;

  const descansoTexto = horarioDelDia.datos.descanso || "0";
  const minutosDescanso = descansoTexto.includes("h")
    ? parseInt(descansoTexto) * 60
    : parseInt(descansoTexto.replace("min", ""));

  const minutosNetos = minutosTrabajados - minutosDescanso;

  const jornadaTeorica = parseHora(horarioDelDia.datos.salidaPrevista) - parseHora(horarioDelDia.datos.entradaPrevista);
  const diferencia = minutosNetos - jornadaTeorica;

  let extraHoras = 0;
  let extraMin = 0;

  if (diferencia > 0) {
    extraHoras = Math.floor(diferencia / 60);
    extraMin = diferencia % 60;
    await bot.sendMessage(chatId, `🕐 Has trabajado ${extraHoras}h ${extraMin}min extra hoy.`);
  } else {
    await bot.sendMessage(chatId, `✅ Jornada completada dentro del horario previsto.`);
  }

  await google.sheets("v4").spreadsheets.values.append({
    spreadsheetId: empleado.sheet_id,
    range: "HorasExtra!A:H",
    valueInputOption: "USER_ENTERED",
    requestBody: {
      values: [[
        fecha,
        empleado.nombre,
        entradaInfo.hora,
        hora,
        descansoTexto,
        `${horarioDelDia.datos.entradaPrevista}–${horarioDelDia.datos.salidaPrevista}`,
        `${Math.floor(minutosNetos / 60)}h ${minutosNetos % 60}min`,
        `${extraHoras}h ${extraMin}min`
      ]]
    }
  });

  const mapsLink = `https://maps.google.com/?q=${ubicacion.lat},${ubicacion.lon}`;
  const nombre = empleado.nombre;
  const canalId = empleado.canal_id;

  const detalle =
    `🕓 🔴 Salida registrada\n` +
    `👷 Empleado: ${nombre}\n` +
    `📅 Fecha: ${fecha}\n` +
    `🕒 Hora: ${hora}\n` +
    `🌍 Ver ubicación: ${mapsLink}`;

  const mensaje =
    `🕓 *🔴 Salida registrada*\n\n` +
    `👷 *Empleado:* ${nombre}\n📅 *Fecha:* ${fecha}\n🕒 *Hora:* ${hora}\n🌍 [Ver ubicación](${mapsLink})`;

  await guardarEnSheet(empleado, fecha, hora, "Salida", detalle);
  await bot.sendMessage(canalId, mensaje, { parse_mode: "Markdown" });

  await bot.sendMessage(chatId, "✅ Salida registrada correctamente.", {
    reply_markup: { remove_keyboard: true }
  });

  delete estadoUsuario[userId];
}

module.exports = {
  iniciarSalida,
  confirmarSalida
};
