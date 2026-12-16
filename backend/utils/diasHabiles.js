// Utilidad para calcular días hábiles en Colombia (lun-vie, sin festivos)
// Festivos Colombia 2025-2026 (fuente: calendario oficial)
const FESTIVOS_CO = new Set([
  // 2025
  '2025-01-01', '2025-01-06', '2025-03-24', '2025-04-17', '2025-04-18',
  '2025-05-01', '2025-06-02', '2025-06-23', '2025-06-30', '2025-07-20',
  '2025-08-07', '2025-08-18', '2025-10-13', '2025-11-03', '2025-11-17',
  '2025-12-08', '2025-12-25',
  // 2026
  '2026-01-01', '2026-01-12', '2026-03-23', '2026-04-02', '2026-04-03',
  '2026-05-01', '2026-05-18', '2026-06-08', '2026-06-15', '2026-06-29',
  '2026-07-20', '2026-08-07', '2026-08-17', '2026-10-12', '2026-11-02',
  '2026-11-16', '2026-12-08', '2026-12-25'
]);

function ymd(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function esHabil(date) {
  const dow = date.getDay(); // 0=dom, 6=sab
  if (dow === 0 || dow === 6) return false;
  if (FESTIVOS_CO.has(ymd(date))) return false;
  return true;
}

function sumarDiasHabiles(fechaBase, dias) {
  const fecha = new Date(fechaBase);
  let contados = 0;
  while (contados < dias) {
    fecha.setDate(fecha.getDate() + 1);
    if (esHabil(fecha)) contados++;
  }
  return fecha;
}

function diasHabilesTranscurridos(desde, hasta = new Date()) {
  const inicio = new Date(desde);
  const fin = new Date(hasta);
  if (fin <= inicio) return 0;
  let contados = 0;
  const cursor = new Date(inicio);
  while (cursor < fin) {
    cursor.setDate(cursor.getDate() + 1);
    if (esHabil(cursor)) contados++;
  }
  return contados;
}

module.exports = { sumarDiasHabiles, diasHabilesTranscurridos, esHabil };