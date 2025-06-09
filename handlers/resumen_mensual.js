const bot = require("../bot");
const sheets = require("../sheets");
const { EMPLEADOS } = require("../config");

function esFechaDelMes(fechaTexto, mes, año) {
  const partes = fechaTexto.split("/");
  if (partes.length !== 3) return false;
  const [dia, mesF, añoF] = partes.map(Number);
  if (!dia || !mesF || !añoF) return false;

  const fecha = new Date(añoF, mesF - 1, dia);
  return (
    fecha instanceof Date &&
    !isNaN(fecha) &&
    fecha.getMonth() + 1 === mes &&
    fecha.getFullYear() === año
  );
}

function convertirMinutosAHoras(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${m}min`;
}

async function generarResumenMensual() {
  const ahora = new Date();
  const mesActual = ahora.getMonth() + 1;
  const añoActual = ahora.getFullYear();
  const fecha = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid" }).format(ahora);
  const hora = ahora.toLocaleTimeString("es-ES", { timeZone: "Europe/Madrid", hour12: false });

  for (const userId in EMPLEADOS) {
    const { nombre, sheet_id, canal_id } = EMPLEADOS[userId];

    const res = await sheets.spreadsheets.values.get({
      spreadsheetId: sheet_id,
      range: "A:N"
    });

    const filas = res.data.values || [];

    let entradas = 0;
    let salidas = 0;
    let adelantos = 0;
    let totalAdelanto = 0;
    let detalleAdelantos = [];
    let ausencias = 0;
    let vacaciones = 0;
    let diasTrabajados = new Set();
    let horasTrabajadasTotales = 0;
    let horasExtrasTotales = 0;

    for (let i = 2; i < filas.length; i++) {
      const fila = filas[i];
      const [fechaF, , entrada, salida, , ubicacion, adelanto, ausencia] = fila;

      if (!esFechaDelMes(fechaF, mesActual, añoActual)) continue;
      const fechaKey = fechaF;

      if (entrada) entradas++, diasTrabajados.add(fechaKey);
      if (salida) salidas++, diasTrabajados.add(fechaKey);
      if (ausencia?.includes("🚫")) ausencias++;

      const adelantoTexto = fila[6];
      if (adelantoTexto) {
        const match = adelantoTexto.match(/💰 Importe:\s*([\d.,]+)/);
        if (match && match[1]) {
          const cantidad = parseFloat(match[1].replace(",", "."));
          if (!isNaN(cantidad)) {
            adelantos++;
            totalAdelanto += cantidad;
            detalleAdelantos.push(`- ${fechaKey} → ${cantidad.toFixed(2)} €`);
          }
        }
      }

      const horasTrabajadas = fila[8]; // columna I
      const horasExtras = fila[11];    // columna L
      const vacacionesTexto = fila[12]; // columna M

      if (vacacionesTexto?.includes("☀️")) vacaciones++;

      if (horasTrabajadas) {
        const match = horasTrabajadas.match(/(\d+)h\s+(\d+)min/);
        if (match) {
          const h = parseInt(match[1]);
          const m = parseInt(match[2]);
          horasTrabajadasTotales += h * 60 + m;
        }
      }

      if (horasExtras) {
        const match = horasExtras.match(/(\d+)h\s+(\d+)min/);
        if (match) {
          const h = parseInt(match[1]);
          const m = parseInt(match[2]);
          horasExtrasTotales += h * 60 + m;
        }
      }
    }

    const resumenTexto =
      `📊 *Resumen mensual*\n\n👷 Empleado: ${nombre}\n\n✅ Entradas: ${entradas}\n🔚 Salidas: ${salidas}\n📅 Días trabajados: ${diasTrabajados.size}\n🕐 Horas trabajadas: ${convertirMinutosAHoras(horasTrabajadasTotales)}\n🕐 Horas extra: ${convertirMinutosAHoras(horasExtrasTotales)}\n☀️ Vacaciones: ${vacaciones}\n🚫 Ausencias: ${ausencias}\n💰 Adelantos:\n${detalleAdelantos.join("\n") || "-"}\n💶 Total: ${totalAdelanto.toFixed(2)} €`;

    // Enviar al canal
    await bot.sendMessage(canal_id, resumenTexto, { parse_mode: "Markdown" });

    // Guardar en Sheets (columna resumen, que es N)
    await sheets.spreadsheets.values.append({
      spreadsheetId: sheet_id,
      range: "A1:N1",
      valueInputOption: "USER_ENTERED",
      requestBody: {
        values: [[fecha, hora, "", "", "", "", "", "", "", "", "", "", "", resumenTexto]]
      }
    });
  }
}

module.exports = { generarResumenMensual };
