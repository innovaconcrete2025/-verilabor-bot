// scheduler.js
const { EMPLEADOS, RECORDATORIO_ENTRADA_HORAS } = require("./config");
const { getRegistrosDia, tieneEntradaEnFecha } = require("./storage");

// Devuelve la fecha de hoy en formato DD/MM/AAAA (igual que en registros.json)
function hoyDDMMYYYY() {
  const ahora = new Date();
  const dd = String(ahora.getDate()).padStart(2, "0");
  const mm = String(ahora.getMonth() + 1).padStart(2, "0");
  const yyyy = ahora.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

// Devuelve HH:MM en formato 24h
function horaActualHHMM() {
  const ahora = new Date();
  const hh = String(ahora.getHours()).padStart(2, "0");
  const mm = String(ahora.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

/**
 * Comprueba si el usuario tiene "Ausencia" registrada para esa fecha.
 */
function tieneAusenciaEnFecha(userId, fecha) {
  const registrosDia = getRegistrosDia(Number(userId), fecha);
  return registrosDia.some((r) => r.tipo === "Ausencia");
}

/**
 * Comprueba si el usuario tiene "Vacaciones" registradas para esa fecha.
 */
function tieneVacacionesEnFecha(userId, fecha) {
  const registrosDia = getRegistrosDia(Number(userId), fecha);
  return registrosDia.some((r) => r.tipo === "Vacaciones");
}

/**
 * Mensaje distinto según la hora del recordatorio.
 * Horarios actuales (config.js):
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
 *   - La hora actual está en RECORDATORIO_ENTRADA_HORAS
 *   - El usuario NO tiene Ausencia hoy
 *   - El usuario NO tiene Vacaciones hoy
 *   - El usuario NO tiene Entrada hoy
 * - Cada combo (fecha + hora) se lanza solo una vez por día.
 */
function startRecordatoriosEntrada(bot) {
  const MS_POR_MINUTO = 60 * 1000;

  // Set para evitar repetir el mismo recordatorio (fecha + hora)
  const ejecuciones = new Set(); // clave: `${fecha}_${hora}`

  setInterval(async () => {
    try {
      const hora = horaActualHHMM();
      const hoy = hoyDDMMYYYY();

      // ¿Es una de las horas configuradas para recordatorio?
      if (!RECORDATORIO_ENTRADA_HORAS.includes(hora)) {
        return;
      }

      const clave = `${hoy}_${hora}`;
      if (ejecuciones.has(clave)) {
        // Ya ejecutamos este recordatorio hoy a esta hora
        return;
      }
      ejecuciones.add(clave);

      // Recorremos cada empleado configurado
      for (const userId of Object.keys(EMPLEADOS)) {
        const empleado = EMPLEADOS[userId];

        // Si tiene Ausencia hoy → no molestamos
        if (tieneAusenciaEnFecha(userId, hoy)) {
          continue;
        }

        // Si tiene Vacaciones hoy → tampoco molestamos
        if (tieneVacacionesEnFecha(userId, hoy)) {
          continue;
        }

        // Si ya tiene Entrada hoy → no mandamos recordatorio
        if (tieneEntradaEnFecha(Number(userId), hoy)) {
          continue;
        }

        // Creamos mensaje según la hora del recordatorio
        const mensaje = crearMensajeRecordatorio(empleado, hora);

        try {
          await bot.sendMessage(userId, mensaje, { parse_mode: "Markdown" });
          console.log(
            `[scheduler] Recordatorio ${hora} enviado a ${userId} (${empleado.nombre})`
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
 * Más adelante añadiremos:
 *  - Resumen semanal automático
 *  - Aviso al administrador si no fichan, etc.
 */
function startSchedulers(bot) {
  startRecordatoriosEntrada(bot);
}

module.exports = {
  startSchedulers
};
