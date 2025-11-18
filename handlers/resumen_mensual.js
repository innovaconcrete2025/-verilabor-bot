const bot = require("../bot");
const { EMPLEADOS } = require("../config");
const { cargarRegistros } = require("../utils");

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
 * Devuelve {mes, año, etiqueta} del MES ANTERIOR al momento actual
 */
function obtenerMesAnteriorInfo() {
  const ahora = new Date();
  let mes = ahora.getMonth(); // 0-11 → mes actual
  let año = ahora.getFullYear();

  // Mes anterior
  mes = mes - 1;
  if (mes < 0) {
    mes = 11;
    año = año - 1;
  }

  // Para la etiqueta legible
  const fechaEtiqueta = new Date(año, mes, 1);
  const etiqueta = new Intl.DateTimeFormat("es-ES", {
    month: "long",
    year: "numeric"
  }).format(fechaEtiqueta); // ej: "octubre de 2025"

  return { mes: mes + 1, año, etiqueta }; // mes 1-12
}

/**
 * Genera y envía el resumen mensual (JSON, sin Sheets)
 */
async function generarResumenMensual() {
  const { mes, año, etiqueta } = obtenerMesAnteriorInfo();
  const ahora = new Date();
  const fechaEjecucion = new Intl.DateTimeFormat("es-ES", {
    timeZone: "Europe/Madrid"
  }).format(ahora);
  const horaEjecucion = ahora.toLocaleTimeString("es-ES", {
    timeZone: "Europe/Madrid",
    hour12: false
  });

  const todosRegistros = cargarRegistros();

  for (const userIdStr in EMPLEADOS) {
    const userId = Number(userIdStr);
    const { nombre, canal_id } = EMPLEADOS[userIdStr];

    const registrosUsuario = todosRegistros.filter((r) => r.userId == userId);

    // Filtrar SOLO registros del mes anterior (basado en campo fecha "DD/MM/AAAA")
    const registrosMes = registrosUsuario.filter((r) => {
      const fecha = parseFechaDDMMYYYY(r.fecha);
      if (!fecha) return false;
      return fecha.getMonth() + 1 === mes && fecha.getFullYear() === año;
    });

    if (!registrosMes.length) {
      // Si no hay registros, enviamos aviso suave y seguimos con el siguiente empleado
      await bot.sendMessage(
        canal_id,
        `📊 *Resumen mensual (${etiqueta})*\n\n👷 Empleado: *${nombre}*\n\nNo hay registros en este mes.`,
        { parse_mode: "Markdown" }
      );
      continue;
    }

    // Acumuladores
    let entradas = 0;
    let salidas = 0;
    let ausencias = 0;
    let vacaciones = 0;
    let minutosNetosTotales = 0;   // minutos netos (con descanso ya descontado)
    let minutosAproxTotales = 0;   // backup aproximado Entrada–Salida, por si no hay minutosNetos (meses antiguos)
    let minutosExtrasTotales = 0;  // reservado para cuando se definan extras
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

      // Cálculo aproximado Entrada–Salida (por si no hay minutosNetos en meses antiguos)
      const entrada = regsDia.find((r) => r.tipo === "Entrada");
      const salida = regsDia.find((r) => r.tipo === "Salida");

      if (entrada && salida) {
        const minEntrada = parseHoraToMinutos(entrada.hora);
        const minSalida = parseHoraToMinutos(salida.hora);
        if (minEntrada != null && minSalida != null && minSalida >= minEntrada) {
          minutosAproxTotales += minSalida - minEntrada;
        }
      }

      // Horas extra: de momento se basan solo en minutosExtrasTotales (si se usan en el futuro)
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

    // Enviar al canal del empleado
    await bot.sendMessage(canal_id, resumenTexto, { parse_mode: "Markdown" });
  }
}

module.exports = { generarResumenMensual };
