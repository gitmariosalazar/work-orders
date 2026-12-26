import type {
  AssignmentMode,
  CrewAssignmentStatusCode,
  CrewResourceOperationalStatus,
  CrewResourceType,
  CrewShiftCode,
  CrewStatusCode,
  CrewTypeCode,
  CrewUnavailabilityType,
} from '../../../domain/enums/crew.enums';

export interface CrewMemberJsonSqlRow {
  readonly id_miembro?: string;
  readonly id_trabajador: string;
  readonly username: string;
  readonly nombre: string;
  readonly cedula?: string | null;
  readonly telefono?: string | null;
  readonly id_rol: number;
  readonly rol_nombre?: string | null;
  readonly rol?: string | null;
  readonly es_lider: boolean;
  readonly es_titular: boolean;
  readonly fecha_inicio?: string | null;
}

export interface CrewSpecialtyJsonSqlRow {
  readonly id_tipo_trabajo: number;
  readonly nombre: string;
  readonly nivel_prioridad: number;
}

export interface CrewZoneJsonSqlRow {
  readonly id_cuadrilla_zona: string;
  readonly zona_id: number | null;
  readonly zona_nombre: string | null;
  readonly id_sector_hidrometrico: number | null;
  readonly sector_nombre: string | null;
  readonly es_principal: boolean;
}

export interface CrewSummarySqlRow {
  readonly id_cuadrilla: string;
  readonly codigo_cuadrilla: string;
  readonly nombre: string;
  readonly descripcion: string | null;
  readonly codigo_tipo_cuadrilla: CrewTypeCode;
  readonly tipo_cuadrilla_nombre: string;
  readonly id_departamento: number;
  readonly departamento_nombre: string;
  readonly codigo_estado: CrewStatusCode;
  readonly estado_nombre: string;
  readonly permite_asignar: boolean;
  readonly estado_color: string;
  readonly codigo_turno: CrewShiftCode;
  readonly turno_nombre: string;
  readonly id_lider: string | null;
  readonly lider_nombre: string | null;
  readonly id_supervisor: string | null;
  readonly supervisor_nombre: string | null;
  readonly capacidad_maxima_ot: number;
  readonly minimo_integrantes: number;
  readonly maximo_integrantes: number;
  readonly es_temporal: boolean;
  readonly vigente_desde: Date | string;
  readonly vigente_hasta: Date | string | null;
  readonly vehiculo_placa: string | null;
  readonly vehiculo_descripcion: string | null;
  readonly radio_frecuencia: string | null;
  readonly telefono_contacto: string | null;
  readonly color_hex: string;
  readonly latitud: number | string | null;
  readonly longitud: number | string | null;
  readonly ultima_actualizacion_gps: Date | string | null;
  readonly activo: boolean;
  readonly total_integrantes: number | string;
  readonly miembros: readonly CrewMemberJsonSqlRow[] | string | null;
  readonly especialidades: readonly CrewSpecialtyJsonSqlRow[] | string | null;
  readonly zonas: readonly CrewZoneJsonSqlRow[] | string | null;
  readonly ot_activas: number | string;
  readonly capacidad_disponible: number | string;
  readonly porcentaje_ocupacion: number | string;
  readonly created_at: Date | string;
  readonly updated_at: Date | string;
}

export interface CrewResourceSqlRow {
  readonly id_recurso: string;
  readonly id_cuadrilla: string;
  readonly tipo_recurso: CrewResourceType;
  readonly codigo_activo: string | null;
  readonly nombre: string;
  readonly descripcion: string | null;
  readonly cantidad: number | string;
  readonly estado_operativo: CrewResourceOperationalStatus;
  readonly fecha_asignacion: Date | string;
  readonly activo: boolean;
}

export interface CrewUnavailabilitySqlRow {
  readonly id_novedad: string;
  readonly id_cuadrilla: string;
  readonly tipo_novedad: CrewUnavailabilityType;
  readonly fecha_inicio: Date | string;
  readonly fecha_fin: Date | string;
  readonly motivo: string;
  readonly bloquea_despacho: boolean;
  readonly created_at: Date | string;
}

export interface CrewCatalogSqlRow {
  readonly codigo: string;
  readonly nombre: string;
  readonly descripcion?: string | null;
  readonly color_hex?: string | null;
  readonly permite_asignar?: boolean;
  readonly hora_inicio?: string | null;
  readonly hora_fin?: string | null;
  readonly es_guardia?: boolean;
}

export interface CrewRoleCatalogSqlRow {
  readonly id_rol: number;
  readonly nombre: string;
  readonly descripcion: string | null;
}

export interface CrewKpiSqlRow {
  readonly id_cuadrilla: string;
  readonly codigo_cuadrilla: string;
  readonly nombre: string;
  readonly departamento: string;
  readonly codigo_estado: CrewStatusCode;
  readonly capacidad_maxima_ot: number | string;
  readonly ot_activas: number | string;
  readonly ot_activas_sla_vencido: number | string;
  readonly ot_completadas_30d: number | string;
  readonly ot_reasignadas_30d: number | string;
  readonly promedio_horas_ejecucion_30d: number | string | null;
  readonly porcentaje_cumplimiento_sla_30d: number | string | null;
}

export interface CrewActiveAssignmentSqlRow {
  readonly id_asignacion_cuadrilla: string;
  readonly id_orden_trabajo: string;
  readonly codigo_orden: string;
  readonly estado_ot: string;
  readonly estado_ot_nombre: string;
  readonly tipo_trabajo: string;
  readonly prioridad: string;
  readonly sla_horas: number | string;
  readonly clave_catastral: string | null;
  readonly direccion: string;
  readonly id_cuadrilla: string;
  readonly codigo_cuadrilla: string;
  readonly cuadrilla_nombre: string;
  readonly codigo_tipo_cuadrilla: CrewTypeCode;
  readonly estado_asignacion: CrewAssignmentStatusCode;
  readonly es_cuadrilla_principal: boolean;
  readonly fecha_asignacion: Date | string;
  readonly fecha_programada_inicio: Date | string | null;
  readonly fecha_programada_fin: Date | string | null;
  readonly fecha_aceptacion: Date | string | null;
  readonly fecha_en_camino: Date | string | null;
  readonly fecha_llegada_sitio: Date | string | null;
  readonly lider_nombre: string | null;
  readonly total_miembros_asignados: number | string;
  readonly snapshot_miembros: readonly CrewMemberJsonSqlRow[] | string | null;
  readonly latitud: number | string | null;
  readonly longitud: number | string | null;
}

export interface CrewSuggestionSqlRow {
  readonly id_cuadrilla: string;
  readonly codigo_cuadrilla: string;
  readonly nombre: string;
  readonly codigo_estado: CrewStatusCode;
  readonly lider_nombre: string;
  readonly total_integrantes: number | string;
  readonly ot_activas: number | string;
  readonly capacidad_maxima_ot: number | string;
  readonly distancia_metros: number | string | null;
  readonly coincide_depto: boolean;
  readonly coincide_especialidad: boolean;
  readonly puntaje_despacho: number | string;
}

export interface CrewScheduleConflictSqlRow {
  readonly tipo_conflicto: 'OT_PROGRAMADA' | 'NOVEDAD_BLOQUEO';
  readonly referencia_id: string;
  readonly referencia_label: string;
  readonly fecha_inicio: Date | string;
  readonly fecha_fin: Date | string;
}

export interface UnifiedOrderAssignmentSqlRow {
  readonly id_orden_trabajo: string;
  readonly codigo_orden: string;
  readonly estado: string;
  readonly id_cuadrilla_asignada: string | null;
  readonly codigo_cuadrilla: string | null;
  readonly cuadrilla_nombre: string | null;
  readonly id_responsable: string | null;
  readonly responsable_nombre: string | null;
  readonly total_personal: number | string;
  readonly personal_de_cuadrilla: number | string;
  readonly personal_refuerzo: number | string;
  readonly personal_individual: number | string;
  readonly modo_asignacion: AssignmentMode;
  readonly total_cuadrillas_apoyo: number | string;
  readonly fecha_asignacion: Date | string | null;
  readonly fecha_aceptacion: Date | string | null;
  readonly fecha_en_camino: Date | string | null;
  readonly fecha_llegada_sitio: Date | string | null;
  readonly fecha_fin_asignacion: Date | string | null;
  readonly minutos_aceptacion: number | string | null;
  readonly minutos_traslado: number | string | null;
  readonly horas_en_sitio: number | string | null;
  readonly horas_hombre_estimadas: number | string | null;
}
