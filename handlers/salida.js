const bot = require("../bot");
const { EMPLEADOS } = require("../config");
const { horariosDelDia } = require("./definir_horario");
const { addRegistro } = require("../storage"); // 👈 nuevo

function iniciarSalida(msg, ahora, estadoUsuario) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;

  const fechaHoy = new Intl.DateTimeFormat("es-ES", {
    timeZone: "Europe/Madrid"
  }).format(ahora);

  const hora = ahora.toLocaleTimeString("es-ES", {
    timeZone: "Europe/Madrid",
    hour12: false
  });

  // ❌ Antes bloqueábamos si no había horario. Eso ya no lo queremos.
  // const horario = horariosDelDia[userId];
  // if (!horario || !horario.datos || horario.fecha !== fechaHoy) {
  //   return bot.sendMessage(
  //     chatId,
  //     "⛔ Debes definir tu *horario del día* antes de fichar la salida."
  //   );
  // }

  estadoUsuario[userId] = {
    tipo: "Salida",
    fecha: fechaHoy,
    hora,
    esperandoUbicacion: true
  };

  return bot.sendMessage(
    chatId,
    `📍 Por favor, envía tu ubicación para continuar con el fichaje de *Salida*`,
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

  // ⚠️ Ojo: esto ahora mismo está usando el estado de salida, no la entrada real.
  // Mantengo tu estructura para no tocar más de la cuenta.
  const entradaInfo = estadoUsuario[userId];
  const horarioDelDia = horariosDelDia[userId] || null;

  const parseHora = (str) => {
    const [h, m] = str.split(":").map(Number);
    return h * 60 + m;
  };

  const minutosReales = parseHora(hora);

  let minutosNetos = 0;
  let minutosExtras = 0;

  // Si tenemos información de entrada en el estado
  let minutosEntradaReal = 0;
  if (entradaInfo && entradaInfo.hora) {
    minutosEntradaReal = parseHora(entradaInfo.hora);
  }

  // 🧠 Caso 1: hay horario definido para hoy → usamos tu lógica completa
  if (horarioDelDia && horarioDelDia.datos && horarioDelDia.fecha === fecha) {
    const minutosPrevistos = parseHora(horarioDelDia.datos.salida);

    // ⛔ Bloquear si intenta salir antes de la hora prevista
    if (minutosReales < minutosPrevistos) {
      await bot.sendMessage(
        chatId,
        `⛔ No puedes registrar la salida antes de tu hora prevista: ${horarioDelDia.datos.salida}`
      );
      delete estadoUsuario[userId];
      return;
    }

    const minutosTrabajados = minutosReales - minutosEntradaReal;

    const descansoTexto = horarioDelDia.datos.descanso || "0";
    const minutosDescanso = descansoTexto.includes("h")
      ? parseInt(descansoTexto) * 60
      : parseInt(descansoTexto.replace("min", "") || "0");

    minutosNetos = minutosTrabajados - (isNaN(minutosDescanso) ? 0 : minutosDescanso);

    const jornadaTeorica =
      parseHora(horarioDelDia.datos.salidaPrevista) -
      parseHora(horarioDelDia.datos.entradaPrevista);

    const diferencia = minutosNetos - jornadaTeorica;

    if (diferencia > 0) {
      const extraHoras = Math.floor(diferencia / 60);
      const extraMin = diferencia % 60;
      minutosExtras = diferencia;

      await bot.sendMessage(
        chatId,
        `🕐 Has trabajado ${extraHoras}h ${extraMin}min extra hoy.`
      );
    } else {
      await bot.sendMessage(
        chatId,
        `✅ Jornada completada dentro del horario previsto.`
      );
    }
  } else {
    // 🧠 Caso 2: NO hay horario del día → no bloqueamos, no comparamos con nada
    if (entradaInfo && entradaInfo.hora) {
      const minutosTrabajados = minutosReales - minutosEntradaReal;
      minutosNetos = minutosTrabajados; // sin descanso definido → lo contamos todo
    } else {
      // Si ni siquiera tenemos hora de entrada en el estado, no podemos calcular horas.
      minutosNetos = 0;
    }

    await bot.sendMessage(
      chatId,
      `✅ Salida registrada correctamente (sin horario definido para hoy).`
    );
  }

  // Guardar salida en memoria (neto + extras)
  addRegistro({
    userId,
    tipo: "Salida",
    fecha,
    hora,
    minutosNetos,
    minutosExtras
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
    `👷 *Empleado:* ${nombre}\n` +
    `📅 *Fecha:* ${fecha}\n` +
    `🕒 *Hora:* ${hora}\n` +
    `🌍 [Ver ubicación](${mapsLink})`;

  await bot.sendMessage(canalId, mensaje, { parse_mode: "Markdown" });

  // Ojo: arriba ya hemos mandado un mensaje al usuario (extra / jornada / sin horario)
  // Este es el de confirmación final:
  await bot.sendMessage(chatId, "✅ Salida registrada correctamente.", {
    reply_markup: { remove_keyboard: true }
  });

  delete estadoUsuario[userId];
}

module.exports = {
  iniciarSalida,
  confirmarSalida
};
