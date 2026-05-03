// storage.js
// Pequeño almacén en memoria + persistencia en disco (JSON)

const fs = require("fs");
const path = require("path");

// Ruta al archivo de datos
const DATA_DIR = path.join(__dirname, "data");
const DATA_FILE = path.join(DATA_DIR, "registros.json");

// Nos aseguramos de que el directorio exista
try {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
} catch (err) {
  console.error("Error creando directorio de datos:", err);
}

// Cargamos los registros desde disco (si existe el archivo)
let registros = [];

try {
  if (fs.existsSync(DATA_FILE)) {
    const contenido = fs.readFileSync(DATA_FILE, "utf8");
    if (contenido.trim().length > 0) {
      registros = JSON.parse(contenido);
    }
  }
} catch (err) {
  console.error("Error leyendo registros desde disco:", err);
  registros = [];
}

// Guarda el array completo en disco (asincrónico para no bloquear)
function guardarEnDisco() {
  fs.writeFile(DATA_FILE, JSON.stringify(registros, null, 2), (err) => {
    if (err) {
      console.error("Error guardando registros en disco:", err);
    }
  });
}

/**
 * Añade un registro de actividad
 * userId: ID de Telegram del empleado
 * tipo: "Entrada" | "Salida" | "Adelanto" | "Ausencia" | "Vacaciones" | ...
 * fecha: "DD/MM/AAAA"
 * hora: "HH:mm" o "HH:mm:ss"
 * minutosNetos: minutos trabajados netos (para salida)
 * minutosExtras: minutos extra (para salida)
 * cantidad: para adelantos (€)
 * diasVacaciones: para vacaciones
 * fotoId: file_id de la foto (para entradas con foto)
 */
function addRegistro(reg) {
  registros.push({
    ...reg,
    ts: Date.now()
  });
  guardarEnDisco();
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

/**
 * Devuelve los registros de un usuario en una fecha concreta (DD/MM/AAAA)
 */
function getRegistrosDia(userId, fecha) {
  return registros.filter((r) => r.userId === userId && r.fecha === fecha);
}

/**
 * Comprueba si el usuario ya tiene una ENTRADA registrada en esa fecha (DD/MM/AAAA)
 */
function tieneEntradaEnFecha(userId, fecha) {
  return registros.some(
    (r) => r.userId === userId && r.tipo === "Entrada" && r.fecha === fecha
  );
}

/**
 * Comprueba si el usuario ya tiene una SALIDA registrada en esa fecha (DD/MM/AAAA)
 */
function tieneSalidaEnFecha(userId, fecha) {
  return registros.some(
    (r) => r.userId === userId && r.tipo === "Salida" && r.fecha === fecha
  );
}

/**
 * Devuelve el número total de registros almacenados
 */
function getTotalRegistros() {
  return registros.length;
}

/**
 * Devuelve una copia del array de registros en memoria.
 * Copia para evitar mutaciones externas accidentales.
 */
function getAllRegistros() {
  return registros.slice();
}

module.exports = {
  addRegistro,
  getRegistrosMes,
  getRegistrosDia,
  tieneEntradaEnFecha,
  tieneSalidaEnFecha,
  getTotalRegistros,
  getAllRegistros
};
