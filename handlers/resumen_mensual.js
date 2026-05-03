const bot = require("../bot");
const { EMPLEADOS } = require("../config");
const { ahoraEnMadrid } = require("../utils");
const { getAllRegistros } = require("../storage");

/**
 * Convierte "DD/MM/AAAA" → Date (sin hora)
 */
function parseFechaDDMMYYYY(fechaTexto) {
  if (!fechaTexto) return null;
  const partes = fechaTexto.split("/");
  if (partes.length !== 3) return null;
  const [diaStr, mesStr, anioStr] = partes;
  const dia = Number(diaStr);
  const mes = Number(mesStr);
  const anio = Number(anioStr);
  if (!dia || !mes || !anio) return null;

  const fecha = new Date(anio, mes - 1, dia);
  if (
    fecha.getFullYear() !== anio ||
    fecha.getMonth() !== mes - 1 ||
    fecha.getDate() !== dia
  ) {
    return null;
  }

  return fecha;
}

/**
 * Pasa "HH:MM" → minutos totales
 * (solo como backup para datos antiguos sin minutosNetos)
 */
function parseHoraToMinutos(horaStr) {
  if (!horaStr) return null;
  const partes = horaStr.split(":").map(Number);
  if (partes.length < 2) return null;
  const [h, m] = partes;
  if (isNaN(h) || isNaN(m)) return null;
  return h * 60 + m;
}

/**
 * Pasa minutos totales → "Xh Ymin"
 */
function convertirMinutosAHoras(mins) {
  if (!mins || isNaN(mins) || mins <= 0) return "0h 0min";
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${m}min`;
}

/**
 * Genera y envía el resumen del MES EN CURSO
 * desde el día 1 hasta HOY (inclusive)
 */
async function generarResumenMensual() {
  const ahora = ahoraEnMadrid();
  const año = ahora.getFullYear();
  const mes = ahora.getMonth() + 1; // 1-12
  const diaHoy = ahora.getDate();

  const fechaHoy = new Date(año, mes - 1, diaHoy);

  // Etiqueta del mes, ej: "noviembre de 2025 (hasta el día 18)"
  const etiquetaBase = new Intl.DateTimeFormat("es-ES", {
    month: "long",
    year: "numeric"
  }).format(new Date(año, mes - 1, 1));

  const ultimoDiaMes = new Date(año, mes, 0).getDate();

  const etiqueta =
    diaHoy === ultimoDiaMes
      ? etiquetaBase
      : `${etiquetaBase} (hasta el día ${String(diaHoy).padStart(2, "0")})`;

  const fechaEjecucion = new Intl.DateTimeFormat("es-ES", {
    timeZone: "Europe/Madrid"
  }).format(ahora);
  const horaEjecucion = ahora.toLocaleTimeString("es-ES", {
    timeZone: "Europe/Madrid",
    hour12: false
  });

  const todosRegistros = getAllRegistros();

  for (const userIdStr in EMPLEADOS) {
    const userId = Number(userIdStr);
    const { nombre, canal_id } = EMPLEADOS[userIdStr];

    const registrosUsuario = todosRegistros.filter((r) => r.userId == userId);

    // Filtrar SOLO registros del mes actual (1 → hoy)
    const registrosMes = registrosUsuario.filter((r) => {
      const fecha = parseFechaDDMMYYYY(r.fecha);
      if (!fecha) return false;
      return (
        fecha.getFullYear() === año &&
        fecha.getMonth() + 1 === mes &&
        fecha <= fechaHoy
      );
    });

    if (!registrosMes.length) {
      await bot.sendMessage(
        canal_id,
        `📊 *Resumen mensual (${etiqueta})*\n\n👷 Empleado: *${nombre}*\n\nNo hay registros en este periodo.`,
        { parse_mode: "Markdown" }
      );
      continue;
    }

    // Acumuladores
    let entradas = 0;
    let salidas = 0;
    let ausencias = 0;
    let vacaciones = 0;
    let minutosNetosTotales = 0;   // minutos netos (con descanso descontado)
    let minutosAproxTotales = 0;   // backup Entrada–Salida si no hay minutosNetos
    let minutosExtrasTotales = 0;  // reservado para futuras horas extra
    let diasTrabajadosSet = new Set();

    let adelantos = 0;
    let totalAdelantos = 0;
    const detalleAdelantos = [];

    // Agrupar por día para calcular horas trabajadas
    const registrosPorDia = {};

    for (const reg of registrosMes) {
      const fechaTexto = reg.fecha;
      if (!registrosPorDia[fechaTexto]) {
        registrosPorDia[fechaTexto] = [];
      }
      registrosPorDia[fechaTexto].push(reg);
    }

    // Procesar cada día
    for (const fechaTexto of Object.keys(registrosPorDia)) {
      const regsDia = registrosPorDia[fechaTexto];

      const tieneEntrada = regsDia.some((r) => r.tipo === "Entrada");
      const tieneSalida = regsDia.some((r) => r.tipo === "Salida");

      if (tieneEntrada) entradas++;
      if (tieneSalida) salidas++;
      if (tieneEntrada || tieneSalida) diasTrabajadosSet.add(fechaTexto);

      // Ausencias
      if (regsDia.some((r) => r.tipo === "Ausencia")) {
        ausencias++;
      }

      // Vacaciones
      if (regsDia.some((r) => r.tipo === "Vacaciones")) {
        vacaciones++;
      }

      // Adelantos en este día
      for (const r of regsDia) {
        if (r.tipo === "Adelanto") {
          const cantidad = Number(r.cantidad) || 0;
          if (!isNaN(cantidad) && cantidad > 0) {
            adelantos++;
            totalAdelantos += cantidad;
            detalleAdelantos.push(`- ${fechaTexto} → ${cantidad.toFixed(2)} €`);
          }
        }
      }

      // Horas trabajadas NETAS a partir de Salida (minutosNetos y minutosExtras)
      regsDia.forEach((r) => {
        if (r.tipo === "Salida") {
          minutosNetosTotales += Number(r.minutosNetos || 0);
          minutosExtrasTotales += Number(r.minutosExtras || 0);
        }
      });

      // Cálculo aproximado Entrada–Salida (por si no hay minutosNetos)
      const entrada = regsDia.find((r) => r.tipo === "Entrada");
      const salida = regsDia.find((r) => r.tipo === "Salida");

      if (entrada && salida) {
        const minEntrada = parseHoraToMinutos(entrada.hora);
        const minSalida = parseHoraToMinutos(salida.hora);
        if (minEntrada != null && minSalida != null && minSalida >= minEntrada) {
          minutosAproxTotales += minSalida - minEntrada;
        }
      }
    }

    const diasTrabajados = diasTrabajadosSet.size;

    // Decidimos qué minutos usar: NETOS si existen, si no, aproximados
    const usaNetos = minutosNetosTotales > 0;
    const minutosBase = usaNetos ? minutosNetosTotales : minutosAproxTotales;

    const textoHorasNormales = convertirMinutosAHoras(minutosBase);
    const textoHorasExtras = convertirMinutosAHoras(minutosExtrasTotales);

    const etiquetaHoras =
      usaNetos
        ? "🕐 Horas trabajadas (neto, descanso descontado):"
        : "🕐 Horas trabajadas (aprox.):";

    const resumenTexto =
`📊 *Resumen mensual (${etiqueta})*

👷 Empleado: *${nombre}*

✅ Entradas: ${entradas}
🔚 Salidas: ${salidas}
📅 Días trabajados: ${diasTrabajados}
${etiquetaHoras} ${textoHorasNormales}
🕐 Horas extra: ${textoHorasExtras}
☀️ Vacaciones: ${vacaciones}
🚫 Ausencias: ${ausencias}

💰 Adelantos: ${adelantos} registro(s)
${detalleAdelantos.length ? detalleAdelantos.join("\n") : "-"}
💶 Total adelantos: ${totalAdelantos.toFixed(2)} €

🕒 Generado el ${fechaEjecucion} a las ${horaEjecucion}.`;

    await bot.sendMessage(canal_id, resumenTexto, { parse_mode: "Markdown" });
  }
}

module.exports = { generarResumenMensual };
