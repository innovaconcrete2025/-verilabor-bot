const bot = require("../bot");
const { EMPLEADOS } = require("../config");
const { addRegistro, tieneSalidaEnFecha, tieneEntradaEnFecha } = require("../storage");
const { cargarRegistros, formatearDuracion } = require("../utils");

/**
 * Une fecha ES ("16/11/2025") + hora ("14:32" o "14:32:10")
 * y devuelve un objeto Date.
 */
function combinarFechaHoraES(fechaES, horaStr) {
  const [dia, mes, anio] = fechaES.split("/").map(Number);
  const partesHora = horaStr.split(":").map(Number);
  const h = partesHora[0] || 0;
  const m = partesHora[1] || 0;
  const s = partesHora[2] || 0;

  return new Date(anio, mes - 1, dia, h, m, s);
}

/**
 * Formatea un registro para el "historial de hoy"
 */
function formatearRegistroDia(registro) {
  const hora = registro.hora || "--:--";
  const tipo = (registro.tipo || "").toString().toLowerCase();

  if (tipo === "entrada") {
    return `🟢 Entrada — ${hora}`;
  }

  if (tipo === "salida") {
    // Si tenemos minutos netos guardados, mostramos también el tiempo trabajado
    if (registro.minutosNetos != null) {
      const tiempoNeto = formatearDuracion(registro.minutosNetos * 60000);
      return `🔴 Salida — ${hora}\n   ⏱️ Tiempo trabajado (neto): ${tiempoNeto}`;
    }
    return `🔴 Salida — ${hora}`;
  }

  if (
    tipo === "salida urgente" ||
    tipo === "salida_urgente" ||
    tipo === "salidaurgente" ||
    tipo.includes("urgente")
  ) {
    const motivo = registro.motivo || "Sin motivo especificado";
    return `🔺 Salida urgente — ${hora}\n   Motivo: ${motivo}`;
  }

  if (tipo === "adelanto") {
    const importe = registro.importe ?? registro.cantidad ?? "Importe no especificado";
    return `💰 Adelanto — ${hora}\n   Importe: ${importe} €`;
  }

  if (tipo === "ausencia") {
    const detalle = registro.detalle || registro.motivo || "Día completo";
    return `🚫 Ausencia — ${detalle}`;
  }

  if (tipo === "vacaciones") {
    const desde = registro.fechaInicio || registro.desde || registro.fecha || "";
    const hasta = registro.fechaFin || registro.hasta || "";
    if (desde && hasta) {
      return `🏖️ Vacaciones — del ${desde} al ${hasta}`;
    }
    return `🏖️ Vacaciones`;
  }

  return `📌 ${registro.tipo || "Registro"} — ${hora}`;
}

/**
 * ==========================
 *  INICIAR SALIDA
 * ==========================
 */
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

  // 1) No permitir salida sin entrada previa
  if (!tieneEntradaEnFecha(userId, fechaHoy)) {
    return bot.sendMessage(
      chatId,
      "⚠️ No puedes fichar salida sin haber registrado una entrada hoy."
    );
  }

  // 2) No permitir más de una salida al día
  if (tieneSalidaEnFecha(userId, fechaHoy)) {
    return bot.sendMessage(
      chatId,
      "⚠️ Ya has registrado una salida hoy. No puedes registrar otra."
    );
  }

  // Guardamos estado temporal
  estadoUsuario[userId] = {
    tipo: "Salida",
    fecha: fechaHoy,
    hora,
    esperandoUbicacion: true,
    updatedAt: Date.now() // 👈 importante para limpieza de estados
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

/**
 * ==========================
 *  CONFIRMAR SALIDA
 * ==========================
 */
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

  const mapsLink = `https://maps.google.com/?q=${ubicacion.lat},${ubicacion.lon}`;
  const nombre = empleado.nombre;
  const canalId = empleado.canal_id;

  // Cargamos registros guardados
  const registros = cargarRegistros();

  // Buscar la última ENTRADA de ese día
  const entradasHoy = registros.filter(
    (r) => r.userId === userId && r.tipo === "Entrada" && r.fecha === fecha
  );

  let textoHoras = "";
  let minutosNetos = null; // 👈 aquí guardamos el tiempo neto trabajado (para JSON y resúmenes)

  if (entradasHoy.length > 0) {
    const ultimaEntrada = entradasHoy[entradasHoy.length - 1];

    if (ultimaEntrada.hora && ultimaEntrada.fecha) {
      const inicio = combinarFechaHoraES(ultimaEntrada.fecha, ultimaEntrada.hora);
      const fin = combinarFechaHoraES(fecha, hora);

      const diffMs = fin - inicio;

      if (diffMs > 0) {
        // Minutos totales entre entrada y salida
        const minutosTotales = Math.floor(diffMs / 60000);

        // Descanso estándar de 20 minutos
        const DESCANSO_MIN = 20;

        // Minutos netos del día, nunca negativos
        minutosNetos = Math.max(0, minutosTotales - DESCANSO_MIN);

        // Formateamos para mostrar (usamos minutos netos, NO los totales)
        const netMs = minutosNetos * 60000;
        textoHoras = formatearDuracion(netMs);
      }
    }
  }

  // Mensaje al canal del empleado
  let mensaje =
    `🕓 *🔴 Salida registrada*\n\n` +
    `👷 *Empleado:* ${nombre}\n` +
    `📅 *Fecha:* ${fecha}\n` +
    `🕒 *Hora:* ${hora}\n` +
    `🌍 [Ver ubicación](${mapsLink})`;

  if (textoHoras) {
    mensaje +=
      `\n⏱️ *Tiempo trabajado (neto):* ${textoHoras}\n` +
      `🧩 Descanso estándar descontado: 20 min`;
  }

  await bot.sendMessage(canalId, mensaje, { parse_mode: "Markdown" });

  // Mensaje para el empleado
  let msgEmpleado = "✅ Salida registrada correctamente.";
  if (textoHoras) {
    msgEmpleado += `\nHoy has trabajado *${textoHoras}* (descanso de 20 min descontado).`;
  }

  await bot.sendMessage(chatId, msgEmpleado, {
    parse_mode: "Markdown",
    reply_markup: { remove_keyboard: true }
  });

  // Guardar registro de salida
  const registroSalida = {
    userId,
    tipo: "Salida",
    fecha,
    hora
  };

  if (minutosNetos !== null) {
    registroSalida.minutosNetos = minutosNetos; // 👈 clave para el resumen semanal
  }

  addRegistro(registroSalida);

  // 🔁 Volvemos a cargar registros para generar el historial del día
  const registrosActualizados = cargarRegistros();
  const registrosHoy = registrosActualizados
    .filter((r) => r.userId === userId && r.fecha === fecha)
    .sort((a, b) => {
      const hA = (a.hora || "").toString();
      const hB = (b.hora || "").toString();
      return hA.localeCompare(hB);
    });

  if (registrosHoy.length > 0) {
    const lineas = registrosHoy.map(formatearRegistroDia);

    const textoHistorial =
      `📅 *Historial de hoy*\n` +
      `👷 Empleado: *${empleado.nombre}*\n` +
      `📆 Fecha: *${fecha}*\n\n` +
      lineas.join("\n\n");

    await bot.sendMessage(chatId, textoHistorial, { parse_mode: "Markdown" });
  }

  delete estadoUsuario[userId];
}

module.exports = {
  iniciarSalida,
  confirmarSalida
};
