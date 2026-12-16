import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import axios from '../utils/axiosConfig';
import CotizacionAdicionalModal from '../components/CotizacionAdicionalModal';
import FacturaProyectoModal from '../components/FacturaProyectoModal';
import '../style/proyectos.css';

const API_URL = `${process.env.REACT_APP_API_URL || 'http://localhost:5000'}/api`;

const ESTADOS_PROYECTO = ['En Espera de Anticipo', 'Iniciado', 'En Ejecucion', 'Finalizado', 'Cancelado'];

const TRANSICIONES = {
  'En Espera de Anticipo': ['Iniciado', 'Cancelado'],
  'Iniciado': ['En Ejecucion', 'Cancelado'],
  'En Ejecucion': ['Finalizado', 'Cancelado'],
  'Finalizado': [],
  'Cancelado': []
};

function Proyectos() {
  const navigate = useNavigate();
  const [accesoPermitido, setAccesoPermitido] = useState(false);
  const [loading, setLoading] = useState(false);

  const [filtroTexto, setFiltroTexto] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('Todos');
  const [filtroCliente, setFiltroCliente] = useState('Todos');

  const [proyectos, setProyectos] = useState([]);
  const [cotizacionesAprobadas, setCotizacionesAprobadas] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [clientesUnicos, setClientesUnicos] = useState([]);

  const [showDetalle, setShowDetalle] = useState(false);
  const [proyectoDetalle, setProyectoDetalle] = useState(null);

  const [showCotizacionFull, setShowCotizacionFull] = useState(false);
  const [proyectoParaCotizacion, setProyectoParaCotizacion] = useState(null);
  const [cotizacionParaEditar, setCotizacionParaEditar] = useState(null);

  const [showFacturaFull, setShowFacturaFull] = useState(false);
  const [proyectoParaFactura, setProyectoParaFactura] = useState(null);
  const [facturaParaEditar, setFacturaParaEditar] = useState(null);

  const [showSeguimientos, setShowSeguimientos] = useState(false);
  const [seguimientoData, setSeguimientoData] = useState({
    tipo: 'avance', descripcion: '', porcentajeAvance: 0, evidencias: []
  });

  const [editandoID, setEditandoID] = useState(null);
  const [camposEditar, setCamposEditar] = useState({
    porcentajeAvance: 0, seguimiento: '', nombreProyecto: '', estado: 'En Espera de Anticipo'
  });

  // Modal de cancelación
  const [showCancelar, setShowCancelar] = useState(false);
  const [proyectoParaCancelar, setProyectoParaCancelar] = useState(null);
  const [cancelacionData, setCancelacionData] = useState({
    motivo: '',
    requiereDevolucion: false,
    montoDevolucion: 0,
    observacionesDevolucion: ''
  });

  const [searchParams] = useSearchParams();

  useEffect(() => {
    const proyectoId = searchParams.get('proyecto');
    if (proyectoId) setFiltroTexto(proyectoId);
  }, [searchParams]);

  useEffect(() => {
    const rol = localStorage.getItem('rol');
    const isAuth = localStorage.getItem('auth');
    const permisos = ['admin', 'comercial', 'gerente', 'ingeniero'];
    if (!isAuth || !permisos.includes(rol)) {
      alert("Acceso denegado");
      navigate('/admin');
    } else {
      setAccesoPermitido(true);
      cargarDatos();
    }
  }, [navigate]);

  const cargarDatos = async () => {
    setLoading(true);
    try {
      const [resProyectos, resCotizaciones, resClientes] = await Promise.all([
        axios.get(`${API_URL}/proyectos`).catch(() => ({ data: { data: [] } })),
        axios.get(`${API_URL}/proyectos/cotizaciones-aprobadas`).catch(() => ({ data: { data: [] } })),
        axios.get(`${API_URL}/clientes`).catch(() => ({ data: { data: [] } }))
      ]);
      const proyectosData = resProyectos.data?.data || [];
      const clientesData = resClientes.data?.data || [];
      setProyectos(proyectosData);
      setCotizacionesAprobadas(resCotizaciones.data?.data || []);
      setClientes(clientesData);
      const clientesEnProyectos = [...new Set(proyectosData.map(p => p.idCliente))];
      setClientesUnicos(clientesData.filter(c => clientesEnProyectos.includes(c.idCliente)));
    } catch (error) {
      console.error("Error:", error);
    } finally {
      setLoading(false);
    }
  };

  const obtenerInfoCliente = (idCliente, idSede) => {
    const cliente = clientes.find(c => c.idCliente === idCliente);
    if (!cliente) return { nombre: 'N/A', sede: 'N/A', nit: '', direccion: '', contacto: '' };
    const nombreEmp = cliente.nombreEmp || "Empresa";
    if (String(idSede).includes("PRINCIPAL")) {
      return { nombre: nombreEmp, sede: "Principal", nit: cliente.nit, direccion: cliente.direccion, contacto: cliente.telefono || cliente.celular };
    }
    const sede = cliente.sedes?.find(s => s.id === idSede);
    return { nombre: nombreEmp, sede: sede ? sede.nombreSede : "Sede no encontrada", nit: cliente.nit, direccion: sede?.direccion || cliente.direccion, contacto: sede?.celular || cliente.telefono };
  };

  const iniciarEdicion = (p) => {
    setEditandoID(p.idProyecto);
    setCamposEditar({
      porcentajeAvance: p.porcentajeAvance || 0,
      seguimiento: p.seguimiento || '',
      nombreProyecto: p.nombreProyecto || '',
      estado: p.estado || 'En Espera de Anticipo'
    });
  };

  const guardarCambios = async (idProyecto) => {
    try {
      await axios.put(`${API_URL}/proyectos/${idProyecto}`, {
        porcentajeAvance: Number(camposEditar.porcentajeAvance),
        seguimiento: camposEditar.seguimiento,
        nombreProyecto: camposEditar.nombreProyecto.toUpperCase(),
        estado: camposEditar.estado
      });
      alert('Proyecto actualizado');
      setEditandoID(null);
      cargarDatos();
    } catch (error) {
      alert("Error: " + (error.response?.data?.message || error.message));
    }
  };

  // ============================================
  // ABRIR MODAL DE CANCELACIÓN
  // ============================================
  const abrirCancelacion = (proyecto) => {
    const facturasPagadas = (proyecto.facturas || []).filter(
      f => f.estado === 'Pagada' || f.estado === 'Anticipo ya Pagado'
    );
    setProyectoParaCancelar(proyecto);
    setCancelacionData({
      motivo: '',
      requiereDevolucion: false,
      montoDevolucion: 0,
      observacionesDevolucion: '',
      _tieneFacturasPagadas: facturasPagadas.length > 0,
      _facturasPagadas: facturasPagadas
    });
    setShowCancelar(true);
  };

  const ejecutarCancelacion = async () => {
    if (!cancelacionData.motivo.trim()) {
      alert('El motivo de cancelación es obligatorio');
      return;
    }
    if (cancelacionData.requiereDevolucion && Number(cancelacionData.montoDevolucion) <= 0) {
      alert('Si hay devolución, el monto debe ser mayor a 0');
      return;
    }
    if (!window.confirm(
      `⚠️ ¿Confirmar cancelación del proyecto ${proyectoParaCancelar.idProyecto}?\n\n` +
      `• Motivo: ${cancelacionData.motivo}\n` +
      `• Devolución: ${cancelacionData.requiereDevolucion ? 'SÍ ($' + Number(cancelacionData.montoDevolucion).toLocaleString() + ')' : 'NO'}\n\n` +
      `Las cuentas de cobro NO PAGADAS se anularán automáticamente.\n` +
      `Las cuentas de cobro PAGADAS se conservan como ingreso real.\n` +
      `Esta acción NO afecta el consecutivo de cuentas de cobro.`
    )) return;

    try {
      const response = await axios.post(`${API_URL}/proyectos/${proyectoParaCancelar.idProyecto}/cancelar`, {
        motivo: cancelacionData.motivo,
        requiereDevolucion: cancelacionData.requiereDevolucion,
        montoDevolucion: cancelacionData.requiereDevolucion ? Number(cancelacionData.montoDevolucion) : 0,
        observacionesDevolucion: cancelacionData.observacionesDevolucion
      });
      const d = response.data?.data || {};
      alert(
        `✅ ${response.data?.message || 'Proyecto cancelado'}\n\n` +
        `📊 Estado contable: ${d.estadoContable || 'N/A'}\n` +
        `💰 Ingreso reconocido: $${Number(d.ingresoReconocido || 0).toLocaleString()}\n` +
        `🔨 Costo ejecutado: $${Number(d.costoEjecutado || 0).toLocaleString()}\n` +
        `📉 Resultado: $${Number(d.resultado || 0).toLocaleString()}\n` +
        `📄 Cuentas de cobro anuladas: ${d.facturasAnuladas || 0}\n` +
        `📄 Cuentas de cobro conservadas (pagadas): ${d.facturasPagadasConservadas || 0}`
      );
      setShowCancelar(false);
      setProyectoParaCancelar(null);
      cargarDatos();
    } catch (error) {
      alert("❌ Error: " + (error.response?.data?.message || error.message));
    }
  };

  const verDetalle = async (proyecto) => {
    try {
      const res = await axios.get(`${API_URL}/proyectos/${proyecto.idProyecto}`);
      setProyectoDetalle(res.data.data);
      setShowDetalle(true);
    } catch (error) {
      setProyectoDetalle(proyecto);
      setShowDetalle(true);
    }
  };

  const abrirCotizacionFull = (proyecto, cotizacion = null) => {
    setProyectoParaCotizacion(proyecto);
    setCotizacionParaEditar(cotizacion);
    setShowCotizacionFull(true);
  };

  const cerrarCotizacionFull = () => {
    setShowCotizacionFull(false);
    setProyectoParaCotizacion(null);
    setCotizacionParaEditar(null);
  };

  const abrirFacturaFull = (proyecto, factura = null, opciones = null) => {
    if (opciones?.esSaldoProyecto) {
      const facturaSaldo = { ...opciones, _esSaldoProyecto: true, idFactura: null, idCotizacionAdicional: null };
      setProyectoParaFactura({ ...proyecto, _cotizacionAdicionalSeleccionada: null });
      setFacturaParaEditar(facturaSaldo);
      setShowFacturaFull(true);
      return;
    }
    if (opciones?.cotizacionAdicional) {
      setProyectoParaFactura({ ...proyecto, _cotizacionAdicionalSeleccionada: opciones.cotizacionAdicional });
    } else {
      setProyectoParaFactura({ ...proyecto, _cotizacionAdicionalSeleccionada: null });
    }
    setFacturaParaEditar(factura);
    setShowFacturaFull(true);
  };

  const cerrarFacturaFull = () => {
    setShowFacturaFull(false);
    setProyectoParaFactura(null);
    setFacturaParaEditar(null);
  };

  const onSuccessCotizacion = () => {
    cargarDatos();
    if (showDetalle && proyectoDetalle) verDetalle(proyectoDetalle);
  };

      const handleAprobarAdicional = async (idCotizacion) => {
    if (!window.confirm('¿Estás seguro de aprobar esta cotización adicional? Se generará la cuenta de cobro.')) return;
    
    try {
      await axios.post(`/proyectos/${proyectoDetalle.idProyecto}/cotizaciones-adicionales/${idCotizacion}/aprobar`,{
       metodoPago: cotizacion.metodoPago || 'Transferencia Bancaria',
        tipoPago: cotizacion.tipoPago || 'anticipo_final'
      });
      alert('✅ Cotización aprobada y cuenta de cobro generada exitosamente.');
      
      // ✅ SE ACTUALICE LA TABLA AL INSTANTE
      verDetalle(proyectoDetalle); 
      cargarDatos(); // Actualiza la lista de fondo
      
    } catch (error) {
      console.error(error);
      alert(error.response?.data?.message || 'Error al aprobar la cotización adicional');
    }
  };

  const abrirSeguimientos = (proyecto) => {
    setProyectoDetalle(proyecto);
    setSeguimientoData({ tipo: 'avance', descripcion: '', porcentajeAvance: proyecto.porcentajeAvance || 0, evidencias: [] });
    setShowSeguimientos(true);
  };

  const guardarSeguimiento = async () => {
    try {
      await axios.post(`${API_URL}/proyectos/${proyectoDetalle.idProyecto}/seguimientos`, seguimientoData, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      alert('Seguimiento agregado');
      setShowSeguimientos(false);
      cargarDatos();
      if (showDetalle) verDetalle(proyectoDetalle);
    } catch (error) {
      alert('Error: ' + (error.response?.data?.message || error.message));
    }
  };

  const proyectosFiltrados = proyectos.filter(p => {
    const info = obtenerInfoCliente(p.idCliente, p.idSede);
    const texto = filtroTexto.toLowerCase();
    const coincideTexto = p.nombreProyecto.toLowerCase().includes(texto) ||
      p.idProyecto.toLowerCase().includes(texto) ||
      info.nombre.toLowerCase().includes(texto) ||
      info.sede.toLowerCase().includes(texto);
    const coincideEstado = filtroEstado === 'Todos' || p.estado === filtroEstado;
    const coincideCliente = filtroCliente === 'Todos' || p.idCliente === filtroCliente;
    return coincideTexto && coincideEstado && coincideCliente;
  });

  const colorProgreso = (p) => {
    if (p <= 20) return '#018cfd';
    if (p <= 50) return '#c769f3';
    if (p <= 80) return '#e8fc38';
    return '#27ae60';
  };

  const colorEstado = (e) => {
    switch (e) {
      case 'En Espera de Anticipo': return '#f39c12';
      case 'Iniciado': return '#27ae60';
      case 'En Ejecucion': return '#17a2b8';
      case 'Finalizado': return '#3498db';
      case 'Cancelado': return '#e74c3c';
      default: return '#95a5a6';
    }
  };

  if (!accesoPermitido) return null;

  const userRol = (localStorage.getItem('rol') || 'ADMIN').toLowerCase();
  const puedeCancelar = ['admin', 'gerente'].includes(userRol);

  return (
    <div className="dba-container">
      <div className="dba-wrapper">
        <div className="dba-header-text">
          <h1 className="dba-title">📋 Gestión de Proyectos</h1>
          <p className="dba-subtitle">
            Neoconstrucciones S.A.S — <strong>Rol: {userRol.toUpperCase()}</strong>
          </p>
          <p>Total: <strong>{proyectos.length}</strong> | Mostrando: <strong>{proyectosFiltrados.length}</strong></p>
        </div>

        <div className="filtro-container">
          <input
            type="text"
            placeholder="🔍 Buscar por proyecto, cliente o ID..."
            value={filtroTexto}
            onChange={(e) => setFiltroTexto(e.target.value)}
            className="filtro-input"
          />
          <select value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)}>
            <option value="Todos">Todos los estados</option>
            {ESTADOS_PROYECTO.map(e => <option key={e} value={e}>{e}</option>)}
          </select>
          <select value={filtroCliente} onChange={(e) => setFiltroCliente(e.target.value)}>
            <option value="Todos">Todos los clientes</option>
            {clientesUnicos.map(c => (
              <option key={c.idCliente} value={c.idCliente}>{c.nombreEmp}</option>
            ))}
          </select>
          <button
            onClick={() => { setFiltroTexto(''); setFiltroEstado('Todos'); setFiltroCliente('Todos'); }}
            className="btn-limpiar" title="Limpiar filtros"
          >
            🧹 Limpiar
          </button>
        </div>

        <section className="tablero-container">
          <div className="tablero-list">
            {proyectosFiltrados.map(p => {
              const info = obtenerInfoCliente(p.idCliente, p.idSede);
              const isCancelado = p.estado === 'Cancelado';
              const transiciones = TRANSICIONES[p.estado] || [];
              return (
                <article
                  key={p.idProyecto}
                  className="proyecto-item"
                  style={{
                    borderLeft: `6px solid ${isCancelado ? '#e74c3c' : colorProgreso(p.porcentajeAvance)}`,
                    opacity: isCancelado ? 0.75 : 1,
                    background: isCancelado ? '#fdf2f2' : 'white'
                  }}
                >
                  <div className="item-header">
                    <span className="proyecto-id">{p.idProyecto}</span>
                    <span className="estado-badge" style={{ backgroundColor: colorEstado(p.estado) }}>
                      {p.estado}
                    </span>
                    {p.tieneHitos && !isCancelado && <span className="hito-badge">HITOS</span>}
                    <span className="sede-text">{info.sede}</span>
                    <span className="fecha-text">{new Date(p.fechaInicio).toLocaleDateString()}</span>
                  </div>

                  <div className="info-main">
                    <h3>{p.nombreProyecto}</h3>
                    <div className="info-grid">
                      <p><strong>Cliente:</strong> {info.nombre}</p>
                      <p><strong>NIT:</strong> {info.nit || 'N/A'}</p>
                      <p><strong>Dirección:</strong> {info.direccion || 'N/A'}</p>
                      <p><strong>Contacto:</strong> {info.contacto || 'N/A'}</p>
                      {p.idCotizacion && <p><strong>Cotización Base:</strong> {p.idCotizacion}</p>}
                    </div>
                  </div>

                  {!isCancelado && (
                    <div className="progreso-container">
                      <div className="progreso-labels">
                        <span>Avance: {p.porcentajeAvance}%</span>
                        <span>Presupuesto: ${Number(p.presupuestoTotal).toLocaleString()}</span>
                      </div>
                      <div className="progreso-barra-bg">
                        <div
                          className="progreso-barra-fill"
                          style={{ width: `${p.porcentajeAvance}%`, background: colorProgreso(p.porcentajeAvance) }}
                        />
                      </div>
                    </div>
                  )}

                  {isCancelado && (
                    <div className="alert-banner alert-danger" style={{ margin: '8px 0', padding: '8px', background: '#f8d7da', borderRadius: '4px' }}>
                      <span style={{ color: '#721c24' }}>
                        🚫 Proyecto cancelado el {p.fechaCancelacion ? new Date(p.fechaCancelacion).toLocaleDateString() : 'fecha desconocida'}
                        {p.canceladoPor && ` por ${p.canceladoPor}`}
                        {p.estadoContable && ` — ${p.estadoContable}`}
                      </span>
                      {p.motivoCancelacion && (
                        <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#721c24' }}>
                          <strong>Motivo:</strong> {p.motivoCancelacion}
                        </p>
                      )}
                      {p.requiereDevolucion && (
                        <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#721c24' }}>
                          <strong>💸 Devolución:</strong> ${Number(p.montoDevolucion || 0).toLocaleString()}
                        </p>
                      )}
                    </div>
                  )}

                  {!isCancelado && (
                    <div className="resumen-financiero">
                      <span>Ejecutado: ${Number(p.valorTotalEjecutado || 0).toLocaleString()}</span>
                      <span>
                        Cobrado: ${Number((p.facturas || []).filter(f => f.estado !== 'Anulada').reduce((s, f) => s + (f.valor || 0), 0)).toLocaleString()}
                        {' '}
                        <small style={{ color: '#6c757d' }}>
                          ({(p.facturas || []).filter(f => f.estado === 'Anulada').length} anul.)
                        </small>
                      </span>
                      <span>Cotiz. Adic: {p.cotizacionesAdicionales?.length || 0}</span>
                      <span>Cuentas de cobro: {(p.facturas || []).filter(f => f.estado !== 'Anulada').length}</span>
                    </div>
                  )}

                  <p className="seguimiento-text">{p.seguimiento || 'Sin novedades'}</p>

                  {editandoID === p.idProyecto ? (
                    <div className="edicion-inline">
                      <div className="edicion-grid">
                        <div>
                          <label>Nombre:</label>
                          <input
                            value={camposEditar.nombreProyecto}
                            onChange={(e) => setCamposEditar(prev => ({ ...prev, nombreProyecto: e.target.value }))}
                          />
                        </div>
                        <div>
                          <label>Estado:</label>
                          <select
                            value={camposEditar.estado}
                            onChange={(e) => setCamposEditar(prev => ({ ...prev, estado: e.target.value }))}
                            disabled={transiciones.length === 0}
                          >
                            <option value={p.estado}>{p.estado}</option>
                            {transiciones.map(t => <option key={t} value={t}>{t}</option>)}
                          </select>
                          {transiciones.length === 0 && (
                            <small style={{ color: '#999' }}>Sin transiciones disponibles</small>
                          )}
                        </div>
                        <div>
                          <label>Avance: {camposEditar.porcentajeAvance}%</label>
                          <input
                            type="range" min="0" max="100"
                            value={camposEditar.porcentajeAvance}
                            onChange={(e) => setCamposEditar(prev => ({ ...prev, porcentajeAvance: e.target.value }))}
                          />
                        </div>
                        <div>
                          <label>Seguimiento:</label>
                          <input
                            value={camposEditar.seguimiento}
                            onChange={(e) => setCamposEditar(prev => ({ ...prev, seguimiento: e.target.value }))}
                          />
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button onClick={() => guardarCambios(p.idProyecto)} className="btn-success btn-sm">💾 Guardar</button>
                        <button onClick={() => setEditandoID(null)} className="btn-secondary btn-sm">❌ Cancelar</button>
                      </div>
                    </div>
                  ) : (
                    <div className="acciones-container">
                      <button onClick={() => verDetalle(p)} className="btn-info btn-xs">👁️ Ver</button>
                      {!isCancelado && (
                        <>
                          <button onClick={() => iniciarEdicion(p)} className="btn-warning btn-xs">✏️ Editar</button>
                          <button onClick={() => abrirCotizacionFull(p)} className="btn-purple btn-xs">+ Cotización</button>
                          <button onClick={() => abrirSeguimientos(p)} className="btn-teal btn-xs">Seguimiento</button>

                          {(() => {
                            const totalFacturadoBase = (p.facturas || []).reduce((sum, f) => {
                              if (!f.esFacturaAdicional && !f.idCotizacionAdicional) return sum + (f.valor || 0);
                              return sum;
                            }, 0);
                            const presupuestoBase = p.presupuestoTotal || 0;
                            const saldoPendienteBase = presupuestoBase - totalFacturadoBase;
                            const tieneCotizacionesConSaldo = (p.cotizacionesAdicionales || []).some(c => {
                              if (c.estado !== 'Aprobada' && c.estado !== 'En Proceso') return false;
                              const facturasDeCotizacion = (p.facturas || []).filter(
                                f => f.idCotizacionAdicional === c.idCotizacion && (f.estado === 'Pagada' || f.estado === 'Anticipo ya Pagado')
                              );
                              const totalFacturado = facturasDeCotizacion.reduce((s, f) => s + (f.valor || 0), 0);
                              const totalCotizacion = c.total || c.valor || 0;
                              return totalFacturado < totalCotizacion;
                            });
                            const mostrarBoton = saldoPendienteBase > 100 || tieneCotizacionesConSaldo;
                            return mostrarBoton ? (
                              <button onClick={() => abrirFacturaFull(p)} className="btn-orange btn-xs">+ Cuenta de cobro</button>
                            ) : null;
                          })()}

                          {puedeCancelar && p.estado !== 'Finalizado' && (
                            <button onClick={() => abrirCancelacion(p)} className="btn-danger btn-xs">
                              🚫 Cancelar proyecto
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </article>
              );
            })}

            {proyectosFiltrados.length === 0 && (
              <div className="no-results">No se encontraron proyectos con los filtros aplicados.</div>
            )}
          </div>
        </section>

        {/* ========= MODAL DETALLE ========= */}
        {showDetalle && proyectoDetalle && (
          <div className="modal-overlay" onClick={() => setShowDetalle(false)}>
            <div className="modal-content" onClick={e => e.stopPropagation()}>
              <div className="modal-header">
                <div>
                  <h2 className="modal-title">{proyectoDetalle.nombreProyecto}</h2>
                  <p className="modal-subtitle">{proyectoDetalle.idProyecto}</p>
                </div>
                <button onClick={() => setShowDetalle(false)} className="btn-link">✕</button>
              </div>

              <div className="modal-body">
                <div className="modal-section">
                  <h4 className="modal-section-title">📋 Información General</h4>
                  {(() => {
                    const info = obtenerInfoCliente(proyectoDetalle.idCliente, proyectoDetalle.idSede);
                    const isCancelado = proyectoDetalle.estado === 'Cancelado';
                    return (
                      <>
                        {isCancelado && (
                          <div className="alert-banner alert-danger" style={{ padding: '12px', background: '#f8d7da', borderRadius: '4px', marginBottom: '12px' }}>
                            <p style={{ color: '#721c24', margin: 0 }}>
                              🚫 <strong>PROYECTO CANCELADO</strong>
                              {proyectoDetalle.fechaCancelacion && ` el ${new Date(proyectoDetalle.fechaCancelacion).toLocaleDateString()}`}
                              {proyectoDetalle.canceladoPor && ` por ${proyectoDetalle.canceladoPor}`}
                            </p>
                            {proyectoDetalle.motivoCancelacion && (
                              <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#721c24' }}>
                                <strong>Motivo:</strong> {proyectoDetalle.motivoCancelacion}
                              </p>
                            )}
                            {proyectoDetalle.estadoContable && (
                              <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#721c24' }}>
                                <strong>Estado contable:</strong> {proyectoDetalle.estadoContable}
                              </p>
                            )}
                            {proyectoDetalle.requiereDevolucion && (
                              <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#721c24' }}>
                                <strong>💸 Devolución:</strong> ${Number(proyectoDetalle.montoDevolucion || 0).toLocaleString()}
                                {proyectoDetalle.observacionesDevolucion && ` — ${proyectoDetalle.observacionesDevolucion}`}
                              </p>
                            )}
                          </div>
                        )}
                        <div className="info-grid">
                          <p><strong>ID:</strong> {proyectoDetalle.idProyecto}</p>
                          <p><strong>Cliente:</strong> {info.nombre}</p>
                          <p><strong>Sede:</strong> {info.sede}</p>
                          <p>
                            <strong>Estado:</strong>{' '}
                            <span style={{ color: colorEstado(proyectoDetalle.estado) }}>{proyectoDetalle.estado}</span>
                          </p>
                          <p><strong>Presupuesto Base:</strong> ${Number(proyectoDetalle.presupuestoTotal).toLocaleString()}</p>
                          <p><strong>Avance:</strong> {proyectoDetalle.porcentajeAvance}%</p>
                          {proyectoDetalle.idCotizacion && <p><strong>Cotización Base:</strong> {proyectoDetalle.idCotizacion}</p>}
                        </div>
                      </>
                    );
                  })()}
                </div>

                {/* ============================================ */}
                {/* SECCIÓN: COTIZACIÓN BASE ASOCIADA     */}
                {/* ============================================ */}
                {proyectoDetalle.cotizacionBaseDetalle && (
                  <div className="modal-section">
                    <h4 className="modal-section-title">
                      📄 Cotización Base Asociada
                    </h4>
                    <div className="modal-table-container">
                      <table className="modal-table">
                        <thead>
                          <tr>
                            <th>ID Cotización</th>
                            <th className="text-right">Total</th>
                            <th>Notas</th>
                            <th className="text-center">Estado</th>
                            <th>Fecha</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            <td><strong>{proyectoDetalle.cotizacionBaseDetalle.idCotizacion}</strong></td>
                            <td className="text-right">${Number(proyectoDetalle.cotizacionBaseDetalle.total || 0).toLocaleString()}</td>
                            <td style={{ maxWidth: '200px' }}>{proyectoDetalle.cotizacionBaseDetalle.notas || 'Sin descripción'}</td>
                            <td className="text-center">
                              <span style={{
                                background: proyectoDetalle.cotizacionBaseDetalle.estado_general === 'Aprobada' ? '#28a745' : '#6c757d',
                                color: 'white',
                                padding: '2px 8px', 
                                borderRadius: '4px', 
                                fontSize: '0.75rem', 
                                fontWeight: 600
                              }}>
                                {proyectoDetalle.cotizacionBaseDetalle.estado_general || 'Aprobada'}
                              </span>
                            </td>
                            <td>{proyectoDetalle.cotizacionBaseDetalle.fecha ? new Date(proyectoDetalle.cotizacionBaseDetalle.fecha).toLocaleDateString() : 'N/A'}</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
                {/* ============================================ */}
                  

                <div className="modal-section">
                  <h4 className="modal-section-title">
                    📎 Cotizaciones Adicionales ({proyectoDetalle.cotizacionesAdicionales?.length || 0})
                  </h4>
                  {proyectoDetalle.cotizacionesAdicionales?.length > 0 ? (
                    <div className="modal-table-container">
                      <table className="modal-table">
                        <thead>
                          <tr>
                            <th>ID</th><th className="text-right">Total</th><th>Notas</th>
                            <th className="text-center">Estado</th><th>Fecha</th>
                            <th className="text-center">Acciones</th>
                          </tr>
                        </thead>
                        <tbody>
                          {proyectoDetalle.cotizacionesAdicionales.map((c) => (
                            <tr key={c.idCotizacion || c._id}>
                              <td><strong>{c.idCotizacion}</strong></td>
                              <td className="text-right">${Number(c.total || c.valor || 0).toLocaleString()}</td>
                              <td style={{ maxWidth: '200px' }}>{c.notas || c.descripcion || 'Sin descripción'}</td>
                              <td className="text-center">
                                <span style={{
                                  background: c.estado === 'Aprobada' ? '#28a745' : c.estado === 'Pendiente' ? '#ffc107' : '#6c757d',
                                  color: c.estado === 'Pendiente' ? '#212529' : 'white',
                                  padding: '2px 8px', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 600
                                }}>
                                  {c.estado || 'Pendiente'}
                                </span>
                              </td>
                              <td>{c.fecha ? new Date(c.fecha).toLocaleDateString() : 'N/A'}</td>
                               <td className="text-center">
                                  {c.estado === 'Pendiente' && (
                                    <button 
                                      onClick={() => handleAprobarAdicional(c.idCotizacion)}
                                      style={{ 
                                        background: '#28a745', color: 'white', border: 'none', 
                                        padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontSize: '0.75rem' 
                                      }}
                                    >
                                      Aprobar
                                    </button>
                                  )}
                                </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : <p className="text-gray font-size-13" style={{ fontStyle: 'italic' }}>No hay cotizaciones adicionales</p>}
                </div>

                {proyectoDetalle.estado !== 'Cancelado' && (
                  <div className="modal-section">
                    <h4 className="modal-section-title">
                      🎯 Hitos del Proyecto ({proyectoDetalle.hitos?.length || 0})
                    </h4>
                    {proyectoDetalle.hitos?.length > 0 ? (
                      <div className="modal-table-container">
                        <table className="modal-table">
                          <thead>
                            <tr>
                              <th>#</th><th>Hito</th><th className="text-right">%</th>
                              <th className="text-right">Monto</th><th className="text-center">Estado</th>
                            </tr>
                          </thead>
                          <tbody>
                            {proyectoDetalle.hitos.map((hito) => (
                              <tr key={hito.idHito}>
                                <td style={{ fontWeight: 'bold' }}>{hito.numeroHito}</td>
                                <td><strong>{hito.nombre}</strong><br /><span className="font-size-11 text-gray">{hito.descripcion}</span></td>
                                <td className="text-right">{hito.porcentajePago}%</td>
                                <td className="text-right">${Number(hito.montoEstimado).toLocaleString()}</td>
                                <td className="text-center">
                                  {hito.completado ? (
                                    <span className="font-size-11" style={{ background: '#28a745', color: 'white', padding: '2px 8px', borderRadius: '4px' }}>✓ Completado</span>
                                  ) : hito.facturaGenerada ? (
                                    <span className="font-size-11" style={{ background: '#17a2b8', color: 'white', padding: '2px 8px', borderRadius: '4px' }}>En Proceso</span>
                                  ) : (
                                    <span className="font-size-11" style={{ background: '#ffc107', color: '#212529', padding: '2px 8px', borderRadius: '4px' }}>Pendiente</span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <p className="text-gray font-size-13" style={{ fontStyle: 'italic' }}>
                        Este proyecto no tiene hitos configurados. Tipo de pago: {proyectoDetalle.tipoPago || 'No definido'}
                      </p>
                    )}
                  </div>
                )}

                <div className="modal-section">
                  <h4 className="modal-section-title">
                    💳 Cuentas de cobro ({proyectoDetalle.facturas?.length || 0})
                  </h4>
                  {proyectoDetalle.facturas?.length > 0 ? (
                    <div className="modal-table-container">
                      <table className="modal-table">
                        <thead>
                          <tr>
                            <th>ID</th><th className="text-right">Valor</th><th>Concepto</th>
                            <th>Estado</th><th>Fecha</th><th className="text-center">Acciones</th>
                          </tr>
                        </thead>
                        <tbody>
                          {proyectoDetalle.facturas.map((f) => (
                            <tr key={f.idFactura || f._id}>
                              <td>{f.idFactura}</td>
                              <td className="text-right">${Number(f.valor).toLocaleString()}</td>
                              <td>{(f.concepto || '').replace(/^Factura /, '').replace(/^Cuenta de cobro /, '') || '-'}</td>
                              <td>
                                <span style={{
                                  background: f.estado === 'Pagada' ? '#28a745' :
                                    f.estado === 'Anulada' ? '#6c757d' :
                                      f.estado === 'Pendiente de Anticipo' ? '#ffc107' :
                                        f.estado === 'Anticipo ya Pagado' ? '#17a2b8' :
                                          f.estado === 'Pendiente de Saldo' ? '#fd7e14' :
                                            f.estado === 'Pendiente de 2da Etapa' ? '#6f42c1' : '#dc3545',
                                  color: f.estado === 'Pendiente de Anticipo' ? '#212529' : 'white',
                                  padding: '2px 8px', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 600,
                                  textDecoration: f.estado === 'Anulada' ? 'line-through' : 'none'
                                }}>
                                  {f.estado}
                                </span>
                              </td>
                              <td>{new Date(f.fecha).toLocaleDateString()}</td>
                              <td className="text-center">
                                <button onClick={() => { setShowDetalle(false); navigate(`/facturas?factura=${f.idFactura}`); }} className="btn-info btn-xs">Ver</button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="text-gray font-size-13" style={{ fontStyle: 'italic' }}>No hay cuentas de cobro registradas</p>
                  )}
                </div>

                <div className="resumen-card">
                  <h4>💰 Resumen Financiero</h4>
                  <div className="resumen-grid">
                    <div className="resumen-item">
                      <p className="resumen-label">Presupuesto Base</p>
                      <p className="resumen-value">${Number(proyectoDetalle.presupuestoTotal).toLocaleString()}</p>
                    </div>
                    <div className="resumen-item">
                      <p className="resumen-label">Total Ejecutado</p>
                      <p className="resumen-value">${Number(proyectoDetalle.valorTotalEjecutado || 0).toLocaleString()}</p>
                    </div>
                    <div className="resumen-item">
                      <p className="resumen-label">Total Cobrado</p>
                      <p className="resumen-value">${Number(proyectoDetalle.valorTotalFacturado || 0).toLocaleString()}</p>
                    </div>
                    {proyectoDetalle.estado === 'Cancelado' && (
                      <>
                        <div className="resumen-item">
                          <p className="resumen-label">Ingreso reconocido</p>
                          <p className="resumen-value" style={{ color: '#28a745' }}>${Number(proyectoDetalle.ingresoReconocidoAlCancelar || 0).toLocaleString()}</p>
                        </div>
                        <div className="resumen-item">
                          <p className="resumen-label">Costo ejecutado</p>
                          <p className="resumen-value" style={{ color: '#dc3545' }}>${Number(proyectoDetalle.costoEjecutadoAlCancelar || 0).toLocaleString()}</p>
                        </div>
                        <div className="resumen-item">
                          <p className="resumen-label">Resultado</p>
                          <p className="resumen-value" style={{ color: (proyectoDetalle.resultadoAlCancelar || 0) >= 0 ? '#28a745' : '#dc3545' }}>
                            ${Number(proyectoDetalle.resultadoAlCancelar || 0).toLocaleString()}
                          </p>
                        </div>
                        <div className="resumen-item">
                          <p className="resumen-label">Valor no cobrado</p>
                          <p className="resumen-value" style={{ color: '#6c757d' }}>${Number(proyectoDetalle.valorNoCobradoAlCancelar || 0).toLocaleString()}</p>
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {proyectoDetalle.historialCancelaciones?.length > 0 && (
                  <div className="modal-section">
                    <h4 className="modal-section-title">📜 Historial de cancelaciones</h4>
                    {proyectoDetalle.historialCancelaciones.map((h, i) => (
                      <div key={i} style={{ border: '1px solid #ddd', borderRadius: '6px', padding: '10px', marginBottom: '8px', background: '#fafafa' }}>
                        <p style={{ margin: 0 }}><strong>Fecha:</strong> {new Date(h.fecha).toLocaleString()}</p>
                        <p style={{ margin: 0 }}><strong>Por:</strong> {h.canceladoPor} <em>({h.tipoCancelacion})</em></p>
                        <p style={{ margin: 0 }}><strong>Motivo:</strong> {h.motivo}</p>
                        {h.requiereDevolucion && (
                          <p style={{ margin: 0, color: '#dc3545' }}>
                            <strong>💸 Devolución:</strong> ${Number(h.montoDevolucion || 0).toLocaleString()} — {h.observacionesDevolucion || 'Sin observaciones'}
                          </p>
                        )}
                        <p style={{ margin: 0 }}><strong>Estado contable:</strong> {h.estadoContable}</p>
                        <p style={{ margin: 0, fontSize: '12px', color: '#666' }}>
                          Ingreso: ${Number(h.ingresoReconocido || 0).toLocaleString()} |
                          Costo: ${Number(h.costoEjecutado || 0).toLocaleString()} |
                          Resultado: ${Number(h.resultado || 0).toLocaleString()}
                        </p>
                        {h.facturasAfectadas?.length > 0 && (
                          <details style={{ marginTop: '6px', fontSize: '12px' }}>
                            <summary>Ver facturas afectadas ({h.facturasAfectadas.length})</summary>
                            <ul style={{ margin: '4px 0 0 20px' }}>
                              {h.facturasAfectadas.map((f, j) => (
                                <li key={j}>{f.idFactura} — ${Number(f.valor || 0).toLocaleString()} — {f.estado} → {f.accion}</li>
                              ))}
                            </ul>
                          </details>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="modal-footer">
                {proyectoDetalle.estado !== 'Cancelado' && (
                  <>
                    <button onClick={() => { setShowDetalle(false); abrirCotizacionFull(proyectoDetalle); }} className="btn-purple">+ Cotización Adicional</button>
                    <button onClick={() => { setShowDetalle(false); abrirFacturaFull(proyectoDetalle); }} className="btn-orange">+ Nueva Cuenta de cobro</button>
                  </>
                )}
                <button onClick={() => setShowDetalle(false)} className="btn-secondary">Cerrar</button>
              </div>
            </div>
          </div>
        )}

        {showCotizacionFull && proyectoParaCotizacion && (
          <CotizacionAdicionalModal
            proyecto={proyectoParaCotizacion}
            clientes={clientes}
            cotizacionExistente={cotizacionParaEditar}
            onClose={cerrarCotizacionFull}
            onSuccess={onSuccessCotizacion}
          />
        )}

        {showFacturaFull && proyectoParaFactura && (
          <FacturaProyectoModal
            proyecto={proyectoParaFactura}
            clientes={clientes}
            facturaExistente={facturaParaEditar}
            onClose={cerrarFacturaFull}
            onSuccess={onSuccessCotizacion}
          />
        )}

        {showSeguimientos && proyectoDetalle && (
          <div className="modal-overlay" onClick={() => setShowSeguimientos(false)}>
            <div className="modal-content modal-seguimiento" onClick={e => e.stopPropagation()}>
              <div className="modal-header">
                <div>
                  <h2 className="modal-title">📊 Seguimiento del Proyecto</h2>
                  <p className="modal-subtitle">{proyectoDetalle.nombreProyecto}</p>
                </div>
                <button onClick={() => setShowSeguimientos(false)} className="btn-link">✕</button>
              </div>
              <div className="modal-body">
                <div className="timeline-container">
                  {proyectoDetalle.seguimientos?.length > 0 ? proyectoDetalle.seguimientos
                    .sort((a, b) => new Date(b.fecha) - new Date(a.fecha))
                    .map((seg, index) => (
                      <div key={index} className={`timeline-item tipo-${seg.tipo}`}>
                        <div className="timeline-fecha">{new Date(seg.fecha).toLocaleDateString('es-CO')}</div>
                        <div className="timeline-contenido">
                          <span className="timeline-tipo">{seg.tipo.toUpperCase()}</span>
                          <p>{seg.descripcion}</p>
                          {seg.porcentajeAvance > 0 && <span className="timeline-avance">Avance: {seg.porcentajeAvance}%</span>}
                          <small className="font-size-11 text-gray">Por: {seg.creadoPor}</small>
                        </div>
                      </div>
                    )) : <p className="sin-seguimientos">No hay seguimientos registrados</p>}
                </div>
                <div className="nuevo-seguimiento">
                  <h4>Agregar Seguimiento</h4>
                  <select value={seguimientoData.tipo} onChange={(e) => setSeguimientoData(prev => ({ ...prev, tipo: e.target.value }))}>
                    <option value="avance">Avance</option>
                    <option value="novedad">Novedad</option>
                    <option value="retraso">Retraso</option>
                    <option value="visita">Visita</option>
                    <option value="entrega">Entrega</option>
                    <option value="pago">Pago</option>
                  </select>
                  <textarea
                    placeholder="Descripción del seguimiento..."
                    value={seguimientoData.descripcion}
                    onChange={(e) => setSeguimientoData(prev => ({ ...prev, descripcion: e.target.value }))}
                  />
                  <div className="avance-input">
                    <label>% Avance: {seguimientoData.porcentajeAvance}%</label>
                    <input
                      type="range" min="0" max="100"
                      value={seguimientoData.porcentajeAvance}
                      onChange={(e) => setSeguimientoData(prev => ({ ...prev, porcentajeAvance: Number(e.target.value) }))}
                    />
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button className="btn-secondary" onClick={() => setShowSeguimientos(false)}>Cerrar</button>
                <button className="btn-success" onClick={guardarSeguimiento}>Guardar Seguimiento</button>
              </div>
            </div>
          </div>
        )}

        {/* ========= MODAL CANCELACIÓN ========= */}
        {showCancelar && proyectoParaCancelar && (
          <div className="modal-overlay" onClick={() => setShowCancelar(false)}>
            <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '600px' }}>
              <div className="modal-header">
                <div>
                  <h2 className="modal-title" style={{ color: '#dc3545' }}>🚫 Cancelar Proyecto</h2>
                  <p className="modal-subtitle">{proyectoParaCancelar.idProyecto} — {proyectoParaCancelar.nombreProyecto}</p>
                </div>
                <button onClick={() => setShowCancelar(false)} className="btn-link">✕</button>
              </div>

              <div className="modal-body">
                <div className="alert-banner alert-warning" style={{ padding: '10px', background: '#fff3cd', borderRadius: '6px', marginBottom: '12px', fontSize: '13px' }}>
                  <p style={{ margin: 0 }}>
                    <strong>⚠️ Importante:</strong> Esta acción anulará las cuentas de cobro <strong>NO PAGADAS</strong>.
                    Las cuentas de cobro <strong>PAGADAS</strong> se conservarán como ingreso real.
                    El consecutivo de cuentas de cobro <strong>NO se ve afectado</strong>.
                  </p>
                </div>

                {cancelacionData._tieneFacturasPagadas && (
                  <div className="alert-banner alert-info" style={{ padding: '10px', background: '#d1ecf1', borderRadius: '6px', marginBottom: '12px', fontSize: '13px' }}>
                    <p style={{ margin: 0 }}>
                      <strong>💰 Este proyecto ya recibió dinero:</strong>
                    </p>
                    <ul style={{ margin: '4px 0 0 20px', fontSize: '12px' }}>
                      {cancelacionData._facturasPagadas.map(f => (
                        <li key={f.idFactura}>{f.idFactura} — ${Number(f.valor || 0).toLocaleString()} ({f.estado})</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div style={{ marginBottom: '12px' }}>
                  <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '4px' }}>
                    Motivo de cancelación <span style={{ color: '#dc3545' }}>*</span>
                  </label>
                  <textarea
                    value={cancelacionData.motivo}
                    onChange={(e) => setCancelacionData(prev => ({ ...prev, motivo: e.target.value }))}
                    placeholder="Describe el motivo por el cual se cancela el proyecto..."
                    rows={3}
                    style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }}
                  />
                </div>

                {cancelacionData._tieneFacturasPagadas && (
                  <>
                    <div style={{ marginBottom: '12px' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={cancelacionData.requiereDevolucion}
                          onChange={(e) => setCancelacionData(prev => ({ ...prev, requiereDevolucion: e.target.checked }))}
                        />
                        <span><strong>¿Requiere devolución de dinero al cliente?</strong></span>
                      </label>
                    </div>

                    {cancelacionData.requiereDevolucion && (
                      <>
                        <div style={{ marginBottom: '12px' }}>
                          <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '4px' }}>
                            Monto a devolver <span style={{ color: '#dc3545' }}>*</span>
                          </label>
                          <input
                            type="number"
                            min="1"
                            value={cancelacionData.montoDevolucion}
                            onChange={(e) => setCancelacionData(prev => ({ ...prev, montoDevolucion: e.target.value }))}
                            style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }}
                          />
                        </div>
                        <div style={{ marginBottom: '12px' }}>
                          <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '4px' }}>
                            Observaciones de la devolución
                          </label>
                          <textarea
                            value={cancelacionData.observacionesDevolucion}
                            onChange={(e) => setCancelacionData(prev => ({ ...prev, observacionesDevolucion: e.target.value }))}
                            placeholder="Ej: Se devuelve el 50% del anticipo porque la obra se ejecutó hasta el 60%..."
                            rows={2}
                            style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }}
                          />
                        </div>
                      </>
                    )}
                  </>
                )}
              </div>

              <div className="modal-footer">
                <button onClick={() => setShowCancelar(false)} className="btn-secondary">Cancelar</button>
                <button onClick={ejecutarCancelacion} className="btn-danger">🚫 Confirmar cancelación</button>
              </div>
            </div>
          </div>
        )}

        <div className="db-actions-group" style={{ marginTop: '20px' }}>
          <button onClick={() => navigate('/admin')} className="btn-primary">⚙️ Inicio</button>
        </div>
      </div>
    </div>
  );
}

export default Proyectos;