// scheduler.js
const { EMPLEADOS, RECORDATORIO_ENTRADA_HORAS } = require("./config");
const { getRegistros } = require("./storage"); // ⬅ ajusta el nombre si tu función es distinta

// Devuelve YYYY-MM-DD (fecha de hoy)
function hoyYYYYMMDD() {
  const ahora = new Date();
  return ahora.toISOString().slice(0, 10);
}

// Devuelve HH:MM en formato 24h
function horaActualHHMM() {
  const ahora = new Date();
  const hh = String(ahora.getHours()).padStart(2, "0");
  const mm = String(ahora.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

function tieneEntradaHoy(registros, userId, fecha) {
  return registros.some(
    (r) =>
      r.userId === Number(userId) &&
      r.tipo === "entrada" &&
      r.fecha === fecha
  );
}

function tieneAusenciaHoy(registros, userId, fecha) {
  return registros.some(
    (r) =>
      r.userId === Number(userId) &&
      r.tipo === "ausencia" &&
      r.fecha === fecha
  );
}

function tieneVacacionesHoy(registros, userId, fecha) {
  return registros.some(
    (r) =>
      r.userId === Number(userId) &&
      r.tipo === "vacaciones" &&
      r.fecha === fecha
  );
}

/**
 * Mensaje distinto según la hora del recordatorio.
 * Horarios que tenemos ahora:
 *  - 08:30 → En 15 min
 *  - 08:40 → En 5 min
 *  - 08:45 → Ya deberían estar
 *  - 09:00 → El trabajo empieza ahora
 */
function crearMensajeRecordatorio(empleado, hora) {
  let cuerpo = "";

  switch (hora) {
    case "08:30":
      cuerpo =
        `En *15 minutos* debes estar en la obra.\n` +
        `Ve organizándote para salir si no lo has hecho ya.`;
      break;
    case "08:40":
      cuerpo =
        `En *5 minutos* debes estar en la obra.\n` +
        `Es el momento de moverse si aún no estás de camino.`;
      break;
    case "08:45":
      cuerpo =
        `A esta hora deberías estar ya en la obra.\n` +
        `Si aún no estás allí, trata de llegar lo antes posible.`;
      break;
    case "09:00":
      cuerpo =
        `El trabajo empieza *ahora* y todavía no has fichado tu entrada.\n` +
        `Abre Verilabor y ficha la entrada en cuanto llegues.`;
      break;
    default:
      cuerpo =
        `Aún no has fichado tu *entrada* hoy.\n` +
        `Por favor, entra en Verilabor y ficha tu entrada cuando puedas.`;
  }

  const mensaje =
    `🔔 *Recordatorio de entrada*\n\n` +
    `Hola, ${empleado.nombre}.\n` +
    `${cuerpo}`;

  return mensaje;
}

/**
 * Recordatorios de entrada:
 * - Se comprueban cada minuto.
 * - Solo se envía si:
 *   - Hora actual está en RECORDATORIO_ENTRADA_HORAS
 *   - No tiene ausencia ni vacaciones hoy
 *   - No tiene entrada hoy
 * - Cada combo (fecha + hora) se lanza solo una vez.
 */
function startRecordatoriosEntrada(bot) {
  const MS_POR_MINUTO = 60 * 1000;

  // Set para evitar repetir el mismo recordatorio (fecha + hora)
  const ejecuciones = new Set(); // clave: `${fecha}_${hora}`

  setInterval(async () => {
    try {
      const ahora = horaActualHHMM();
      const hoy = hoyYYYYMMDD();

      // ¿Esta hora es una hora de recordatorio?
      if (!RECORDATORIO_ENTRADA_HORAS.includes(ahora)) {
        return;
      }

      const clave = `${hoy}_${ahora}`;
      if (ejecuciones.has(clave)) {
        // Ya ejecutamos este recordatorio hoy a esta hora
        return;
      }
      ejecuciones.add(clave);

      const registros = getRegistros();

      for (const userId of Object.keys(EMPLEADOS)) {
        const empleado = EMPLEADOS[userId];

        // Si tiene ausencia o vacaciones hoy → no molestamos
        if (
          tieneAusenciaHoy(registros, userId, hoy) ||
          tieneVacacionesHoy(registros, userId, hoy)
        ) {
          continue;
        }

        // Si ya fichó entrada hoy → tampoco molestamos
        if (tieneEntradaHoy(registros, userId, hoy)) {
          continue;
        }

        const mensaje = crearMensajeRecordatorio(empleado, ahora);

        try {
          await bot.sendMessage(userId, mensaje, { parse_mode: "Markdown" });
          console.log(
            `[scheduler] Recordatorio ${ahora} enviado a ${userId} (${empleado.nombre})`
          );
        } catch (err) {
          console.error(
            `[scheduler] Error enviando recordatorio a ${userId}:`,
            err.message || err
          );
        }
      }
    } catch (err) {
      console.error(
        "[scheduler] Error general en recordatorios de entrada:",
        err
      );
    }
  }, MS_POR_MINUTO);
}

/**
 * Punto de entrada para todas las tareas programadas.
 * Aquí luego añadiremos:
 *  - Resumen semanal automático
 *  - Otras tareas (alertas, etc.)
 */
function startSchedulers(bot) {
  startRecordatoriosEntrada(bot);
}

module.exports = {
  startSchedulers
};

