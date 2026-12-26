import {
  CrewActiveAssignmentResponse,
  CrewCatalogItemResponse,
  CrewKpiResponse,
  CrewMemberResponse,
  CrewResourceResponse,
  CrewRoleCatalogItemResponse,
  CrewScheduleConflictResponse,
  CrewSpecialtyResponse,
  CrewSuggestionResponse,
  CrewSummaryResponse,
  CrewUnavailabilityResponse,
  CrewZoneResponse,
  UnifiedOrderAssignmentResponse,
} from '../../../../domain/schemas/dto/response/crew.response';
import type {
  CrewActiveAssignmentSqlRow,
  CrewCatalogSqlRow,
  CrewKpiSqlRow,
  CrewMemberJsonSqlRow,
  CrewResourceSqlRow,
  CrewRoleCatalogSqlRow,
  CrewScheduleConflictSqlRow,
  CrewSpecialtyJsonSqlRow,
  CrewSuggestionSqlRow,
  CrewSummarySqlRow,
  CrewUnavailabilitySqlRow,
  CrewZoneJsonSqlRow,
  UnifiedOrderAssignmentSqlRow,
} from '../../../interfaces/sql/crew.sql.response';

/**
 * Pure Infrastructure Adapter (SRP):
 * Safely converts PostgreSQL rows (including NUMERIC strings & JSONB arrays)
 * into strongly-typed domain response classes with zero `any`.
 */
export class PostgresqlCrewAdapter {
  private static toNumber(
    value: number | string | null | undefined,
    fallback = 0,
  ): number {
    if (typeof value === 'number') {
      return Number.isFinite(value) ? value : fallback;
    }
    if (typeof value === 'string' && value.trim() !== '') {
      const parsed = Number(value);
      return Number.isFinite(parsed) ? parsed : fallback;
    }
    return fallback;
  }

  private static toNullableNumber(
    value: number | string | null | undefined,
  ): number | null {
    if (value === null || value === undefined || value === '') {
      return null;
    }
    const parsed = typeof value === 'number' ? value : Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }

  private static toIsoString(value: Date | string): string {
    return value instanceof Date ? value.toISOString() : String(value);
  }

  private static toNullableIsoString(
    value: Date | string | null | undefined,
  ): string | null {
    if (value === null || value === undefined) {
      return null;
    }
    return value instanceof Date ? value.toISOString() : String(value);
  }

  private static parseJsonArray<T>(
    raw: readonly T[] | string | null | undefined,
  ): T[] {
    if (!raw) return [];
    if (typeof raw === 'string') {
      try {
        const parsed: unknown = JSON.parse(raw);
        return Array.isArray(parsed) ? (parsed as T[]) : [];
      } catch {
        return [];
      }
    }
    return [...raw];
  }

  static toMemberList(
    raw: readonly CrewMemberJsonSqlRow[] | string | null | undefined,
  ): CrewMemberResponse[] {
    return this.parseJsonArray<CrewMemberJsonSqlRow>(raw).map(
      (m) =>
        new CrewMemberResponse({
          memberId: m.id_miembro ?? m.id_trabajador,
          workerId: m.id_trabajador,
          username: m.username,
          fullName: m.nombre,
          idCard: m.cedula ?? null,
          phone: m.telefono ?? null,
          roleId: this.toNumber(m.id_rol),
          roleName: m.rol_nombre ?? m.rol ?? null,
          isLeader: Boolean(m.es_lider),
          isTitular: m.es_titular !== false,
          startDate: m.fecha_inicio ?? null,
        }),
    );
  }

  static toSummaryResponse(row: CrewSummarySqlRow): CrewSummaryResponse {
    const specialties = this.parseJsonArray<CrewSpecialtyJsonSqlRow>(
      row.especialidades,
    ).map(
      (s) =>
        new CrewSpecialtyResponse({
          workTypeId: this.toNumber(s.id_tipo_trabajo),
          workTypeName: s.nombre,
          priorityLevel: this.toNumber(s.nivel_prioridad, 1),
        }),
    );

    const zones = this.parseJsonArray<CrewZoneJsonSqlRow>(row.zonas).map(
      (z) =>
        new CrewZoneResponse({
          crewZoneId: z.id_cuadrilla_zona,
          zoneId: z.zona_id != null ? this.toNumber(z.zona_id) : null,
          zoneName: z.zona_nombre ?? null,
          hydrometricSectorId:
            z.id_sector_hidrometrico != null
              ? this.toNumber(z.id_sector_hidrometrico)
              : null,
          sectorName: z.sector_nombre ?? null,
          isPrimary: Boolean(z.es_principal),
        }),
    );

    return new CrewSummaryResponse({
      crewId: row.id_cuadrilla,
      code: row.codigo_cuadrilla,
      name: row.nombre,
      description: row.descripcion ?? null,
      crewTypeCode: row.codigo_tipo_cuadrilla,
      crewTypeName: row.tipo_cuadrilla_nombre,
      departmentId: this.toNumber(row.id_departamento),
      departmentName: row.departamento_nombre,
      statusCode: row.codigo_estado,
      statusName: row.estado_nombre,
      allowsAssignment: Boolean(row.permite_asignar),
      statusColor: row.estado_color,
      shiftCode: row.codigo_turno,
      shiftName: row.turno_nombre,
      leaderId: row.id_lider ?? null,
      leaderName: row.lider_nombre ?? null,
      supervisorId: row.id_supervisor ?? null,
      supervisorName: row.supervisor_nombre ?? null,
      maxWorkOrdersCapacity: this.toNumber(row.capacidad_maxima_ot, 5),
      minMembers: this.toNumber(row.minimo_integrantes, 1),
      maxMembers: this.toNumber(row.maximo_integrantes, 8),
      isTemporary: Boolean(row.es_temporal),
      validFrom: this.toIsoString(row.vigente_desde),
      validUntil: this.toNullableIsoString(row.vigente_hasta),
      vehiclePlate: row.vehiculo_placa ?? null,
      vehicleDescription: row.vehiculo_descripcion ?? null,
      radioFrequency: row.radio_frecuencia ?? null,
      contactPhone: row.telefono_contacto ?? null,
      colorHex: row.color_hex,
      latitude: this.toNullableNumber(row.latitud),
      longitude: this.toNullableNumber(row.longitud),
      lastGpsUpdate: this.toNullableIsoString(row.ultima_actualizacion_gps),
      active: Boolean(row.activo),
      totalMembers: this.toNumber(row.total_integrantes),
      members: this.toMemberList(row.miembros),
      specialties,
      zones,
      activeWorkOrders: this.toNumber(row.ot_activas),
      availableCapacity: this.toNumber(row.capacidad_disponible),
      occupancyPercentage: this.toNumber(row.porcentaje_ocupacion),
      createdAt: this.toIsoString(row.created_at),
      updatedAt: this.toIsoString(row.updated_at),
    });
  }

  static toResourceResponse(row: CrewResourceSqlRow): CrewResourceResponse {
    return new CrewResourceResponse({
      resourceId: row.id_recurso,
      crewId: row.id_cuadrilla,
      resourceType: row.tipo_recurso,
      assetCode: row.codigo_activo ?? null,
      name: row.nombre,
      description: row.descripcion ?? null,
      quantity: this.toNumber(row.cantidad, 1),
      operationalStatus: row.estado_operativo,
      assignedAt: this.toIsoString(row.fecha_asignacion),
      active: Boolean(row.activo),
    });
  }

  static toUnavailabilityResponse(
    row: CrewUnavailabilitySqlRow,
  ): CrewUnavailabilityResponse {
    return new CrewUnavailabilityResponse({
      unavailabilityId: row.id_novedad,
      crewId: row.id_cuadrilla,
      unavailabilityType: row.tipo_novedad,
      startAt: this.toIsoString(row.fecha_inicio),
      endAt: this.toIsoString(row.fecha_fin),
      reason: row.motivo,
      blocksDispatch: Boolean(row.bloquea_despacho),
      createdAt: this.toIsoString(row.created_at),
    });
  }

  static toCatalogItemResponse(
    row: CrewCatalogSqlRow,
  ): CrewCatalogItemResponse {
    return new CrewCatalogItemResponse({
      code: row.codigo,
      name: row.nombre,
      description: row.descripcion ?? null,
      colorHex: row.color_hex ?? null,
      allowsAssignment: row.permite_asignar,
      startTime: row.hora_inicio ?? null,
      endTime: row.hora_fin ?? null,
      isOnCall: row.es_guardia,
    });
  }

  static toRoleCatalogItemResponse(
    row: CrewRoleCatalogSqlRow,
  ): CrewRoleCatalogItemResponse {
    return new CrewRoleCatalogItemResponse({
      roleId: this.toNumber(row.id_rol),
      name: row.nombre,
      description: row.descripcion ?? null,
    });
  }

  static toKpiResponse(row: CrewKpiSqlRow): CrewKpiResponse {
    return new CrewKpiResponse({
      crewId: row.id_cuadrilla,
      code: row.codigo_cuadrilla,
      name: row.nombre,
      departmentName: row.departamento,
      statusCode: row.codigo_estado,
      maxWorkOrdersCapacity: this.toNumber(row.capacidad_maxima_ot, 5),
      activeWorkOrders: this.toNumber(row.ot_activas),
      overdueActiveWorkOrders: this.toNumber(row.ot_activas_sla_vencido),
      completedLast30Days: this.toNumber(row.ot_completadas_30d),
      reassignedLast30Days: this.toNumber(row.ot_reasignadas_30d),
      avgExecutionHoursLast30Days: this.toNullableNumber(
        row.promedio_horas_ejecucion_30d,
      ),
      slaCompliancePctLast30Days: this.toNullableNumber(
        row.porcentaje_cumplimiento_sla_30d,
      ),
    });
  }

  static toActiveAssignmentResponse(
    row: CrewActiveAssignmentSqlRow,
  ): CrewActiveAssignmentResponse {
    return new CrewActiveAssignmentResponse({
      assignmentId: row.id_asignacion_cuadrilla,
      workOrderId: row.id_orden_trabajo,
      workOrderCode: row.codigo_orden,
      workOrderStatus: row.estado_ot,
      workOrderStatusName: row.estado_ot_nombre,
      workTypeName: row.tipo_trabajo,
      priorityLevel: row.prioridad,
      slaHours: this.toNumber(row.sla_horas),
      cadastralKey: row.clave_catastral ?? null,
      address: row.direccion,
      crewId: row.id_cuadrilla,
      crewCode: row.codigo_cuadrilla,
      crewName: row.cuadrilla_nombre,
      crewTypeCode: row.codigo_tipo_cuadrilla,
      assignmentStatus: row.estado_asignacion,
      isPrimaryCrew: Boolean(row.es_cuadrilla_principal),
      assignedAt: this.toIsoString(row.fecha_asignacion),
      scheduledStartAt: this.toNullableIsoString(row.fecha_programada_inicio),
      scheduledEndAt: this.toNullableIsoString(row.fecha_programada_fin),
      acceptedAt: this.toNullableIsoString(row.fecha_aceptacion),
      enRouteAt: this.toNullableIsoString(row.fecha_en_camino),
      arrivedAt: this.toNullableIsoString(row.fecha_llegada_sitio),
      leaderName: row.lider_nombre ?? null,
      assignedMembersCount: this.toNumber(row.total_miembros_asignados),
      membersSnapshot: this.toMemberList(row.snapshot_miembros),
      latitude: this.toNullableNumber(row.latitud),
      longitude: this.toNullableNumber(row.longitud),
    });
  }

  static toSuggestionResponse(
    row: CrewSuggestionSqlRow,
  ): CrewSuggestionResponse {
    return new CrewSuggestionResponse({
      crewId: row.id_cuadrilla,
      code: row.codigo_cuadrilla,
      name: row.nombre,
      statusCode: row.codigo_estado,
      leaderName: row.lider_nombre,
      totalMembers: this.toNumber(row.total_integrantes),
      activeWorkOrders: this.toNumber(row.ot_activas),
      maxWorkOrdersCapacity: this.toNumber(row.capacidad_maxima_ot, 5),
      distanceMeters: this.toNullableNumber(row.distancia_metros),
      matchesDepartment: Boolean(row.coincide_depto),
      matchesSpecialty: Boolean(row.coincide_especialidad),
      dispatchScore: this.toNumber(row.puntaje_despacho),
    });
  }

  static toScheduleConflictResponse(
    row: CrewScheduleConflictSqlRow,
  ): CrewScheduleConflictResponse {
    return new CrewScheduleConflictResponse({
      conflictType: row.tipo_conflicto,
      referenceId: row.referencia_id,
      referenceLabel: row.referencia_label,
      startAt: this.toIsoString(row.fecha_inicio),
      endAt: this.toIsoString(row.fecha_fin),
    });
  }

  static toUnifiedOrderAssignmentResponse(
    row: UnifiedOrderAssignmentSqlRow,
  ): UnifiedOrderAssignmentResponse {
    return new UnifiedOrderAssignmentResponse({
      workOrderId: row.id_orden_trabajo,
      workOrderCode: row.codigo_orden,
      workOrderStatus: row.estado,
      assignedCrewId: row.id_cuadrilla_asignada ?? null,
      crewCode: row.codigo_cuadrilla ?? null,
      crewName: row.cuadrilla_nombre ?? null,
      responsibleUserId: row.id_responsable ?? null,
      responsibleName: row.responsable_nombre ?? null,
      totalPersonnel: this.toNumber(row.total_personal),
      crewPersonnelCount: this.toNumber(row.personal_de_cuadrilla),
      reinforcementPersonnelCount: this.toNumber(row.personal_refuerzo),
      individualPersonnelCount: this.toNumber(row.personal_individual),
      assignmentMode: row.modo_asignacion,
      supportCrewsCount: this.toNumber(row.total_cuadrillas_apoyo),
      assignedAt: this.toNullableIsoString(row.fecha_asignacion),
      acceptedAt: this.toNullableIsoString(row.fecha_aceptacion),
      enRouteAt: this.toNullableIsoString(row.fecha_en_camino),
      arrivedAt: this.toNullableIsoString(row.fecha_llegada_sitio),
      finishedAt: this.toNullableIsoString(row.fecha_fin_asignacion),
      acceptanceMinutes: this.toNullableNumber(row.minutos_aceptacion),
      travelMinutes: this.toNullableNumber(row.minutos_traslado),
      onSiteHours: this.toNullableNumber(row.horas_en_sitio),
      estimatedManHours: this.toNullableNumber(row.horas_hombre_estimadas),
    });
  }
}
