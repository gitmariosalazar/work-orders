export interface TrabajadorAsignado {
  idAsignacion: string; // UUID
  idTrabajador: string; // UUID
  username?: string | null;
  nombreTrabajador: string | null;
  idRol?: number | null;
  rol: string | null;
  esResponsable: boolean;
  fechaAsignacion: string; // ISO Timestamp
}

export interface MaterialUtilizado {
  idDetalle: string; // UUID
  idMaterial: string; // UUID
  codigoMaterial?: string | null;
  nombreMaterial: string | null; // ALTER TABLE agregado
  descripcion: string | null; // ALTER TABLE agregado
  cantidad: number;
  costoUnitario: number;
  subtotal: number;
}

export interface AdjuntoEvidencia {
  idAdjunto: string; // UUID
  nombreArchivo: string;
  url: string;
  tipoAdjunto: string;
  evidenceStep: string;
  mimeType: string;
  fechaCarga: string; // ISO Timestamp
}

export interface ObservacionBitacora {
  idObservacion: string; // UUID
  texto: string;
  fecha: string; // ISO Timestamp
  autorId: string; // UUID
  autorUsername?: string | null;
  autorNombre?: string | null;
}

export interface InspeccionDetalleItem {
  idDetalle: string; // UUID
  codigoItem: string;
  nombreItem: string | null;
  cumple: boolean;
  observacion: string | null;
  fecha: string; // ISO Timestamp
}

export interface ControlCalidadDetalleItem {
  idDetalle: string; // UUID
  codigoItem: string;
  nombreItem: string | null;
  cumple: boolean;
  observacion: string | null;
  fecha: string; // ISO Timestamp
}

export interface CostoAdicional {
  idCosto: string; // UUID
  concepto: string;
  cantidad: number;
  costoUnitario: number;
  total: number;
}

export interface HitoHistorialTimeline {
  estado: string;
  estadoLabel: string;
  estadoAnterior: string | null;
  fecha: string; // ISO Timestamp
  comentario: string | null;
  usuarioId?: string; // Incluido en la Query 2
  usuarioUsername?: string | null;
  usuarioNombre?: string | null;
}

export interface FotoEvidenciaCliente {
  idAdjunto?: string; // UUID
  nombre: string;
  url: string;
  tipo: string;
  mimeType?: string | null;
  evidenceStep?: string | null;
  fechaCarga: string; // ISO Timestamp
}

export interface AcometidaResult {
  connection_id: string; // UUID
  rate_id: string | null;
  rate_name: string | null;
  category_id: string | null;
  category_name: string | null;
  address: string | null;
  meter_number: string | null;
  sector: number | null;
  account: number | null;
  location: {
    lat: number | null;
    lng: number | null;
  } | null;
}

export interface ClientResponse {
  address: string;
  country: string;
  genderId: number;
  lastName: string;
  parishId: string;
  personId: string;
  birthDate: string;
  firstName: string;
  isDeceased: boolean | null | number;
  professionId: number;
  civilStatusId: number;
  phones: PhoneResponse[];
  emails: EmailResponse[];
}

export interface CompanyResponse {
  ruc: string;
  address: string;
  country: string;
  clientId: string;
  parishId: string;
  companyId: number;
  businessName: string;
  commercialName: string;
  phones: PhoneResponse[];
  emails: EmailResponse[];
}

export interface PhoneResponse {
  telefonoId: number;
  numero: string;
}

export interface EmailResponse {
  correoElectronicoId: number;
  correo: string;
}

export interface OrdenTrabajoDetalle {
  // ── Identificación ──
  idOrdenTrabajo: string; // UUID
  codigoOrden: string;
  numeroSecuencial: number;
  version: number;
  estado: string;
  estadoLabel: string;
  estadoDescripcion?: string | null;
  origen: string;
  origenLabel: string;
  codigoEntidadOrigen: string | null; // Código de la entidad origen (ej: "SOLICITUD-12345")
  idEntidadOrigen: string | null; // UUID o ID del trámite origen

  // ── Clasificación ──
  idTipoTrabajo?: number;
  tipoTrabajo: string;
  tipoTrabajoDescripcion: string | null;
  idDepartamento?: number;
  departamento: string;
  idPrioridad?: number;
  prioridad: string;
  slaHoras: number;

  // ── Ubicación (PostGIS / Catastral) ──
  direccion: string | null;
  ubicacionDetalles: string | null;
  claveCatastral: string | null;
  acometida: AcometidaResult | null;
  company: CompanyResponse | null;
  person: ClientResponse | null;
  coordenadasPunto: string | null; // WKT ej: "POINT(-78.12 0.34)"
  coordenadasTrazado: string | null; // WKT ej: "LINESTRING(...)"
  coordenadasArea: string | null; // WKT ej: "POLYGON(...)"
  latitud: number | null;
  longitud: number | null;

  // ── Descripción y Metadata ──
  descripcion: string | null;
  descripcionFinalizacion?: string | null;
  metadata: Record<string, any> | null; // Campo JSONB nativo

  // ── Métricas de Tiempo ──
  fechaCreacion: string; // ISO Timestamp
  fechaCreacionEs?: string; // Ej: "06 de junio, 2026"
  fechaAsignacion: string | null;
  fechaInicioCampo: string | null;
  fechaCompletada: string | null;
  createdAt: string; // ISO Timestamp — NOT NULL en el schema
  updatedAt: string; // ISO Timestamp — NOT NULL en el schema (fn_update_timestamp)
  diasEnProceso: number;
  horasTotalesProceso: number;
  horasHastaAsignacion: number | null;
  horasEjecucionCampo: number | null;

  // ── SLA ──
  escalaSupervisor: boolean;
  motivoEscalamiento: string | null;
  cumpleSla: boolean;
  slaVencido?: boolean;
  horasRestantesSla: number;

  // ── Último Movimiento ──
  ultimoMovimiento?: string | null;
  ultimoComentario?: string | null;
  ultimoEstadoCodigo?: string | null;

  // ── Asignación Operativa ──
  tipoAsignacion: 'INDIVIDUAL' | 'SIN_ASIGNAR';
  idUsuarioAsignado?: string | null;
  inspectorUsername: string | null;
  inspectorNombre: string | null;
  idUsuarioAsignacion: string | null;
  asignadorUsername?: string | null;
  nombreAsignador: string | null;
  idUsuarioCompletacion: string | null;
  completadorUsername?: string | null;
  nombreCompletador: string | null;
  idUsuarioCreador: string;
  creadorUsername: string;
  creadorNombre: string | null;

  // ── Cliente Vinculado ──
  idCliente: string | null;

  // ── Bloques Agregados (Arreglos JSONB garantizados por COALESCE) ──
  personalAsignado: TrabajadorAsignado[];
  materiales: MaterialUtilizado[];
  adjuntos: AdjuntoEvidencia[];
  observaciones: ObservacionBitacora[];
  costosAdicionales: CostoAdicional[];

  // ── Resumen de Costos Numéricos ──
  costoTotalMateriales: number;
  costoTotalAdicionales: number;
  costoTotalOrden: number;

  // ── Checklist / Inspección de Preparación ──
  idInspeccion: string | null; // UUID
  checklistAprobado: boolean | null;
  observacionesChecklist: string | null;
  rechazosChecklist?: number;
  inspeccionDetalles?: InspeccionDetalleItem[];

  // ── Control de Calidad ──
  idControl: string | null; // UUID
  calidadAprobada: boolean | null;
  comentariosCalidad: string | null;
  rechazosCalidad?: number;
  calidadDetalles?: ControlCalidadDetalleItem[];

  // ── Encuesta de Satisfacción ──
  idEncuesta: string | null; // UUID
  calificacionSatisfaccion: number | null;
  comentariosSatisfaccion: string | null;
  encuestaCompletada?: boolean;

  // ── Corte de Servicio Vinculado ──
  idCorte: string | null; // UUID
  tipoCorte: string | null;
  sectorAfectado: string | null;
  corteFechaInicio: string | null;
  corteFechaFinEstimada: string | null;
  corteFechaRestablecido: string | null;
  corteNotificado: boolean | null;

  // ── Orden Padre (Jerarquía) ──
  idOrdenPadre: string | null; // UUID
  codigoOrdenPadre: string | null;

  // ── Timeline Completo ──
  historial?: HitoHistorialTimeline[];
}

export interface OrdenTrabajoTracking {
  // ── Identificación ──
  idOrdenTrabajo: string; // UUID
  codigoOrden: string;
  numeroSecuencial: number;
  version?: number;
  origen: string;
  origenLabel?: string;
  idEntidadOrigen: string | null; // UUID o ID del trámite origen
  codigoEntidadOrigen?: string | null;

  // ── Clasificación ──
  idTipoTrabajo?: number;
  tipoTrabajo: string;
  tipoTrabajoDescripcion?: string | null;
  idDepartamento?: number;
  departamento: string;
  idPrioridad?: number;
  prioridad: string;
  slaHoras: number;

  // ── Ubicación ──
  direccion: string | null;
  ubicacionDetalles?: string | null;
  claveCatastral: string | null;
  latitud?: number | null;
  longitud?: number | null;

  // ── Descripción y Metadata ──
  descripcion?: string | null;
  descripcionFinalizacion?: string | null;
  metadata?: Record<string, any> | null;

  // ── Fechas Formateadas y Hitos ──
  fechaCreacionEs: string; // Ej: "06 de junio, 2026"
  estadoCodigo: string;
  estadoActualLabel: string;
  estadoDescripcion?: string | null;

  // ── SLA e Indicadores de Proceso ──
  escalaSupervisor: boolean;
  motivoEscalamiento: string | null;
  diasEnProceso: number;
  horasTotalesProceso: number;
  horasHastaAsignacion: number | null;
  horasEjecucionCampo?: number | null;
  horasRestantesSla?: number;
  cumpleSla?: boolean;
  slaVencido: boolean;

  // ── Hitos de Tiempo Crudos ──
  fechaCreacion: string; // ISO Timestamp
  fechaAsignacion: string | null;
  fechaInicioCampo: string | null;
  fechaCompletada: string | null;
  createdAt: string; // ISO Timestamp — NOT NULL en el schema
  updatedAt: string; // ISO Timestamp — NOT NULL en el schema (fn_update_timestamp)

  // ── Último Movimiento (Campos Escalares del Historial) ──
  ultimoMovimiento: string | null; // ISO Timestamp
  ultimoComentario: string | null;
  ultimoEstadoCodigo: string | null;

  // ── Métricas y Conteos Computados ──
  adjuntosTotal: number;
  materialesTotal: number;
  costoTotalMateriales: number;
  costosAdicionalesTotal?: number;
  costoTotalAdicionales: number;
  costoTotalOrden?: number;
  observacionesTotal: number;
  rechazosCalidad: number;
  rechazosChecklist: number;

  // ── Asignación y Trazabilidad de Usuarios ──
  tipoAsignacion: 'INDIVIDUAL' | 'SIN_ASIGNAR';
  idUsuarioAsignado?: string | null;
  asignadoUsername: string | null;
  asignadoNombre: string | null;
  idUsuarioAsignacion?: string | null;
  nombreAsignador?: string | null;
  idUsuarioCompletacion?: string | null;
  completadorUsername?: string | null;
  nombreCompletador?: string | null;
  idUsuarioCreador?: string;
  creadorUsername?: string | null;
  creadorNombre?: string | null;
  personalAsignadoTotal?: number;
  personalAsignado?: TrabajadorAsignado[];

  // ── Checklist / Inspección de Preparación Vigente ──
  idInspeccion?: string | null;
  checklistAprobado?: boolean | null;
  observacionesChecklist?: string | null;

  // ── Control de Calidad Vigente ──
  idControl?: string | null;
  calidadAprobada?: boolean | null;
  comentariosCalidad?: string | null;

  // ── Calificación / Encuesta de Satisfacción ──
  idEncuesta?: string | null;
  calificacionSatisfaccion: number | null;
  comentariosSatisfaccion?: string | null;
  encuestaCompletada?: boolean;

  // ── Corte de Servicio Vinculado ──
  idCorte?: string | null;
  tipoCorte?: string | null;
  sectorAfectado?: string | null;
  corteFechaInicio?: string | null;
  corteFechaFinEstimada?: string | null;
  corteFechaRestablecido?: string | null;
  corteNotificado?: boolean | null;

  // ── Orden Padre (Jerarquía) ──
  idOrdenPadre?: string | null;
  codigoOrdenPadre?: string | null;

  // ── Cliente ──
  idCliente: string | null;

  // ── Timeline Completo (Historial Completo de Cambios de Estado) ──
  historial: HitoHistorialTimeline[] | null;
}

export interface OrdenTrabajoVistaCliente {
  // ── Identificación de la OT ──
  idOrdenTrabajo: string; // UUID — de orden_trabajo
  tipoOrden: string; // De solicitud_orden_trabajo: 'INSPECCION' | 'INSTALACION'
  codigoOrden: string; // Ej: OT-2026-0000001
  numeroSecuencial: number;
  origen?: string;
  origenLabel?: string;
  idEntidadOrigen?: string | null;
  codigoEntidadOrigen?: string | null;
  claveCatastral?: string | null;

  // ── Detalles y Descripciones ──
  tipoTrabajo: string; // De cat trabajo.nombre
  departamentoEjecutor: string;
  descripcion: string; // COALESCE(ot.descripcion, ot.metadata->>'descripcion', '')
  descripcionFinalizacion?: string | null;
  metadata?: Record<string, any> | null;

  // ── Estado y Progreso en UI ──
  estadoCodigo: string; // Código interno del estado (NOTIFICADA, EN_PROCESO, etc.)
  estadoLabel: string; // Nombre legible del estado
  estadoDescripcion: string | null;
  progresoPct: number; // 0–100 para barra de progreso. -1 = CANCELADA

  // ── SLA y Gestión de Tiempos ──
  prioridad: string;
  slaHoras: number;
  escalaSupervisor?: boolean;
  motivoEscalamiento?: string | null;
  cumpleSla: boolean;
  slaVencido?: boolean;
  horasTotalesProceso?: number;
  horasRestantesSla?: number;
  fechaCreacion: string; // ISO Timestamp
  fechaAsignacion: string | null;
  fechaInicioCampo: string | null;
  fechaCompletada: string | null;
  createdAt?: string;
  updatedAt?: string;
  diasEnProceso: number;
  fechaCreacionEs: string; // Ej: "06 de junio, 2026"

  // ── Ubicación Geográfica ──
  direccionTrabajo: string | null;
  ubicacionDetalles: string | null;
  latitud: number | null; // ST_Y(geom_punto)
  longitud: number | null; // ST_X(geom_punto)

  // ── Datos del Ejecutor Técnico ──
  tipoAsignacion: 'TECNICO_INDIVIDUAL' | 'PENDIENTE_ASIGNACION';
  idUsuarioAsignado?: string | null;
  tecnicoUsername: string | null;
  tecnicoNombre: string | null;
  idUsuarioCompletacion?: string | null;
  completadorNombre?: string | null;
  personalAsignado?: TrabajadorAsignado[];

  // ── Última Actualización del Portal ──
  ultimaActualizacion: string | null; // ISO Timestamp del último historial
  ultimoComentarioTecnico: string | null; // descripcion_cambio del último historial

  // ── Evidencias de Campo ──
  totalFotosEvidencia: number;
  fotosEvidencia: FotoEvidenciaCliente[]; // COALESCE → nunca null, puede ser []

  // ── Conteos y Costos Resumidos ──
  observacionesTotal?: number;
  materialesTotal?: number;
  costoTotalMateriales?: number;
  costoTotalAdicionales?: number;
  costoTotalOrden?: number;

  // ── Validaciones y Filtros Internos de Calidad / Seguridad ──
  checklistAprobado: boolean | null; // inspeccion_preparacion.pasa_revision
  observacionesChecklist?: string | null;
  rechazosChecklist?: number;
  trabajoAprobadoCalidad: boolean | null; // control_calidad.trabajo_aprobado
  comentariosCalidad: string | null; // control_calidad.comentarios
  rechazosCalidad?: number;

  // ── Feedback (Satisfacción del Usuario) ──
  calificacionSatisfaccion: number | null; // 1–5
  comentariosEncuesta: string | null;
  encuestaCompletada: boolean; // TRUE si existe registro en encuesta_satisfaccion

  // ── Afectaciones Vinculadas (Corte de Agua) ──
  tipoCorte: string | null; // 'PROGRAMADO' | 'EMERGENCIA'
  sectorAfectado: string | null;
  corteInicio: string | null; // ISO Timestamp
  corteFinEstimado: string | null; // ISO Timestamp
  fechaRestablecido: string | null; // ISO Timestamp
  corteNotificado: boolean | null;

  // ── Orden Padre (Jerarquía) ──
  idOrdenPadre?: string | null;
  codigoOrdenPadre?: string | null;

  // ── Cliente Vinculado ──
  idCliente: string | null; // ot.id_cliente

  // ── Stepper / Timeline Completo para el Portal del Cliente ──
  historialEstados: HitoHistorialTimeline[] | null; // null si aún no hay historial
}

export interface WorkOrderListItem {
  workOrderId: string;
  orderCode: string;
  sequentialNumber?: number;
  version?: number;
  origin: string;
  originLabel?: string;
  originEntityId?: string | null;
  originEntityCode?: string | null;
  workTypeId: number;
  workTypeName: string;
  priorityId: number;
  clientId: string | null;
  clientName: string;
  personType: string;
  status: string;
  statusLabel?: string;
  creationDate: string;
  assignationDate: string | null;
  fieldStartDate?: string | null;
  completionDate: string | null;
  createdAt?: string;
  updatedAt?: string;
  description: string | null;
  finalizationDescription?: string | null;
  location: string;
  locationDetails?: string | null;
  cadastralKey: string | null;
  coordinates: string | null;
  escalatedToSupervisor?: boolean;
  escalationReason?: string | null;
  slaHours?: number;
  slaRemainingHours?: number;
  slaExpired?: boolean;
  parentOrderId?: string | null;
  createdUserId: string;
  assignedUserId: string | null;
  assignedUsername: string | null;
  assignedNames: string | null;
  completedUserId: string | null;
  completedUsername: string | null;
  completedNames: string | null;
  metadata: Record<string, any> | null;
  isDeleted: boolean;
  departmentId?: number;
  departmentName?: string;
  priorityLevel?: string;
}
