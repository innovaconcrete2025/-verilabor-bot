const bot = require("../bot");
const sheets = require("../sheets");
const { EMPLEADOS } = require("../config");
const { refrescarTeclado } = require("../utils");

function esFechaValidaDelMes(fechaTexto, mesActual, añoActual) {
  const partes = fechaTexto.split("/");
  if (partes.length !== 3) return false;

  const [dia, mes, año] = partes.map(Number);
  if (!dia || !mes || !año) return false;

  const fecha = new Date(año, mes - 1, dia);
  return (
    fecha instanceof Date &&
    !isNaN(fecha) &&
    fecha.getMonth() + 1 === mesActual &&
    fecha.getFullYear() === añoActual
  );
}

async function handleResumen(msg) {
  const userId = msg.from.id;
  const empleado = EMPLEADOS[userId];
  if (!empleado) return;

  const canalId = empleado.canal_id;
  const sheetId = empleado.sheet_id;
  const ahora = new Date();

  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: sheetId,
    range: "A:H"
  });

  const filas = res.data.values || [];
  const mesActual = ahora.getMonth() + 1;
  const añoActual = ahora.getFullYear();

  let entradas = 0;
  let salidas = 0;
  let adelantos = 0;
  let totalAdelanto = 0;
  let detalleAdelantos = [];
  let ausencias = 0;
  let diasTrabajados = new Set();

  for (let i = 2; i < filas.length; i++) {
    const [fechaF, , entrada, salida, , adelanto, ausencia] = filas[i];
    try {
      if (!esFechaValidaDelMes(fechaF, mesActual, añoActual)) continue;
      const fechaKey = fechaF;

      if (entrada) entradas++, diasTrabajados.add(fechaKey);
      if (salida) salidas++, diasTrabajados.add(fechaKey);
      if (ausencia?.includes("🚫")) ausencias++;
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
    } catch (e) {
      continue;
    }
  }

  const resumenTexto = `📊 *Resumen actual*\n\n✅ Entradas: ${entradas}\n🔚 Salidas: ${salidas}\n📅 Días trabajados: ${diasTrabajados.size}\n🚫 Ausencias: ${ausencias}\n💰 Adelantos:\n${detalleAdelantos.join("\n") || "-"}\n💶 Total: ${totalAdelanto.toFixed(2)} €`;

  await bot.sendMessage(canalId, resumenTexto, { parse_mode: "Markdown" });

  const fecha = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid" }).format(ahora);
  const hora = ahora.toLocaleTimeString("es-ES", { timeZone: "Europe/Madrid", hour12: false });

  await sheets.spreadsheets.values.append({
    spreadsheetId: sheetId,
    range: "A1:H1",
    valueInputOption: "USER_ENTERED",
    requestBody: {
      values: [[fecha, hora, "", "", "", "", "", resumenTexto]]
    }
  });

  await refrescarTeclado(msg.chat.id);
}

module.exports = { handleResumen };
