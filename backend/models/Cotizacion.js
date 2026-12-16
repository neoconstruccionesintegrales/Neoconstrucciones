const mongoose = require('mongoose');

const itemSubSchema = new mongoose.Schema({
  idServicio: String,
  nombreServicio: String,
  descripcion: String,
  precioUnitario: Number,
  cantidad: Number,
  unidad: { type: String, default: 'und' },
  subtotal: Number
}, { _id: false });

const cotizacionSchema = new mongoose.Schema({
  // ID principal
  idCotizacion: { type: String, required: true, index: true },
  idCliente: { type: String, required: true },
  idSede: { type: String, required: true },
  nombreEmp: String,
  fecha: { type: Date, default: Date.now },

  // Items de servicios
  items: [itemSubSchema],

  // Totales
  subtotal: Number,
  iva: Number,
  total: Number,

  // Estado y versionamiento
  estado_general: {
    type: String,
    enum: ['Pendiente', 'Aprobada', 'Superada', 'Rechazada', 'Caducada'],
    default: 'Pendiente'
  },
  version_id: { type: Number, default: 1 },
  fechaVersion: { type: Date, default: Date.now },
  fechaVencimiento: Date,

  // Notas
  notasLegales: String,
  notas: { type: String, default: '' },

  // Finanzas
  anticipo: { type: Number, required: true },

  // Metadata
  creadoPor: String,

  // Relacion con proyecto (cotizacion normal aprobada)
  idProyecto: { type: String, default: null },
  idFactura: { type: String, default: null },
  proyectoActivo: { type: Boolean, default: false },

  // ============================================================
  // COTIZACIONES ADICIONALES (desde modulo Proyectos)
  // ============================================================
  esCotizacionAdicional: { type: Boolean, default: false },
  idProyectoOrigen: { type: String, default: null },

  // Tipo y metodo de pago
  tipoPago: {
    type: String,
    enum: ['unico', 'anticipo_final', 'por_etapas', 'personalizado'],
    default: 'anticipo_final'
  },
  metodoPago: {
    type: String,
    enum: ['Transferencia Bancaria', 'Efectivo', 'Cheque Corporativo', 'Pasarela de pago Online', 'Tarjeta de credito/debito'],
    default: 'Transferencia Bancaria'
  },

  // Facturas generadas al aprobar
  facturasGeneradas: [{
    _id: false,
    idFactura: String,
    valor: Number,
    estado: String,
    fecha: Date
  }],

  // Aprobacion
  aprobadaPor: { type: String, default: null },
  fechaAprobacion: { type: Date, default: null },

  // ============================================================
  // NOTACIÓN DE PROYECTO CANCELADO
  // La cotización NO se cancela: sigue 'Aprobada'.
  // Solo se deja constancia de que su proyecto asociado se canceló.
  // ============================================================
  proyectoAsociadoCancelado: { type: Boolean, default: false },
  fechaCancelacionProyecto: { type: Date, default: null },
  motivoCancelacionProyecto: { type: String, default: null },
  canceladaPor: { type: String, default: null },

  // ============================================================
  // Historial de versiones anteriores
  // ============================================================
  historialVersiones: [{
    _id: false,
    version_id: Number,
    idCotizacion: String,
    fechaVersion: Date,
    estado_general: String,
    total: Number,
    subtotal: Number,
    iva: Number,
    anticipo: Number,
    items: [itemSubSchema],
    notas: String,
    notasLegales: String,
    tipoPago: String,
    metodoPago: String,
    fechaVencimiento: Date,
    guardadoPor: String,
    fechaGuardado: { type: Date, default: Date.now }
  }]
}, { timestamps: true });

// Indice unico: idCotizacion + version_id
cotizacionSchema.index({ idCotizacion: 1, version_id: 1 }, { unique: true });

// Indice para filtrar cotizaciones adicionales eficientemente
cotizacionSchema.index({ esCotizacionAdicional: 1 });
cotizacionSchema.index({ idProyectoOrigen: 1 });
cotizacionSchema.index({ estado_general: 1 });

// Virtual para referenciar al cliente
cotizacionSchema.virtual('clienteDetalle', {
  ref: 'Cliente',
  localField: 'idCliente',
  foreignField: 'idCliente',
  justOne: true
});

// Campos que disparan una nueva versión al editar una cotización existente
const CAMPOS_VERSIONABLES = [
  'items',
  'subtotal',
  'iva',
  'total',
  'anticipo',
  'estado_general',
  'notas',
  'notasLegales',
  'tipoPago',
  'metodoPago',
  'fechaVencimiento'
];

// Método auxiliar para armar el snapshot de la versión actual
cotizacionSchema.methods.construirSnapshotVersion = function (guardadoPor = null) {
  return {
    version_id: this.version_id || 1,
    idCotizacion: this.idCotizacion,
    fechaVersion: this.fechaVersion || new Date(),
    estado_general: this.estado_general,
    total: this.total,
    subtotal: this.subtotal,
    iva: this.iva,
    anticipo: this.anticipo,
    items: (this.items || []).map((item) => ({
      idServicio: item.idServicio,
      nombreServicio: item.nombreServicio,
      descripcion: item.descripcion,
      precioUnitario: item.precioUnitario,
      cantidad: item.cantidad,
      unidad: item.unidad,
      subtotal: item.subtotal
    })),
    notas: this.notas,
    notasLegales: this.notasLegales,
    tipoPago: this.tipoPago,
    metodoPago: this.metodoPago,
    fechaVencimiento: this.fechaVencimiento,
    guardadoPor: guardadoPor || this.$locals?.guardadoPor || this.creadoPor || null,
    fechaGuardado: new Date()
  };
};

// Hook automático antes de guardar
cotizacionSchema.pre('save', async function () {
  // ------------------------------------------------------------------
  // CASO 1: Solo se marcó que el proyecto asociado se canceló
  // ------------------------------------------------------------------
  const soloCambioProyectoCancelado =
    !this.isNew &&
    CAMPOS_VERSIONABLES.every((campo) => !this.isModified(campo));

  if (soloCambioProyectoCancelado) {
    return;
  }

  // ------------------------------------------------------------------
  // CASO 2: Documento nuevo → inicializa versión 1
  // ------------------------------------------------------------------
  if (this.isNew) {
    this.version_id = this.version_id || 1;
    this.fechaVersion = this.fechaVersion || new Date();
    return;
  }

  // ------------------------------------------------------------------
  // CASO 3: Edición de documento existente con cambios versionables
  // → guarda snapshot de la versión vigente y avanza version_id
  // ------------------------------------------------------------------
  this.historialVersiones.push(this.construirSnapshotVersion());
  this.version_id = (this.version_id || 1) + 1;
  this.fechaVersion = new Date();

});

// Incluir virtuales en JSON y Object
cotizacionSchema.set('toJSON', { virtuals: true });
cotizacionSchema.set('toObject', { virtuals: true });

module.exports = mongoose.models.Cotizacion || mongoose.model('Cotizacion', cotizacionSchema);