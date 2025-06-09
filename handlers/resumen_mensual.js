const bot = require("../bot");
const sheets = require("../sheets");
const { EMPLEADOS } = require("../config");

function esFechaValidaDelMes(fechaTexto, mes, año) {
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

async function generarResumenMensual() {
  const ahora = new Date();
  const mesActual = ahora.getMonth(); // para revisar el mes que termina
  const añoActual = ahora.getFullYear();
  const mesResumen = mesActual + 1;

  for (const userId in EMPLEADOS) {
    const empleado = EMPLEADOS[userId];
    const canalId = empleado.canal_id;
    const sheetId = empleado.sheet_id;

    const res = await sheets.spreadsheets.values.get({
      spreadsheetId: sheetId,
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
      const [fechaF, , entrada, salida, , adelanto, ausencia] = fila;

      if (!esFechaValidaDelMes(fechaF, mesResumen, añoActual)) continue;
      const fechaKey = fechaF;

      const horasTrabajadas = fila[11];
      const horasExtras = fila[12];
      const vacacionesTexto = fila[13];

      if (horasTrabajadas) {
        const matchHoras = horasTrabajadas.match(/(\d+)h\s+(\d+)min/);
        if (matchHoras) {
          const h = parseInt(matchHoras[1]);
          const m = parseInt(matchHoras[2]);
          horasTrabajadasTotales += h * 60 + m;
        }
      }

      if (horasExtras) {
        const matchExtras = horasExtras.match(/(\d+)h\s+(\d+)min/);
        if (matchExtras) {
          const h = parseInt(matchExtras[1]);
          const m = parseInt(matchExtras[2]);
          horasExtrasTotales += h * 60 + m;
        }
      }

      if (entrada) entradas++, diasTrabajados.add(fechaKey);
      if (salida) salidas++, diasTrabajados.add(fechaKey);
      if (ausencia?.includes("🚫")) ausencias++;
      if (vacacionesTexto?.includes("☀️")) vacaciones++;

      if (adelanto) {
        const match = adelanto.match(/💰 Importe:\s*([\d.,]+)/);
        if (match && match[1]) {
          const cantidad = parseFloat(match[1].replace(",", "."));
          if (!isNaN(cantidad)) {
            adelantos++;
            totalAdelanto += cantidad;
            detalleAdelantos.push(`- ${fechaKey} → ${cantidad.toFixed(2)} €`);
          }
        }
      }
    }

    const htH = Math.floor(horasTrabajadasTotales / 60);
    const htM = horasTrabajadasTotales % 60;
    const heH = Math.floor(horasExtrasTotales / 60);
    const heM = horasExtrasTotales % 60;

    const resumenTexto =
      `📅 *Resumen mensual*\n\n✅ Entradas: ${entradas}\n🔚 Salidas: ${salidas}\n📅 Días trabajados: ${diasTrabajados.size}\n🕐 Horas trabajadas: ${htH}h ${htM}min\n🕐 Horas extra: ${heH}h ${heM}min\n☀️ Vacaciones: ${vacaciones}\n🚫 Ausencias: ${ausencias}\n💰 Adelantos:\n${detalleAdelantos.join("\n") || "-"}\n💶 Total: ${totalAdelanto.toFixed(2)} €`;

    await bot.sendMessage(canalId, resumenTexto, { parse_mode: "Markdown" });

    await sheets.spreadsheets.values.append({
      spreadsheetId: sheetId,
      range: "N1:N1", // Columna resumen
      valueInputOption: "USER_ENTERED",
      requestBody: {
        values: [[resumenTexto]]
      }
    });
  }
}

module.exports = { generarResumenMensual };
