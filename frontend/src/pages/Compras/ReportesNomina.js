import React, { useState, useEffect } from 'react';
import '../../style/nomina.css';

const fetchConAuth = (url, opciones = {}) => {
  const token = localStorage.getItem('token');
  const headers = { 'Content-Type': 'application/json', ...opciones.headers };
  if (token) headers['Authorization'] = 'Bearer ' + token;
  return fetch(url, { ...opciones, headers });
};

const fmt = (v) => (v || 0).toLocaleString('es-CO');
const fmtFecha = (fechaStr) => {
  if (!fechaStr) return '';
  const d = new Date(fechaStr);
  return isNaN(d.getTime()) ? fechaStr : d.toLocaleDateString('es-CO');
};

// ✅ NUEVO: Formato YYYY-MM-DD para inputs date
const fmtInputDate = (date) => {
  if (!date) return '';
  const d = new Date(date);
  if (isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

// ✅ NUEVO: Helper - verifica si una fecha cae dentro del rango
const estaEnRango = (fechaStr, fechaInicio, fechaFin) => {
  if (!fechaStr) return false;
  const fecha = new Date(fechaStr);
  if (isNaN(fecha.getTime())) return false;
  // Normalizar a medianoche para comparar solo fechas
  const f = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
  const ini = new Date(fechaInicio);
  const fin = new Date(fechaFin);
  const iniNorm = new Date(ini.getFullYear(), ini.getMonth(), ini.getDate());
  const finNorm = new Date(fin.getFullYear(), fin.getMonth(), fin.getDate());
  return f >= iniNorm && f <= finNorm;
};

// ✅ NUEVO: Helper - verifica si un año cae dentro del rango
const anioEnRango = (anio, fechaInicio, fechaFin) => {
  const ini = new Date(fechaInicio);
  const fin = new Date(fechaFin);
  // El año está en el rango si algún día del año [ene-1, dic-31] toca el rango
  const inicioAnio = new Date(anio, 0, 1);
  const finAnio = new Date(anio, 11, 31);
  return inicioAnio <= fin && finAnio >= ini;
};

// ============================================================
// COMPONENTE: Resumen de Cuentas de Cobro Cobradas
// ============================================================
function ResumenFacturasPagadas({ facturasPagadas, labelPeriodo }) {
  const totalFacturas = facturasPagadas.length;
  const totalSubtotal = facturasPagadas.reduce((sum, f) => sum + (f.subtotal || 0), 0);
  const totalIVA = facturasPagadas.reduce((sum, f) => sum + (f.iva || 0), 0);
  const totalCobrado = facturasPagadas.reduce((sum, f) => sum + (f.totalConIva || f.netoACobrar || 0), 0);
  const totalRetencion = facturasPagadas.reduce((sum, f) => sum + (f.retencion || 0), 0);

  if (totalFacturas === 0) {
    return (
      <div className="dba-card" style={{ padding: '16px', textAlign: 'center', background: '#f5f5f5' }}>
        <p style={{ color: '#888' }}>📄 No hay cuentas de cobro cobradas en el período {labelPeriodo}</p>
      </div>
    );
  }

  return (
    <div className="resumen-pagado" style={{
      background: '#e8f5e9',
      padding: '16px',
      borderRadius: '8px',
      marginBottom: '20px',
      border: '2px solid #2e7d32'
    }}>
      <h3 style={{ color: '#2e7d32', marginBottom: '12px' }}>✅ Cuentas de Cobro Cobradas — {labelPeriodo}</h3>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '12px' }}>
        <div>
          <div style={{ fontSize: '11px', color: '#546e7a' }}>Total Cuentas</div>
          <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#2e7d32' }}>{totalFacturas}</div>
        </div>
        <div>
          <div style={{ fontSize: '11px', color: '#546e7a' }}>Subtotal</div>
          <div style={{ fontSize: '18px', fontWeight: 'bold' }}>${fmt(totalSubtotal)}</div>
        </div>
        <div>
          <div style={{ fontSize: '11px', color: '#546e7a' }}>IVA</div>
          <div style={{ fontSize: '18px', fontWeight: 'bold' }}>${fmt(totalIVA)}</div>
        </div>
        <div>
          <div style={{ fontSize: '11px', color: '#546e7a' }}>Retención (informativa)</div>
          <div style={{ fontSize: '18px', fontWeight: 'bold', color: '#c0392b' }}>${fmt(totalRetencion)}</div>
        </div>
        <div>
          <div style={{ fontSize: '11px', color: '#546e7a' }}>Total Cobrado</div>
          <div style={{ fontSize: '22px', fontWeight: 'bold', color: '#1a8a3f' }}>${fmt(totalCobrado)}</div>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// COMPONENTE: Desglose de Egresos
// ============================================================
function DetalleEgresos({ nominasCosto, comprasCosto, cesantiasCosto, liquidacionesCosto }) {
  const total = nominasCosto + comprasCosto + cesantiasCosto + liquidacionesCosto;
  if (total === 0) return null;

  const items = [
    { label: '💼 Nóminas', valor: nominasCosto, color: '#127782' },
    { label: '🛒 Compras / Proveedores', valor: comprasCosto, color: '#d17325' },
    { label: '🏦 Cesantías', valor: cesantiasCosto, color: '#8e44ad' },
    { label: '⚖️ Liquidaciones', valor: liquidacionesCosto, color: '#c0392b' },
  ].filter(i => i.valor > 0);

  return (
    <div className="dba-card" style={{ padding: '16px 20px', marginBottom: '16px' }}>
      <h4 style={{ marginBottom: '8px', marginTop: 0, fontSize: '14px', color: '#546e7a' }}>
        📉 Desglose de Egresos
      </h4>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {items.map((item, idx) => (
          <div key={idx}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
              <span style={{ color: item.color, fontWeight: '500',flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'  }}>{item.label}</span>
              <span style={{ fontWeight: 'bold', color: item.color, whiteSpace: 'nowrap', flexShrink: 0  }}>${fmt(item.valor)}</span>
            </div>
            <div style={{ background: '#e0e0e0', borderRadius: '4px', height: '8px', overflow: 'hidden' }}>
              <div style={{
                background: item.color,
                height: '100%',
                width: `${(item.valor / total) * 100}%`,
                transition: 'width 0.5s'
              }}></div>
            </div>
          </div>
        ))}
        <div style={{
          marginTop: '6px', paddingTop: '8px', borderTop: '2px solid #e0e0e0',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px',
          fontSize: '14px', fontWeight: 'bold'
        }}>
          <span>TOTAL EGRESOS</span>
          <span style={{ color: '#c0392b' }}>${fmt(total)}</span>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// COMPONENTE: Balance Financiero
// ============================================================
function BalanceFinanciero({ ingresos, egresos }) {
  const resultado = ingresos - egresos;
  const esPositivo = resultado >= 0;
  const margen = ingresos > 0 ? (resultado / ingresos) * 100 : 0;

  return (
    <div className="dba-card" style={{
      padding: '16px 20px',
      border: `2px solid ${esPositivo ? '#2e7d32' : '#c0392b'}`,
      background: esPositivo ? '#f1f8e9' : '#fce4ec',
      marginBottom: '16px',
      borderRadius: '8px'
    }}>
      <h3 style={{ marginBottom: '8px', marginTop:0,  color: '#2c3e50', fontSize:'15px' }}>📊 Balance Financiero (Flujo de Caja)</h3>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px' }}>
        <div>
          <div style={{ fontSize: '11px', color: '#546e7a' }}>Ingresos (Cuentas de cobro cobradas)</div>
          <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#2e7d32' }}>${fmt(ingresos)}</div>
        </div>
        <div>
          <div style={{ fontSize: '11px', color: '#546e7a' }}>Egresos (Nóminas + Compras + Otros)</div>
          <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#c0392b' }}>${fmt(egresos)}</div>
        </div>
        <div>
          <div style={{ fontSize: '11px', color: '#546e7a' }}>Resultado</div>
          <div style={{
            fontSize: '22px', fontWeight: 'bold',
            color: esPositivo ? '#2e7d32' : '#c0392b'
          }}>
            {esPositivo ? '+' : ''}${fmt(resultado)}
          </div>
        </div>
        <div>
          <div style={{ fontSize: '11px', color: '#546e7a' }}>Margen</div>
          <div style={{
            fontSize: '20px', fontWeight: 'bold',
            color: esPositivo ? '#2e7d32' : '#c0392b'
          }}>
            {margen.toFixed(1)}%
          </div>
        </div>
      </div>
      {resultado < 0 && (
        <div style={{ marginTop: '8px', padding: '8px', background: '#ffcdd2', borderRadius: '4px', color: '#c62828', fontSize: '13px' }}>
          ⚠️ El resultado es negativo. Se recomienda revisar los gastos o aumentar los ingresos.
        </div>
      )}
    </div>
  );
}

// ============================================================
// ✅ NUEVO: Componente selector de rango de fechas
// ============================================================
function SelectorRangoFechas({ fechaInicio, fechaFin, setFechaInicio, setFechaFin, onAplicar }) {
  // Normalizar a strings YYYY-MM-DD
  const ini = fmtInputDate(fechaInicio);
  const fin = fmtInputDate(fechaFin);

  // Presets
  const aplicarPreset = (preset) => {
    const hoy = new Date();
    const y = hoy.getFullYear();
    const m = hoy.getMonth();

    let nuevaIni, nuevaFin;
    switch (preset) {
      case 'mesActual':
        nuevaIni = new Date(y, m, 1);
        nuevaFin = new Date(y, m + 1, 0);
        break;
      case 'mesAnterior':
        nuevaIni = new Date(y, m - 1, 1);
        nuevaFin = new Date(y, m, 0);
        break;
      case 'trimestre':
        const trimIni = Math.floor(m / 3) * 3;
        nuevaIni = new Date(y, trimIni, 1);
        nuevaFin = new Date(y, trimIni + 3, 0);
        break;
      case 'anioActual':
        nuevaIni = new Date(y, 0, 1);
        nuevaFin = new Date(y, 11, 31);
        break;
      case 'anioAnterior':
        nuevaIni = new Date(y - 1, 0, 1);
        nuevaFin = new Date(y - 1, 11, 31);
        break;
      case 'ultimos30':
        nuevaIni = new Date(y, m, hoy.getDate() - 30);
        nuevaFin = hoy;
        break;
      default:
        return;
    }
    setFechaInicio(nuevaIni);
    setFechaFin(nuevaFin);
    setTimeout(() => onAplicar(), 50);
  };

  return (
    <div className="dba-card" style={{ padding: '16px', marginBottom: '20px' }}>
      <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div className="dba-form-group" style={{ flex: '1 1 160px' }}>
          <label className="dba-label">📅 Desde</label>
          <input
            type="date"
            className="dba-select"
            value={ini}
            onChange={(e) => setFechaInicio(e.target.value ? new Date(e.target.value + 'T00:00:00') : null)}
          />
        </div>
        <div className="dba-form-group" style={{ flex: '1 1 160px' }}>
          <label className="dba-label">📅 Hasta</label>
          <input
            type="date"
            className="dba-select"
            value={fin}
            onChange={(e) => setFechaFin(e.target.value ? new Date(e.target.value + 'T23:59:59') : null)}
          />
        </div>
        <button
          className="dba-btn dba-btn-primary"
          onClick={onAplicar}
        >
          🔍 Aplicar
        </button>
      </div>

      {/* Presets rápidos */}
      <div style={{ marginTop: '12px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        <span style={{ fontSize: '12px', color: '#546e7a', alignSelf: 'center' }}>Rápido:</span>
        <button type="button" className="dba-btn dba-btn-secondary" style={{ fontSize: '12px', padding: '4px 10px' }}
          onClick={() => aplicarPreset('mesActual')}>
          Este mes
        </button>
        <button type="button" className="dba-btn dba-btn-secondary" style={{ fontSize: '12px', padding: '4px 10px' }}
          onClick={() => aplicarPreset('mesAnterior')}>
          Mes anterior
        </button>
        <button type="button" className="dba-btn dba-btn-secondary" style={{ fontSize: '12px', padding: '4px 10px' }}
          onClick={() => aplicarPreset('trimestre')}>
          Este trimestre
        </button>
        <button type="button" className="dba-btn dba-btn-secondary" style={{ fontSize: '12px', padding: '4px 10px' }}
          onClick={() => aplicarPreset('anioActual')}>
          Este año
        </button>
        <button type="button" className="dba-btn dba-btn-secondary" style={{ fontSize: '12px', padding: '4px 10px' }}
          onClick={() => aplicarPreset('anioAnterior')}>
          Año anterior
        </button>
        <button type="button" className="dba-btn dba-btn-secondary" style={{ fontSize: '12px', padding: '4px 10px' }}
          onClick={() => aplicarPreset('ultimos30')}>
          Últimos 30 días
        </button>
      </div>
    </div>
  );
}

// ============================================================
// COMPONENTE PRINCIPAL
// ============================================================
function ReportesNomina() {
  const userRol = localStorage.getItem('rol') || 'ADMIN';
  const isContador = userRol === 'contabilidad' || userRol === 'admin';

  // ✅ CAMBIO: Reemplazado (anio, mes) por (fechaInicio, fechaFin)
  const hoy = new Date();
  const [fechaInicio, setFechaInicio] = useState(new Date(hoy.getFullYear(), hoy.getMonth(), 1));
  const [fechaFin, setFechaFin] = useState(new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0));

  // Estas son las fechas "aplicadas" (solo cambian al presionar Aplicar)
  const [rangoAplicado, setRangoAplicado] = useState({
    inicio: new Date(hoy.getFullYear(), hoy.getMonth(), 1),
    fin: new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0)
  });

  const [cargando, setCargando] = useState(false);
  const [mensaje, setMensaje] = useState('');

  // Datos
  const [nominas, setNominas] = useState([]);
  const [cesantias, setCesantias] = useState([]);
  const [liquidaciones, setLiquidaciones] = useState([]);
  const [resumenAnual, setResumenAnual] = useState(null);
  const [facturasPagadas, setFacturasPagadas] = useState([]);
  const [resumenFacturas, setResumenFacturas] = useState(null);
  const [compras, setCompras] = useState([]);

  const [nominasPendientes, setNominasPendientes] = useState([]);
  const [showGraficos, setShowGraficos] = useState(false);
  const [tabActiva, setTabActiva] = useState('dashboard');

  // ✅ CAMBIO: useEffect depende de rangoAplicado, no de (anio, mes)
  useEffect(() => {
    cargarTodosLosDatos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rangoAplicado]);

  // ✅ NUEVO: Label legible del período
  const labelPeriodo = `${fechaInicio ? fmtFecha(rangoAplicado.inicio) : ''} → ${fmtFecha(rangoAplicado.fin)}`;

  // ✅ CAMBIO: aplicar rango actualiza el estado que dispara la carga
  const aplicarRango = () => {
    if (!fechaInicio || !fechaFin) {
      setMensaje('❌ Debes seleccionar ambas fechas');
      return;
    }
    if (fechaInicio > fechaFin) {
      setMensaje('❌ La fecha inicio no puede ser mayor que la fecha fin');
      return;
    }
    setRangoAplicado({ inicio: fechaInicio, fin: fechaFin });
  };

  // ============================================================
  // CARGA DE DATOS
  // ============================================================
  const cargarTodosLosDatos = async () => {
    setCargando(true);
    setMensaje('');

    const { inicio, fin } = rangoAplicado;
    const aniosEnRango = new Set();
    // Recolectar todos los años que toca el rango
    for (let y = inicio.getFullYear(); y <= fin.getFullYear(); y++) {
      aniosEnRango.add(y);
    }

    try {
      // ============================================
      // 1. NÓMINAS (por fechaFin dentro del rango)
      // ============================================
      const resNom = await fetchConAuth(
        `${process.env.REACT_APP_API_URL || 'http://localhost:5000'}/api/nomina`
      );
      const dataNom = await resNom.json();
      if (dataNom.success) {
        const nominasFiltradas = (dataNom.data || []).filter(n => {
          const fecha = n.fechaFin || n.fechaInicio;
          return estaEnRango(fecha, inicio, fin);
        });
        setNominas(nominasFiltradas);
        const pendientes = nominasFiltradas.filter(
          n => n.estado === 'calculada' || n.estado === 'pendiente_contador'
        );
        setNominasPendientes(pendientes);
      }

      // ============================================
      // 2. CESANTÍAS (anuales — si el año toca el rango)
      // ============================================
      try {
        const cesantiasGuardadas = localStorage.getItem('cesantias_historial');
        if (cesantiasGuardadas) {
          const data = JSON.parse(cesantiasGuardadas);
          const cesantiasFiltradas = data.filter(c =>
            anioEnRango(c.anio, inicio, fin)
          ) || [];
          setCesantias(cesantiasFiltradas);
        }
      } catch (e) {
        console.error('Error cargando cesantías locales:', e);
      }

      // ============================================
      // 3. LIQUIDACIONES (por fechaLiquidacion)
      // ============================================
      try {
        const resLiq = await fetchConAuth(
          `${process.env.REACT_APP_API_URL || 'http://localhost:5000'}/api/nomina/liquidaciones`
        );
        const dataLiq = await resLiq.json();
        if (dataLiq.success) {
          const liquidacionesFiltradas = (dataLiq.data || []).filter(l =>
            estaEnRango(l.fechaLiquidacion, inicio, fin)
          );
          setLiquidaciones(liquidacionesFiltradas);
        }
      } catch (e) {
        console.error('Error cargando liquidaciones:', e);
      }

      // ============================================
      // 4. CUENTAS DE COBRO (por fecha de pago)
      // ============================================
      try {
        const resFact = await fetchConAuth(
          `${process.env.REACT_APP_API_URL || 'http://localhost:5000'}/api/facturas`
        );
        const dataFact = await resFact.json();
        if (dataFact.success) {
          const pagadas = (dataFact.data || []).filter(f => {
            const fechaPago = f.fechaPagoTotal || f.fechaPagoAnticipo || f.fechaEmision;
            return ['Pagada', 'Anticipo ya Pagado'].includes(f.estado) &&
                   estaEnRango(fechaPago, inicio, fin);
          });
          setFacturasPagadas(pagadas);

          const totalSubtotal = pagadas.reduce((sum, f) => sum + (f.subtotal || 0), 0);
          const totalIVA = pagadas.reduce((sum, f) => sum + (f.iva || 0), 0);
          const totalRetencion = pagadas.reduce((sum, f) => sum + (f.retencion || 0), 0);
          const totalCobrado = pagadas.reduce((sum, f) => sum + (f.totalConIva || f.netoACobrar || 0), 0);

          setResumenFacturas({
            totalFacturas: pagadas.length,
            totalSubtotal,
            totalIVA,
            totalRetencion,
            totalCobrado
          });
        }
      } catch (e) {
        console.error('Error cargando cuentas de cobro:', e);
        setFacturasPagadas([]);
      }

      // ============================================
      // 5. COMPRAS (por fechaEmision, solo Pagadas)
      // ============================================
      try {
        const resCompras = await fetchConAuth(
          `${process.env.REACT_APP_API_URL || 'http://localhost:5000'}/api/facturas-compra`
        );
        const dataCompras = await resCompras.json();
        if (dataCompras.success) {
          const comprasPagadas = (dataCompras.data || []).filter(c =>
            c.estado === 'Pagada' &&
            estaEnRango(c.fechaEmision, inicio, fin)
          );
          setCompras(comprasPagadas);
        }
      } catch (e) {
        console.error('Error cargando compras:', e);
        setCompras([]);
      }

      // ============================================
      // 6. Resumen anual (para el dashboard, con las nóminas filtradas)
      // ============================================
      calcularResumenAnual(dataNom.data || []);

    } catch (error) {
      console.error('Error cargando datos:', error);
      setMensaje('❌ Error al cargar los datos');
    }

    setCargando(false);
  };

  const calcularResumenAnual = (nominasData) => {
    const totalNomina = nominasData.reduce((sum, n) => sum + (n.totalNomina || 0), 0);
    const totalAportes = nominasData.reduce((sum, n) => sum + (n.totalAportes || 0), 0);
    const totalCosto = nominasData.reduce((sum, n) => sum + (n.totalCosto || 0), 0);
    const totalEmpleados = new Set();
    nominasData.forEach(n => {
      (n.empleados || []).forEach(e => totalEmpleados.add(e.email));
    });

    setResumenAnual({
      totalNomina,
      totalAportes,
      totalCosto,
      totalEmpleados: totalEmpleados.size,
      totalNominas: nominasData.length,
      nominasPagadas: nominasData.filter(n => n.estado === 'pagada').length,
      nominasAprobadas: nominasData.filter(n => n.estado === 'aprobada').length,
    });
  };

  // ============================================================
  // CÁLCULO DE EGRESOS
  // ============================================================
  const calcularEgresos = () => {
    const nominasCosto = (nominas || [])
      .filter(n => ['aprobada', 'pagada'].includes(n.estado))
      .reduce((sum, n) => sum + (n.totalCosto || 0), 0);

    const comprasCosto = (compras || [])
      .reduce((sum, c) => sum + (c.total || 0), 0);

    const cesantiasCosto = (cesantias || [])
      .reduce((sum, c) => sum + (c.totalConsignar || 0), 0);

    const liquidacionesCosto = (liquidaciones || [])
      .reduce((sum, l) => sum + (l.totalLiquidacion || 0), 0);

    return {
      nominasCosto,
      comprasCosto,
      cesantiasCosto,
      liquidacionesCosto,
      total: nominasCosto + comprasCosto + cesantiasCosto + liquidacionesCosto
    };
  };

  const egresos = calcularEgresos();

  // ============================================================
  // APROBACIÓN NÓMINA
  // ============================================================
  const aprobarNominaContador = async (idNomina) => {
    if (!isContador) {
      setMensaje('❌ No tienes permisos para aprobar nóminas');
      return;
    }
    if (!window.confirm('¿Confirmas que esta nómina es correcta y puede ser pagada?')) return;
    try {
      const res = await fetchConAuth(
        `${process.env.REACT_APP_API_URL || 'http://localhost:5000'}/api/nomina/${idNomina}/aprobar-contador`,
        { method: 'PUT' }
      );
      const data = await res.json();
      if (data.success) {
        setMensaje('✅ Nómina aprobada por contador');
        cargarTodosLosDatos();
      } else {
        setMensaje('❌ ' + (data.error || 'Error al aprobar'));
      }
    } catch (err) {
      setMensaje('❌ Error de conexión');
    }
  };

  // ============================================================
  // EXPORTAR EXCEL
  // ============================================================
  const exportarExcel = (tipo, data) => {
    if (!data || data.length === 0) {
      setMensaje('❌ No hay datos para exportar');
      return;
    }

    const SEP = ';';
    const NEWLINE = '\r\n';
    const BOM = '\ufeff';
    let headers = [];
    let filas = [];

    switch (tipo) {
      case 'nomina':
        headers = ['ID Nómina', 'Período', 'Empleados', 'Total Devengado', 'Total Deducciones', 'Neto a Pagar', 'Costo Total', 'Estado'];
        filas = data.map(n => [
          n.idNomina,
          `${fmtFecha(n.fechaInicio)} - ${fmtFecha(n.fechaFin)}`,
          n.empleados?.length || 0,
          n.totalDevengado || 0, n.totalDeducciones || 0,
          n.totalNomina || 0, n.totalCosto || 0,
          n.estado || ''
        ]);
        break;
      case 'cesantias':
        headers = ['Año', 'Empleados', 'Total Cesantías', 'Total Intereses', 'Total a Consignar', 'Fecha Límite'];
        filas = data.map(c => [
          c.anio, c.totalEmpleados || 0,
          c.totalCesantias || 0, c.totalIntereses || 0,
          c.totalConsignar || 0, `28 Feb ${c.anio + 1}`
        ]);
        break;
      case 'liquidaciones':
        headers = ['ID Liquidación', 'Empleado', 'Documento', 'Cargo', 'Fecha Retiro', 'Salario Base', 'Prestaciones', 'Deducciones', 'Total a Pagar', 'Motivo'];
        filas = data.map(l => [
          l.idLiquidacion || '', l.nombre || '', l.documento || '', l.cargo || '',
          fmtFecha(l.fechaLiquidacion),
          l.salarioBase || 0, l.totalPrestaciones || 0,
          l.totalDeducciones || 0, l.totalLiquidacion || 0,
          l.motivoRetiro || ''
        ]);
        break;
      case 'facturas':
        headers = ['ID Cuenta de Cobro', 'Cliente', 'Proyecto', 'Fecha Emisión', 'Fecha Pago', 'Subtotal', 'IVA', 'Retención', 'Total Cobrado', 'Método Pago'];
        filas = data.map(f => [
          f.idFactura || '', f.nombreEmpresa || '', f.nombreProyecto || '',
          fmtFecha(f.fechaEmision),
          fmtFecha(f.fechaPagoTotal || f.fechaPagoAnticipo),
          f.subtotal || 0, f.iva || 0, f.retencion || 0,
          f.totalConIva || f.netoACobrar || 0,
          f.metodoPago || ''
        ]);
        break;
      case 'compras':
        headers = ['ID Compra', 'Proveedor', 'NIT', 'N° Factura', 'Proyecto', 'Fecha', 'Subtotal', 'IVA', 'Total', 'Estado'];
        filas = data.map(c => [
          c.idFacturaCompra || '', c.nombreProveedor || '', c.nitProveedor || '',
          c.numeroFactura || '', c.idProyecto || 'Gasto general',
          fmtFecha(c.fechaEmision),
          c.subtotal || 0, c.iva || 0, c.total || 0, c.estado || ''
        ]);
        break;
      default: return;
    }

    const escapar = (valor) => {
      const str = String(valor ?? '');
      if (str.includes(SEP) || str.includes('"') || str.includes('\n')) {
        return '"' + str.replace(/"/g, '""') + '"';
      }
      return str;
    };

    const csvContent = BOM + [
      headers.join(SEP),
      ...filas.map(fila => fila.map(escapar).join(SEP))
    ].join(NEWLINE);

    const blob = new Blob([csvContent], { type: 'application/vnd.ms-excel;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    const nombreArchivo = `${tipo}_${fmtInputDate(rangoAplicado.inicio)}_a_${fmtInputDate(rangoAplicado.fin)}.csv`;
    link.setAttribute('download', nombreArchivo);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setMensaje(`✅ ${tipo} exportada a Excel`);
  };

  // ============================================================
  // RENDER
  // ============================================================
  return (
    <div className="dba-container">
      <div className="dba-wrapper">
        {/* Header */}
        <div className="dba-header-text">
          <h1 className="dba-title">📊 Reportes para Contador</h1>
          <p className="dba-subtitle">
            Neoconstrucciones S.A.S — <strong>Rol: {userRol.toUpperCase()}</strong>
            {isContador && <span style={{ color: '#1a8a3f', marginLeft: '10px' }}>✅ Tienes permisos de aprobación</span>}
          </p>
        </div>

        {mensaje && (
          <div className={`dba-alert ${mensaje.includes('❌') ? 'dba-alert-error' : 'dba-alert-success'}`}>
            {mensaje}
            <button className="dba-alert-close" onClick={() => setMensaje('')}>✕</button>
          </div>
        )}

        {/* ✅ NUEVO: Selector de rango de fechas */}
        <SelectorRangoFechas
          fechaInicio={fechaInicio}
          fechaFin={fechaFin}
          setFechaInicio={setFechaInicio}
          setFechaFin={setFechaFin}
          onAplicar={aplicarRango}
        />

        {/* Mostrar período activo */}
        <div style={{
          marginBottom: '20px', padding: '10px 16px',
          background: '#e3f2fd', borderRadius: '8px',
          border: '1px solid #1976d2', fontSize: '13px', color: '#0d47a1'
        }}>
          📅 <strong>Período aplicado:</strong> {labelPeriodo}
          {cargando && <span style={{ marginLeft: '10px' }}>⏳ Cargando...</span>}
        </div>

        {/* Tabs */}
        <div className="dba-tabs" style={{ marginBottom: '20px' }}>
          {[
            { key: 'dashboard', label: '📊 Dashboard', color: '#127782' },
            { key: 'nominas', label: '📋 Nóminas', color: '#2c3e50' },
            { key: 'cesantias', label: '🏦 Cesantías', color: '#d17325' },
            { key: 'facturas', label: '📄 Cuentas de Cobro', color: '#2e7d32' },
            { key: 'compras', label: '🛒 Compras', color: '#e65100' },
            { key: 'liquidaciones', label: '⚖️ Liquidaciones', color: '#c0392b' },
          ].map(tab => (
            <button
              key={tab.key}
              onClick={() => setTabActiva(tab.key)}
              className={`dba-tab ${tabActiva === tab.key ? 'dba-tab--active' : ''}`}
              style={{ '--tab-color': tab.color }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* ============================================================
            TAB: DASHBOARD
            ============================================================ */}
        {tabActiva === 'dashboard' && (
          <div>
            {resumenAnual && (
              <div className="dba-stats-grid" style={{ marginBottom: '24px' }}>
                <div className="dba-stat-card" style={{ background: '#127782' }}>
                  <div className="stat-label">Total Nómina</div>
                  <div className="stat-value">${fmt(resumenAnual.totalNomina)}</div>
                </div>
                <div className="dba-stat-card" style={{ background: '#1a3c40' }}>
                  <div className="stat-label">Total Aportes</div>
                  <div className="stat-value">${fmt(resumenAnual.totalAportes)}</div>
                </div>
                <div className="dba-stat-card" style={{ background: '#2c3e50' }}>
                  <div className="stat-label">Costo Total Nóminas</div>
                  <div className="stat-value">${fmt(resumenAnual.totalCosto)}</div>
                </div>
                <div className="dba-stat-card" style={{ background: '#c0392b' }}>
                  <div className="stat-label">Empleados</div>
                  <div className="stat-value">{resumenAnual.totalEmpleados}</div>
                </div>
              </div>
            )}

            {resumenAnual && resumenFacturas && (
              <BalanceFinanciero
                ingresos={resumenFacturas.totalCobrado || 0}
                egresos={egresos.total}
              />
            )}

            {resumenAnual && resumenFacturas && egresos.total > 0 && (
              <DetalleEgresos
                nominasCosto={egresos.nominasCosto}
                comprasCosto={egresos.comprasCosto}
                cesantiasCosto={egresos.cesantiasCosto}
                liquidacionesCosto={egresos.liquidacionesCosto}
              />
            )}

            {resumenFacturas && resumenFacturas.totalFacturas > 0 && (
              <div className="dba-stats-grid" style={{ marginBottom: '24px' }}>
                <div className="dba-stat-card" style={{ background: '#2e7d32' }}>
                  <div className="stat-label">Cuentas de Cobro Cobradas</div>
                  <div className="stat-value">{resumenFacturas.totalFacturas}</div>
                </div>
                <div className="dba-stat-card" style={{ background: '#1b5e20' }}>
                  <div className="stat-label">Total Cobrado</div>
                  <div className="stat-value">${fmt(resumenFacturas.totalCobrado)}</div>
                </div>
                <div className="dba-stat-card" style={{ background: '#f57c00' }}>
                  <div className="stat-label">IVA Recaudado</div>
                  <div className="stat-value">${fmt(resumenFacturas.totalIVA)}</div>
                </div>
                <div className="dba-stat-card" style={{ background: '#c62828' }}>
                  <div className="stat-label">Retención (informativa)</div>
                  <div className="stat-value">${fmt(resumenFacturas.totalRetencion)}</div>
                </div>
              </div>
            )}

            {compras.length > 0 && (
              <div className="dba-stats-grid" style={{ marginBottom: '24px' }}>
                <div className="dba-stat-card" style={{ background: '#d17325' }}>
                  <div className="stat-label">Compras Pagadas</div>
                  <div className="stat-value">{compras.length}</div>
                </div>
                <div className="dba-stat-card" style={{ background: '#e65100' }}>
                  <div className="stat-label">Total Compras</div>
                  <div className="stat-value">${fmt(egresos.comprasCosto)}</div>
                </div>
              </div>
            )}

            {isContador && nominasPendientes.length > 0 && (
              <div className="dba-card" style={{ border: '2px solid #f39c12', marginBottom: '20px' }}>
                <h3 style={{ color: '#f39c12', marginBottom: '12px' }}>⏳ Nóminas Pendientes de Aprobación por Contador</h3>
                <div className="dba-table-wrapper">
                  <table className="dba-table">
                    <thead>
                      <tr>
                        <th>ID Nómina</th>
                        <th>Período</th>
                        <th>Empleados</th>
                        <th style={{ textAlign: 'right' }}>Total</th>
                        <th>Estado</th>
                        <th>Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {nominasPendientes.map(nom => (
                        <tr key={nom._id}>
                          <td>{nom.idNomina}</td>
                          <td>{fmtFecha(nom.fechaInicio)} - {fmtFecha(nom.fechaFin)}</td>
                          <td>{nom.empleados?.length || 0}</td>
                          <td style={{ textAlign: 'right', fontWeight: 'bold' }}>${fmt(nom.totalNomina)}</td>
                          <td>
                            <span className="dba-estado-badge dba-estado-badge--calculada">
                              {nom.estado === 'calculada' ? '📝 Calculada' : '⏳ Pendiente'}
                            </span>
                          </td>
                          <td>
                            <button
                              className="dba-btn-aprobar"
                              onClick={() => aprobarNominaContador(nom.idNomina)}
                            >
                              ✅ Aprobar
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="dba-card" style={{ marginBottom: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ color: '#2c3e50' }}>📈 Resumen del Período</h3>
                <button
                  className="dba-btn dba-btn-secondary"
                  onClick={() => setShowGraficos(!showGraficos)}
                >
                  {showGraficos ? '📊 Ocultar Gráficos' : '📊 Mostrar Gráficos'}
                </button>
              </div>
            </div>

            {showGraficos && resumenAnual && resumenFacturas && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '20px' }}>
                <div className="dba-card" style={{ padding: '16px' }}>
                  <h4 style={{ marginBottom: '12px', fontSize: '14px', color: '#546e7a' }}>Ingresos vs Gastos</h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '2px' }}>
                        <span style={{ color: '#2e7d32' }}>Ingresos (Cobrado)</span>
                        <span style={{ fontWeight: 'bold', color: '#2e7d32' }}>${fmt(resumenFacturas.totalCobrado)}</span>
                      </div>
                      <div style={{ background: '#e0e0e0', borderRadius: '4px', height: '16px', overflow: 'hidden' }}>
                        <div style={{
                          background: '#2e7d32', height: '100%',
                          width: `${Math.min(100, (resumenFacturas.totalCobrado / Math.max(egresos.total, 1)) * 100)}%`,
                          transition: 'width 0.5s'
                        }}></div>
                      </div>
                    </div>
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '2px' }}>
                        <span style={{ color: '#c0392b' }}>Gastos (Nóminas + Compras)</span>
                        <span style={{ fontWeight: 'bold', color: '#c0392b' }}>${fmt(egresos.total)}</span>
                      </div>
                      <div style={{ background: '#e0e0e0', borderRadius: '4px', height: '16px', overflow: 'hidden' }}>
                        <div style={{
                          background: '#c0392b', height: '100%',
                          width: `${Math.min(100, (egresos.total / Math.max(resumenFacturas.totalCobrado, 1)) * 100)}%`,
                          transition: 'width 0.5s'
                        }}></div>
                      </div>
                    </div>
                    <div style={{ marginTop: '8px', paddingTop: '8px', borderTop: '1px solid #e0e0e0' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                        <span style={{ fontWeight: 'bold' }}>Resultado</span>
                        <span style={{ fontWeight: 'bold', color: (resumenFacturas.totalCobrado - egresos.total) >= 0 ? '#2e7d32' : '#c0392b' }}>
                          {(resumenFacturas.totalCobrado - egresos.total) >= 0 ? '+' : ''}
                          ${fmt(resumenFacturas.totalCobrado - egresos.total)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="dba-card" style={{ padding: '16px' }}>
                  <h4 style={{ marginBottom: '12px', fontSize: '14px', color: '#546e7a' }}>Estadísticas del Período</h4>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                    <div style={{ background: '#e8f5e9', padding: '12px', borderRadius: '8px', textAlign: 'center' }}>
                      <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#2e7d32' }}>{resumenAnual.totalNominas}</div>
                      <div style={{ fontSize: '11px', color: '#546e7a' }}>Nóminas</div>
                    </div>
                    <div style={{ background: '#e3f2fd', padding: '12px', borderRadius: '8px', textAlign: 'center' }}>
                      <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#0d47a1' }}>{resumenAnual.nominasPagadas}</div>
                      <div style={{ fontSize: '11px', color: '#546e7a' }}>Pagadas</div>
                    </div>
                    <div style={{ background: '#fff3e0', padding: '12px', borderRadius: '8px', textAlign: 'center' }}>
                      <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#e65100' }}>{resumenFacturas.totalFacturas || 0}</div>
                      <div style={{ fontSize: '11px', color: '#546e7a' }}>Cuentas Cobradas</div>
                    </div>
                    <div style={{ background: '#fce4ec', padding: '12px', borderRadius: '8px', textAlign: 'center' }}>
                      <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#c62828' }}>
                        {resumenAnual.totalNominas - resumenAnual.nominasPagadas - resumenAnual.nominasAprobadas}
                      </div>
                      <div style={{ fontSize: '11px', color: '#546e7a' }}>Pendientes</div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ============================================================
            TAB: NÓMINAS
            ============================================================ */}
        {tabActiva === 'nominas' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ color: '#2c3e50' }}>📋 Nóminas — {labelPeriodo}</h3>
              <button className="dba-btn-export" onClick={() => exportarExcel('nomina', nominas)}>
                📥 Exportar Excel
              </button>
            </div>

            {nominas.length === 0 ? (
              <div className="dba-historial-empty">
                <div className="dba-historial-empty-icon">📋</div>
                <h3>No hay nóminas en el período seleccionado</h3>
              </div>
            ) : (
              <div className="dba-table-wrapper">
                <table className="dba-table">
                  <thead>
                    <tr>
                      <th>ID Nómina</th>
                      <th>Período</th>
                      <th>Empleados</th>
                      <th style={{ textAlign: 'right' }}>Total Devengado</th>
                      <th style={{ textAlign: 'right' }}>Total Deducciones</th>
                      <th style={{ textAlign: 'right' }}>Neto a Pagar</th>
                      <th style={{ textAlign: 'right' }}>Costo Total</th>
                      <th>Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {nominas.map(nom => (
                      <tr key={nom._id}>
                        <td>{nom.idNomina}</td>
                        <td>{fmtFecha(nom.fechaInicio)} - {fmtFecha(nom.fechaFin)}</td>
                        <td>{nom.empleados?.length || 0}</td>
                        <td style={{ textAlign: 'right' }}>${fmt(nom.totalDevengado)}</td>
                        <td style={{ textAlign: 'right', color: '#c0392b' }}>${fmt(nom.totalDeducciones)}</td>
                        <td style={{ textAlign: 'right', fontWeight: 'bold' }}>${fmt(nom.totalNomina)}</td>
                        <td style={{ textAlign: 'right' }}>${fmt(nom.totalCosto)}</td>
                        <td>
                          <span className={`dba-estado-badge dba-estado-badge--${nom.estado || 'abierta'}`}>
                            {nom.estado || 'Abierta'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ============================================================
            TAB: CESANTÍAS
            ============================================================ */}
        {tabActiva === 'cesantias' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ color: '#d17325' }}>🏦 Cesantías — {labelPeriodo}</h3>
              <button className="dba-btn-export" onClick={() => exportarExcel('cesantias', cesantias)}>
                📥 Exportar Excel
              </button>
            </div>

            {cesantias.length === 0 ? (
              <div className="dba-historial-empty">
                <div className="dba-historial-empty-icon">🏦</div>
                <h3>No hay cesantías en el período seleccionado</h3>
                <p>Las cesantías son anuales. Selecciona un rango que cubra el año completo.</p>
              </div>
            ) : (
              <div className="dba-table-wrapper">
                <table className="dba-table">
                  <thead>
                    <tr>
                      <th>Año</th>
                      <th style={{ textAlign: 'center' }}>Empleados</th>
                      <th style={{ textAlign: 'right' }}>Total Cesantías</th>
                      <th style={{ textAlign: 'right' }}>Total Intereses</th>
                      <th style={{ textAlign: 'right' }}>Total a Consignar</th>
                      <th>Fecha Límite</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cesantias.map((c, idx) => (
                      <tr key={idx}>
                        <td><strong>{c.anio}</strong></td>
                        <td style={{ textAlign: 'center' }}>{c.totalEmpleados || 0}</td>
                        <td style={{ textAlign: 'right' }}>${fmt(c.totalCesantias || 0)}</td>
                        <td style={{ textAlign: 'right' }}>${fmt(c.totalIntereses || 0)}</td>
                        <td style={{ textAlign: 'right', fontWeight: 'bold', color: '#c0392b' }}>${fmt(c.totalConsignar || 0)}</td>
                        <td>28 Feb {c.anio + 1}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ============================================================
            TAB: CUENTAS DE COBRO
            ============================================================ */}
        {tabActiva === 'facturas' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ color: '#2e7d32' }}>📄 Cuentas de Cobro Cobradas — {labelPeriodo}</h3>
              <button className="dba-btn-export" onClick={() => exportarExcel('facturas', facturasPagadas)}>
                📥 Exportar Excel
              </button>
            </div>

            <ResumenFacturasPagadas facturasPagadas={facturasPagadas} labelPeriodo={labelPeriodo} />

            {facturasPagadas.length === 0 ? (
              <div className="dba-historial-empty">
                <div className="dba-historial-empty-icon">📄</div>
                <h3>No hay cuentas de cobro cobradas en el período</h3>
                <p>Las cuentas aparecerán aquí una vez que los clientes realicen los pagos.</p>
              </div>
            ) : (
              <div className="dba-table-wrapper">
                <table className="dba-table">
                  <thead>
                    <tr>
                      <th>ID Cuenta</th>
                      <th>Cliente / Proyecto</th>
                      <th>Fecha Pago</th>
                      <th style={{ textAlign: 'right' }}>Subtotal</th>
                      <th style={{ textAlign: 'right' }}>IVA</th>
                      <th style={{ textAlign: 'right' }}>Retención</th>
                      <th style={{ textAlign: 'right' }}>Total Cobrado</th>
                      <th>Método Pago</th>
                      <th>Tipo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {facturasPagadas.map(f => {
                      const esIndependiente = f.idProyecto && f.idProyecto.startsWith('IND-');
                      const fechaPago = f.fechaPagoTotal || f.fechaPagoAnticipo;
                      return (
                        <tr key={f._id || f.idFactura}>
                          <td><strong>{f.idFactura}</strong></td>
                          <td>
                            <div style={{ fontWeight: '500' }}>{f.nombreEmpresa || 'N/A'}</div>
                            <div style={{ fontSize: '11px', color: '#888' }}>{f.nombreProyecto || 'Sin proyecto'}</div>
                          </td>
                          <td>{fmtFecha(fechaPago)}</td>
                          <td style={{ textAlign: 'right' }}>${fmt(f.subtotal)}</td>
                          <td style={{ textAlign: 'right' }}>${fmt(f.iva)}</td>
                          <td style={{ textAlign: 'right', color: '#c0392b' }}>${fmt(f.retencion)}</td>
                          <td style={{ textAlign: 'right', fontWeight: 'bold', color: '#2e7d32' }}>
                            ${fmt(f.totalConIva || f.netoACobrar)}
                          </td>
                          <td style={{ fontSize: '12px' }}>{f.metodoPago || 'N/A'}</td>
                          <td>
                            <span className={`tipo-badge ${esIndependiente ? 'tipo-independiente' : 'tipo-proyecto'}`}>
                              {esIndependiente ? '📄 Independiente' : '📋 Proyecto'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr style={{ background: '#e8f5e9', fontWeight: 'bold' }}>
                      <td colSpan="3" style={{ padding: '12px', textAlign: 'right' }}>TOTALES</td>
                      <td style={{ padding: '12px', textAlign: 'right' }}>
                        ${fmt(facturasPagadas.reduce((s, f) => s + (f.subtotal || 0), 0))}
                      </td>
                      <td style={{ padding: '12px', textAlign: 'right' }}>
                        ${fmt(facturasPagadas.reduce((s, f) => s + (f.iva || 0), 0))}
                      </td>
                      <td style={{ padding: '12px', textAlign: 'right', color: '#c0392b' }}>
                        ${fmt(facturasPagadas.reduce((s, f) => s + (f.retencion || 0), 0))}
                      </td>
                      <td style={{ padding: '12px', textAlign: 'right', color: '#2e7d32', fontSize: '16px' }}>
                        ${fmt(facturasPagadas.reduce((s, f) => s + (f.totalConIva || f.netoACobrar || 0), 0))}
                      </td>
                      <td colSpan="2"></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ============================================================
            TAB: COMPRAS
            ============================================================ */}
        {tabActiva === 'compras' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ color: '#e65100' }}>🛒 Compras Pagadas — {labelPeriodo}</h3>
              <button className="dba-btn-export" onClick={() => exportarExcel('compras', compras)}>
                📥 Exportar Excel
              </button>
            </div>

            {compras.length === 0 ? (
              <div className="dba-historial-empty">
                <div className="dba-historial-empty-icon">🛒</div>
                <h3>No hay compras pagadas en el período</h3>
                <p>Las compras aparecerán aquí una vez que se marquen como pagadas.</p>
              </div>
            ) : (
              <div className="dba-table-wrapper">
                <table className="dba-table">
                  <thead>
                    <tr>
                      <th>ID Compra</th>
                      <th>Proveedor</th>
                      <th>N° Factura</th>
                      <th>Proyecto</th>
                      <th>Fecha</th>
                      <th style={{ textAlign: 'right' }}>Subtotal</th>
                      <th style={{ textAlign: 'right' }}>IVA</th>
                      <th style={{ textAlign: 'right' }}>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {compras.map(c => (
                      <tr key={c._id || c.idFacturaCompra}>
                        <td><strong>{c.idFacturaCompra}</strong></td>
                        <td>
                          <div style={{ fontWeight: '500' }}>{c.nombreProveedor || 'N/A'}</div>
                          <div style={{ fontSize: '11px', color: '#888' }}>NIT: {c.nitProveedor || 'N/A'}</div>
                        </td>
                        <td>{c.numeroFactura || 'N/A'}</td>
                        <td>
                          {c.idProyecto ? (
                            <span style={{ color: '#1a237e', fontWeight: '500' }}>📋 {c.idProyecto}</span>
                          ) : (
                            <span style={{ color: '#78909c', fontStyle: 'italic' }}>🏢 Gasto general</span>
                          )}
                        </td>
                        <td>{fmtFecha(c.fechaEmision)}</td>
                        <td style={{ textAlign: 'right' }}>${fmt(c.subtotal)}</td>
                        <td style={{ textAlign: 'right' }}>${fmt(c.iva)}</td>
                        <td style={{ textAlign: 'right', fontWeight: 'bold', color: '#c0392b' }}>
                          ${fmt(c.total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr style={{ background: '#fff3e0', fontWeight: 'bold' }}>
                      <td colSpan="5" style={{ padding: '12px', textAlign: 'right' }}>TOTAL COMPRAS</td>
                      <td style={{ padding: '12px', textAlign: 'right' }}>
                        ${fmt(compras.reduce((s, c) => s + (c.subtotal || 0), 0))}
                      </td>
                      <td style={{ padding: '12px', textAlign: 'right' }}>
                        ${fmt(compras.reduce((s, c) => s + (c.iva || 0), 0))}
                      </td>
                      <td style={{ padding: '12px', textAlign: 'right', color: '#c0392b', fontSize: '16px' }}>
                        ${fmt(compras.reduce((s, c) => s + (c.total || 0), 0))}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ============================================================
            TAB: LIQUIDACIONES
            ============================================================ */}
        {tabActiva === 'liquidaciones' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ color: '#c0392b' }}>⚖️ Liquidaciones — {labelPeriodo}</h3>
              <button className="dba-btn-export" onClick={() => exportarExcel('liquidaciones', liquidaciones)}>
                📥 Exportar Excel
              </button>
            </div>

            {liquidaciones.length === 0 ? (
              <div className="dba-historial-empty">
                <div className="dba-historial-empty-icon">⚖️</div>
                <h3>No hay liquidaciones en el período</h3>
              </div>
            ) : (
              <div className="dba-table-wrapper">
                <table className="dba-table">
                  <thead>
                    <tr>
                      <th>ID Liquidación</th>
                      <th>Empleado</th>
                      <th>Documento</th>
                      <th>Cargo</th>
                      <th>Fecha Retiro</th>
                      <th style={{ textAlign: 'right' }}>Salario Base</th>
                      <th style={{ textAlign: 'right' }}>Prestaciones</th>
                      <th style={{ textAlign: 'right' }}>Deducciones</th>
                      <th style={{ textAlign: 'right' }}>Total a Pagar</th>
                      <th>Motivo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {liquidaciones.map(l => (
                      <tr key={l._id || l.idLiquidacion}>
                        <td>{l.idLiquidacion || 'N/A'}</td>
                        <td><strong>{l.nombre || 'N/A'}</strong></td>
                        <td>{l.documento || 'N/A'}</td>
                        <td>{l.cargo || 'N/A'}</td>
                        <td>{fmtFecha(l.fechaLiquidacion)}</td>
                        <td style={{ textAlign: 'right' }}>${fmt(l.salarioBase)}</td>
                        <td style={{ textAlign: 'right' }}>${fmt(l.totalPrestaciones)}</td>
                        <td style={{ textAlign: 'right', color: '#c0392b' }}>${fmt(l.totalDeducciones)}</td>
                        <td style={{ textAlign: 'right', fontWeight: 'bold', color: '#2e7d32' }}>${fmt(l.totalLiquidacion)}</td>
                        <td>
                          <span className="dba-estado-badge dba-estado-badge--calculada">
                            {l.motivoRetiro || 'N/A'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default ReportesNomina;