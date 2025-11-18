// scheduler.js
const {
  EMPLEADOS,
  RECORDATORIO_ENTRADA_HORAS,
  ADMIN_CANAL_ID,
  RESUMEN_SEMANAL_DIA,
  RESUMEN_SEMANAL_HORA
} = require("./config");
const { getRegistrosDia, tieneEntradaEnFecha } = require("./storage");

// Objetivo semanal en minutos (40 horas)
const OBJETIVO_SEMANAL_MIN = 40 * 60;

// ============ Helpers de fechas/horas ============

// Fecha hoy en DD/MM/AAAA (como en registros.json)
function hoyDDMMYYYY() {
  const ahora = new Date();
  const dd = String(ahora.getDate()).padStart(2, "0");
  const mm = String(ahora.getMonth() + 1).padStart(2, "0");
  const yyyy = ahora.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

// Formatear Date → DD/MM/AAAA
function formatearDDMMYYYY(date) {
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

// HH:MM en 24h
function horaActualHHMM() {
  const ahora = new Date();
  const hh = String(ahora.getHours()).padStart(2, "0");
  const mm = String(ahora.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

// Convierte minutos a "X h Y min"
function formatearMinutos(min) {
  const total = Math.round(min || 0);
  const horas = Math.floor(total / 60);
  const minutos = total % 60;
  if (horas === 0) return `${minutos} min`;
  if (minutos === 0) return `${horas} h`;
  return `${horas} h ${minutos} min`;
}

// ============ Consultas sobre registros diarios ============

function tieneAusenciaEnFecha(userId, fecha) {
  const registrosDia = getRegistrosDia(Number(userId), fecha);
  return registrosDia.some((r) => r.tipo === "Ausencia");
}

function tieneVacacionesEnFecha(userId, fecha) {
  const registrosDia = getRegistrosDia(Number(userId), fecha);
  return registrosDia.some((r) => r.tipo === "Vacaciones");
}

// ============ Recordatorios de entrada ============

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

  return (
    `🔔 *Recordatorio de entrada*\n\n` +
    `Hola, ${empleado.nombre}.\n` +
    `${cuerpo}`
  );
}

function startRecordatoriosEntrada(bot) {
  const MS_POR_MINUTO = 60 * 1000;
  const ejecuciones = new Set(); // `${fecha}_${hora}`

  setInterval(async () => {
    try {
      const hora = horaActualHHMM();
      const hoy = hoyDDMMYYYY();

      if (!RECORDATORIO_ENTRADA_HORAS.includes(hora)) return;

      const clave = `${hoy}_${hora}`;
      if (ejecuciones.has(clave)) return;
      ejecuciones.add(clave);

      for (const userId of Object.keys(EMPLEADOS)) {
        const empleado = EMPLEADOS[userId];

        if (tieneAusenciaEnFecha(userId, hoy)) continue;
        if (tieneVacacionesEnFecha(userId, hoy)) continue;
        if (tieneEntradaEnFecha(Number(userId), hoy)) continue;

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

// ============ Aviso al administrador si no hay entrada (09:15) ============

const HORA_AVISO_ADMIN_NO_ENTRADA = "09:15";

function startAvisoNoEntrada(bot) {
  if (!ADMIN_CANAL_ID) {
    console.log(
      "[scheduler] ADMIN_CANAL_ID no definido. Avisos de no entrada desactivados."
    );
    return;
  }

  const MS_POR_MINUTO = 60 * 1000;
  const avisosEnviados = new Set(); // clave: `${fecha}_${userId}`

  setInterval(async () => {
    try {
      const hora = horaActualHHMM();
      if (hora !== HORA_AVISO_ADMIN_NO_ENTRADA) return;

      const hoy = hoyDDMMYYYY();

      for (const userId of Object.keys(EMPLEADOS)) {
        const empleado = EMPLEADOS[userId];
        const clave = `${hoy}_${userId}`;

        if (avisosEnviados.has(clave)) {
          continue;
        }

        // Si tiene ausencia o vacaciones hoy → no se avisa
        if (tieneAusenciaEnFecha(userId, hoy)) continue;
        if (tieneVacacionesEnFecha(userId, hoy)) continue;

        // Si ya ha fichado entrada hoy → tampoco se avisa
        if (tieneEntradaEnFecha(Number(userId), hoy)) continue;

        const mensaje =
          `⚠️ *Aviso automático Verilabor*\n\n` +
          `El empleado *${empleado.nombre}* no ha fichado su *entrada* hoy.\n` +
          `Hora límite: ${HORA_AVISO_ADMIN_NO_ENTRADA}.\n` +
          `Fecha: ${hoy}.`;

        try {
          await bot.sendMessage(ADMIN_CANAL_ID, mensaje, {
            parse_mode: "Markdown"
          });
          avisosEnviados.add(clave);
          console.log(
            `[scheduler] Aviso de no entrada enviado para ${userId} (${empleado.nombre})`
          );
        } catch (err) {
          console.error(
            `[scheduler] Error enviando aviso de no entrada para ${userId}:`,
            err.message || err
          );
        }
      }
    } catch (err) {
      console.error(
        "[scheduler] Error en scheduler de aviso de no entrada:",
        err.message || err
      );
    }
  }, MS_POR_MINUTO);
}

// ============ Resumen semanal automático ============

// Devuelve { inicio, fin } para los últimos 7 días (incluido hoy)
function getRangoUltimos7Dias() {
  const hoy = new Date();
  const fin = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  const inicio = new Date(fin);
  inicio.setDate(fin.getDate() - 6); // 6 días atrás
  return { inicio, fin };
}

function formatearEuros(valor) {
  const n = Number(valor || 0);
  return n.toFixed(2).replace(".", ",") + " €";
}

async function enviarResumenSemanal(bot) {
  if (!ADMIN_CANAL_ID) {
    console.log("[scheduler] ADMIN_CANAL_ID no definido, se omite resumen semanal.");
    return;
  }

  const { inicio, fin } = getRangoUltimos7Dias();

  const dias = [];
  const cursor = new Date(inicio);
  while (cursor <= fin) {
    dias.push(new Date(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }

  let mensaje =
    `📆 *Resumen semanal Verilabor*\n` +
    `Del ${formatearDDMMYYYY(inicio)} al ${formatearDDMMYYYY(fin)}\n\n`;

  let hayDatos = false;

  for (const userId of Object.keys(EMPLEADOS)) {
    const empleado = EMPLEADOS[userId];

    let entradas = 0;
    let salidas = 0;
    let minutosNetos = 0;
    let minutosExtras = 0;
    let adelantosCount = 0;
    let adelantosTotal = 0;
    const diasTrabajo = new Set();
    const diasAusencia = new Set();
    const diasVacaciones = new Set();

    for (const dia of dias) {
      const fechaTexto = formatearDDMMYYYY(dia);
      const registrosDia = getRegistrosDia(Number(userId), fechaTexto);

      if (!registrosDia || registrosDia.length === 0) continue;

      registrosDia.forEach((r) => {
        switch (r.tipo) {
          case "Entrada":
            entradas++;
            diasTrabajo.add(fechaTexto);
            break;
          case "Salida":
            salidas++;
            minutosNetos += Number(r.minutosNetos || 0);
            minutosExtras += Number(r.minutosExtras || 0);
            diasTrabajo.add(fechaTexto);
            break;
          case "Adelanto":
            adelantosCount++;
            adelantosTotal += Number(r.cantidad || 0);
            break;
          case "Ausencia":
            diasAusencia.add(fechaTexto);
            break;
          case "Vacaciones":
            diasVacaciones.add(fechaTexto);
            break;
          default:
            break;
        }
      });
    }

    // Si no hay absolutamente nada esa semana
    if (
      entradas === 0 &&
      salidas === 0 &&
      adelantosCount === 0 &&
      diasTrabajo.size === 0 &&
      diasAusencia.size === 0 &&
      diasVacaciones.size === 0
    ) {
      mensaje +=
        `👤 *${empleado.nombre}*\n` +
        `• Sin actividad registrada esta semana.\n\n`;
      continue;
    }

    hayDatos = true;

    // Cálculo del saldo semanal frente a 40h
    const horasTrabajadasTexto = formatearMinutos(minutosNetos);
    const objetivoTexto = formatearMinutos(OBJETIVO_SEMANAL_MIN);
    const saldoMin = minutosNetos - OBJETIVO_SEMANAL_MIN;

    let saldoAdminTexto = "";
    let saldoEmpleadoTexto = "";

    if (saldoMin < 0) {
      const deficit = Math.abs(saldoMin);
      const deficitTexto = formatearMinutos(deficit);
      saldoAdminTexto = `• Saldo semanal: -${deficitTexto} (horas por recuperar)\n`;
      saldoEmpleadoTexto =
        `• Has trabajado: ${horasTrabajadasTexto}\n` +
        `• Objetivo semanal: ${objetivoTexto}\n` +
        `• Te faltan: ${deficitTexto} para completar las 40 h.\n`;
    } else if (saldoMin > 0) {
      const extra = saldoMin;
      const extraTexto = formatearMinutos(extra);
      saldoAdminTexto = `• Saldo semanal: +${extraTexto} (horas a favor)\n`;
      saldoEmpleadoTexto =
        `• Has trabajado: ${horasTrabajadasTexto}\n` +
        `• Objetivo semanal: ${objetivoTexto}\n` +
        `• Tienes un saldo positivo de: ${extraTexto}.\n`;
    } else {
      saldoAdminTexto = `• Saldo semanal: 0 h (objetivo de 40 h cumplido)\n`;
      saldoEmpleadoTexto =
        `• Has trabajado: ${horasTrabajadasTexto}\n` +
        `• Objetivo semanal: ${objetivoTexto}\n` +
        `• Has cumplido exactamente las 40 h de la semana.\n`;
    }

    // Bloque para el ADMIN
    mensaje += `👤 *${empleado.nombre}*\n`;
    mensaje += `• Días trabajados: ${diasTrabajo.size}\n`;
    mensaje += `• Entradas: ${entradas}\n`;
    mensaje += `• Salidas: ${salidas}\n`;
    mensaje += `• Horas trabajadas: ${horasTrabajadasTexto}\n`;
    mensaje += `• Horas extra: ${formatearMinutos(minutosExtras)}\n`;
    mensaje += `• Adelantos: ${adelantosCount} (total ${formatearEuros(
      adelantosTotal
    )})\n`;
    mensaje += `• Días de ausencia: ${diasAusencia.size}\n`;
    mensaje += `• Días de vacaciones: ${diasVacaciones.size}\n`;
    mensaje += saldoAdminTexto + `\n`;

    // Mensaje PERSONAL para el empleado
    const mensajeEmpleado =
      `📆 *Resumen semanal Verilabor*\n` +
      `Del ${formatearDDMMYYYY(inicio)} al ${formatearDDMMYYYY(fin)}\n\n` +
      `👷 *${empleado.nombre}*\n` +
      saldoEmpleadoTexto;

    try {
      await bot.sendMessage(userId, mensajeEmpleado, { parse_mode: "Markdown" });
      console.log(
        `[scheduler] Resumen semanal enviado al empleado ${userId} (${empleado.nombre})`
      );
    } catch (err) {
      console.error(
        `[scheduler] Error enviando resumen semanal al empleado ${userId}:`,
        err.message || err
      );
    }
  }

  if (!hayDatos) {
    mensaje += "_No hay registros en esta semana._";
  }

  try {
    await bot.sendMessage(ADMIN_CANAL_ID, mensaje, { parse_mode: "Markdown" });
    console.log("[scheduler] Resumen semanal enviado al canal del administrador.");
  } catch (err) {
    console.error(
      "[scheduler] Error enviando resumen semanal:",
      err.message || err
    );
  }
}

function startResumenSemanal(bot) {
  if (!ADMIN_CANAL_ID) {
    console.log(
      "[scheduler] ADMIN_CANAL_ID no definido. Resumen semanal desactivado."
    );
    return;
  }

  const MS_POR_MINUTO = 60 * 1000;
  let ultimaSemanaEjecutada = null; // identificador simple por fecha fin

  setInterval(async () => {
    try {
      const ahora = new Date();
      const diaSemana = ahora.getDay(); // 0 = domingo
      const hora = horaActualHHMM();

      if (diaSemana !== RESUMEN_SEMANAL_DIA) return;
      if (hora !== RESUMEN_SEMANAL_HORA) return;

      const finId = formatearDDMMYYYY(
        new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate())
      );

      if (ultimaSemanaEjecutada === finId) return;
      ultimaSemanaEjecutada = finId;

      console.log("[scheduler] Generando resumen semanal automático...");
      await enviarResumenSemanal(bot);
    } catch (err) {
      console.error(
        "[scheduler] Error en scheduler de resumen semanal:",
        err.message || err
      );
    }
  }, MS_POR_MINUTO);
}

// ============ Punto de entrada de todos los schedulers ============

function startSchedulers(bot) {
  startRecordatoriosEntrada(bot);
  startAvisoNoEntrada(bot);
  startResumenSemanal(bot);
}

module.exports = {
  startSchedulers
};
