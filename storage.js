// storage.js
// Pequeño almacén en memoria para los registros

const registros = [];

/**
 * Añade un registro de actividad
 * userId: ID de Telegram del empleado
 * tipo: "Entrada" | "Salida" | "Adelanto" | "Ausencia" | "Vacaciones" | ...
 * fecha: "DD/MM/AAAA"
 * hora: "HH:mm" o "-"
 * minutosNetos: minutos trabajados netos (para salida)
 * minutosExtras: minutos extra (para salida)
 * cantidad: para adelantos (€)
 * diasVacaciones: para vacaciones
 */
function addRegistro(reg) {
  registros.push({
    ...reg,
    ts: Date.now()
  });
}

/**
 * Devuelve los registros de un usuario en un mes/año
 */
function getRegistrosMes(userId, año, mes) {
  return registros.filter((r) => {
    if (r.userId !== userId) return false;
    const [d, m, a] = r.fecha.split("/").map(Number);
    return m === mes && a === año;
  });
}

module.exports = {
  addRegistro,
  getRegistrosMes
};
