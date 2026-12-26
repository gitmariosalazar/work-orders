import { Injectable } from '@nestjs/common';
import { RpcException } from '@nestjs/microservices';
import { statusCode } from '../../../../../../settings/environments/status-code';
import {
  DatabaseAbstract,
  IDatabaseClient,
} from '../../../../../../shared/connections/database/abstract/abstract.database';
import type { InterfaceCrewRepository } from '../../../../domain/contracts/crew.interface.repository';
import { CrewDispatchPolicy } from '../../../../domain/policies/crew-dispatch.policy';
import type { CrewAssignmentStatusCode } from '../../../../domain/enums/crew.enums';
import type { CrewModel } from '../../../../domain/schemas/models/crew.model';
import type {
  FindCrewsFilterRequest,
  UpdateCrewLocationRequest,
  UpdateCrewRequest,
  UpdateCrewStatusRequest,
} from '../../../../domain/schemas/dto/request/update-crew.request';
import type {
  AddCrewMemberRequest,
  AddCrewResourceRequest,
  CreateCrewUnavailabilityRequest,
  RemoveCrewMemberRequest,
  RemoveCrewResourceRequest,
  SyncCrewSpecialtiesRequest,
  SyncCrewZonesRequest,
} from '../../../../domain/schemas/dto/request/manage-crew-member.request';
import type {
  AssignCrewToOrderRequest,
  CheckCrewScheduleConflictRequest,
  SyncPendingOrdersMembersRequest,
  UnassignCrewFromOrderRequest,
  UpdateCrewAssignmentStatusRequest,
} from '../../../../domain/schemas/dto/request/dispatch-crew.request';
import {
  CrewActiveAssignmentResponse,
  CrewCatalogsResponse,
  CrewDetailResponse,
  CrewDispatchResultResponse,
  CrewKpiResponse,
  CrewResourceResponse,
  CrewScheduleConflictResponse,
  CrewSuggestionResponse,
  CrewSummaryResponse,
  CrewUnavailabilityResponse,
  SyncPendingOrdersResultResponse,
  UnifiedOrderAssignmentResponse,
} from '../../../../domain/schemas/dto/response/crew.response';
import type {
  CrewActiveAssignmentSqlRow,
  CrewCatalogSqlRow,
  CrewKpiSqlRow,
  CrewResourceSqlRow,
  CrewRoleCatalogSqlRow,
  CrewScheduleConflictSqlRow,
  CrewSuggestionSqlRow,
  CrewSummarySqlRow,
  CrewUnavailabilitySqlRow,
  UnifiedOrderAssignmentSqlRow,
} from '../../../interfaces/sql/crew.sql.response';
import { PostgresqlCrewAdapter } from '../adapters/postgresql.crew.adapter';

interface PgErrorShape {
  readonly code?: string;
  readonly constraint?: string;
  readonly message?: string;
}

@Injectable()
export class PostgresqlCrewPersistence implements InterfaceCrewRepository {
  constructor(private readonly databaseService: DatabaseAbstract) {}

  async getCatalogs(): Promise<CrewCatalogsResponse> {
    const [
      statuses,
      types,
      shifts,
      assignmentStatuses,
      reassignmentReasons,
      workerRoles,
    ] = await Promise.all([
      this.databaseService.query<CrewCatalogSqlRow>(
        `SELECT codigo, nombre, descripcion, color_hex, permite_asignar
         FROM work_orders.cat_estado_cuadrilla
         WHERE activo = TRUE
         ORDER BY orden_visual ASC, nombre ASC;`,
      ),
      this.databaseService.query<CrewCatalogSqlRow>(
        `SELECT codigo, nombre, descripcion, color_hex
         FROM work_orders.cat_tipo_cuadrilla
         WHERE activo = TRUE
         ORDER BY nombre ASC;`,
      ),
      this.databaseService.query<CrewCatalogSqlRow>(
        `SELECT codigo, nombre, hora_inicio::text, hora_fin::text, es_guardia
         FROM work_orders.cat_turno_cuadrilla
         WHERE activo = TRUE
         ORDER BY hora_inicio ASC;`,
      ),
      this.databaseService.query<CrewCatalogSqlRow>(
        `SELECT codigo, nombre, descripcion
         FROM work_orders.cat_estado_asignacion_cuadrilla
         WHERE activo = TRUE
         ORDER BY codigo ASC;`,
      ),
      this.databaseService.query<CrewCatalogSqlRow>(
        `SELECT codigo, nombre, descripcion
         FROM work_orders.cat_motivo_reasignacion
         WHERE activo = TRUE
         ORDER BY nombre ASC;`,
      ),
      this.databaseService.query<CrewRoleCatalogSqlRow>(
        `SELECT id_rol, nombre, descripcion
         FROM work_orders.rol_trabajador
         ORDER BY id_rol ASC;`,
      ),
    ]);

    return new CrewCatalogsResponse({
      statuses: statuses.map((r) =>
        PostgresqlCrewAdapter.toCatalogItemResponse(r),
      ),
      types: types.map((r) => PostgresqlCrewAdapter.toCatalogItemResponse(r)),
      shifts: shifts.map((r) => PostgresqlCrewAdapter.toCatalogItemResponse(r)),
      assignmentStatuses: assignmentStatuses.map((r) =>
        PostgresqlCrewAdapter.toCatalogItemResponse(r),
      ),
      reassignmentReasons: reassignmentReasons.map((r) =>
        PostgresqlCrewAdapter.toCatalogItemResponse(r),
      ),
      workerRoles: workerRoles.map((r) =>
        PostgresqlCrewAdapter.toRoleCatalogItemResponse(r),
      ),
    });
  }

  async createCrew(model: CrewModel): Promise<CrewDetailResponse> {
    try {
      const crewId = await this.databaseService.transaction<string>(
        async (client) => {
          const inserted = await client.query<{ id_cuadrilla: string }>(
            `INSERT INTO work_orders.cuadrilla (
               codigo_cuadrilla,
               nombre,
               descripcion,
               codigo_tipo_cuadrilla,
               id_departamento,
               codigo_estado,
               codigo_turno,
               id_supervisor,
               capacidad_maxima_ot,
               minimo_integrantes,
               maximo_integrantes,
               es_temporal,
               vigente_desde,
               vigente_hasta,
               vehiculo_placa,
               vehiculo_descripcion,
               radio_frecuencia,
               telefono_contacto,
               color_hex,
               ubicacion_actual,
               ultima_actualizacion_gps,
               metadata,
               created_by
             )
             VALUES (
               $1, $2, $3, $4, $5, $6, $7, $8::uuid,
               $9, $10, $11, $12, $13, $14,
               $15, $16, $17, $18, $19,
               CASE
                 WHEN $20::double precision IS NULL OR $21::double precision IS NULL THEN NULL
                 ELSE public.ST_SetSRID(public.ST_MakePoint($21, $20), 4326)
               END,
               CASE
                 WHEN $20::double precision IS NULL OR $21::double precision IS NULL THEN NULL
                 ELSE NOW()
               END,
               COALESCE($22::jsonb, '{}'::jsonb),
               $23::uuid
             )
             RETURNING id_cuadrilla::text AS id_cuadrilla;`,
            [
              model.getCode(),
              model.getName(),
              model.getDescription(),
              model.getCrewTypeCode(),
              model.getDepartmentId(),
              model.getStatusCode(),
              model.getShiftCode(),
              model.getSupervisorId(),
              model.getMaxWorkOrdersCapacity(),
              model.getMinMembers(),
              model.getMaxMembers(),
              model.isTemporaryCrew(),
              model.getValidFrom().toISOString(),
              model.getValidUntil()?.toISOString() ?? null,
              model.getVehiclePlate(),
              model.getVehicleDescription(),
              model.getRadioFrequency(),
              model.getContactPhone(),
              model.getColorHex(),
              model.getLatitude(),
              model.getLongitude(),
              JSON.stringify(model.getMetadata()),
              model.getCreatedByUserId(),
            ],
          );

          const newCrewId = inserted[0].id_cuadrilla;

          for (const member of model.getMembers()) {
            await client.query(
              `INSERT INTO work_orders.cuadrilla_miembro (
                 id_cuadrilla, id_trabajador, id_rol, es_lider, es_titular, created_by
               )
               VALUES ($1::uuid, $2::uuid, $3, $4, $5, $6::uuid);`,
              [
                newCrewId,
                member.workerId,
                member.roleId,
                member.isLeader,
                member.isTitular,
                model.getCreatedByUserId(),
              ],
            );
          }

          for (const spec of model.getSpecialties()) {
            await client.query(
              `INSERT INTO work_orders.cuadrilla_especialidad (
                 id_cuadrilla, id_tipo_trabajo, nivel_prioridad, created_by
               )
               VALUES ($1::uuid, $2, $3, $4::uuid)
               ON CONFLICT (id_cuadrilla, id_tipo_trabajo) DO UPDATE
                 SET nivel_prioridad = EXCLUDED.nivel_prioridad;`,
              [
                newCrewId,
                spec.workTypeId,
                spec.priorityLevel,
                model.getCreatedByUserId(),
              ],
            );
          }

          for (const zone of model.getZones()) {
            await client.query(
              `INSERT INTO work_orders.cuadrilla_zona (
                 id_cuadrilla, zona_id, id_sector_hidrometrico, es_principal, created_by
               )
               VALUES ($1::uuid, $2, $3, $4, $5::uuid);`,
              [
                newCrewId,
                zone.zoneId ?? null,
                zone.hydrometricSectorId ?? null,
                zone.isPrimary,
                model.getCreatedByUserId(),
              ],
            );
          }

          for (const resource of model.getResources()) {
            await client.query(
              `INSERT INTO work_orders.cuadrilla_recurso (
                 id_cuadrilla, tipo_recurso, codigo_activo, nombre, descripcion,
                 cantidad, estado_operativo, created_by
               )
               VALUES ($1::uuid, $2, $3, $4, $5, $6, $7, $8::uuid);`,
              [
                newCrewId,
                resource.resourceType,
                resource.assetCode ?? null,
                resource.name,
                resource.description ?? null,
                resource.quantity,
                resource.operationalStatus,
                model.getCreatedByUserId(),
              ],
            );
          }

          return newCrewId;
        },
      );

      const detail = await this.findCrewById(crewId);
      if (!detail) {
        throw new RpcException({
          statusCode: statusCode.INTERNAL_SERVER_ERROR,
          message: 'La cuadrilla fue creada pero no pudo cargarse su detalle.',
        });
      }
      return detail;
    } catch (error: unknown) {
      this.rethrowPgError(error);
    }
  }

  async findAllCrews(
    filter: FindCrewsFilterRequest,
  ): Promise<CrewSummaryResponse[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];
    let idx = 1;

    if (filter.search && filter.search.trim() !== '') {
      conditions.push(
        `(codigo_cuadrilla ILIKE $${idx} OR nombre ILIKE $${idx} OR COALESCE(lider_nombre, '') ILIKE $${idx} OR COALESCE(vehiculo_placa, '') ILIKE $${idx})`,
      );
      params.push(`%${filter.search.trim()}%`);
      idx += 1;
    }

    if (filter.departmentId !== undefined) {
      conditions.push(`id_departamento = $${idx}`);
      params.push(filter.departmentId);
      idx += 1;
    }

    if (filter.crewTypeCode !== undefined) {
      conditions.push(`codigo_tipo_cuadrilla = $${idx}`);
      params.push(filter.crewTypeCode);
      idx += 1;
    }

    if (filter.statusCode !== undefined) {
      conditions.push(`codigo_estado = $${idx}`);
      params.push(filter.statusCode);
      idx += 1;
    }

    if (filter.shiftCode !== undefined) {
      conditions.push(`codigo_turno = $${idx}`);
      params.push(filter.shiftCode);
      idx += 1;
    }

    if (filter.onlyAvailable) {
      conditions.push(`permite_asignar = TRUE AND capacidad_disponible > 0`);
    }

    if (filter.onlyActive !== false) {
      conditions.push(`activo = TRUE`);
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const limitParam = `$${idx}`;
    const offsetParam = `$${idx + 1}`;
    params.push(filter.limit ?? 100, filter.offset ?? 0);

    const rows = await this.databaseService.query<CrewSummarySqlRow>(
      `SELECT *
       FROM work_orders.view_cuadrillas_resumen
       ${whereClause}
       ORDER BY permite_asignar DESC, porcentaje_ocupacion ASC, codigo_cuadrilla ASC
       LIMIT ${limitParam} OFFSET ${offsetParam};`,
      params,
    );

    return rows.map((row) => PostgresqlCrewAdapter.toSummaryResponse(row));
  }

  async findCrewById(crewId: string): Promise<CrewDetailResponse | null> {
    const summaryRows = await this.databaseService.query<CrewSummarySqlRow>(
      `SELECT *
       FROM work_orders.view_cuadrillas_resumen
       WHERE id_cuadrilla = $1::uuid
       LIMIT 1;`,
      [crewId],
    );

    if (summaryRows.length === 0) {
      return null;
    }

    const [resourceRows, unavailabilityRows, assignmentRows] =
      await Promise.all([
        this.databaseService.query<CrewResourceSqlRow>(
          `SELECT id_recurso, id_cuadrilla, tipo_recurso, codigo_activo, nombre,
                  descripcion, cantidad, estado_operativo, fecha_asignacion, activo
           FROM work_orders.cuadrilla_recurso
           WHERE id_cuadrilla = $1::uuid AND is_deleted = FALSE AND activo = TRUE
           ORDER BY tipo_recurso ASC, nombre ASC;`,
          [crewId],
        ),
        this.databaseService.query<CrewUnavailabilitySqlRow>(
          `SELECT id_novedad, id_cuadrilla, tipo_novedad, fecha_inicio, fecha_fin,
                  motivo, bloquea_despacho, created_at
           FROM work_orders.cuadrilla_novedad
           WHERE id_cuadrilla = $1::uuid
             AND is_deleted = FALSE
             AND fecha_fin >= NOW()
           ORDER BY fecha_inicio ASC;`,
          [crewId],
        ),
        this.databaseService.query<CrewActiveAssignmentSqlRow>(
          `SELECT *
           FROM work_orders.view_asignaciones_cuadrilla_activas
           WHERE id_cuadrilla = $1::uuid
           ORDER BY fecha_asignacion DESC;`,
          [crewId],
        ),
      ]);

    return new CrewDetailResponse({
      crew: PostgresqlCrewAdapter.toSummaryResponse(summaryRows[0]),
      resources: resourceRows.map((r) =>
        PostgresqlCrewAdapter.toResourceResponse(r),
      ),
      upcomingUnavailabilities: unavailabilityRows.map((u) =>
        PostgresqlCrewAdapter.toUnavailabilityResponse(u),
      ),
      activeAssignments: assignmentRows.map((a) =>
        PostgresqlCrewAdapter.toActiveAssignmentResponse(a),
      ),
    });
  }

  async updateCrew(
    request: UpdateCrewRequest,
  ): Promise<CrewSummaryResponse | null> {
    try {
      const updated = await this.databaseService.transaction<boolean>(
        async (client) => {
          const setClauses: string[] = [
            'updated_by = $2::uuid',
            'version = version + 1',
            'updated_at = NOW()',
          ];
          const params: unknown[] = [request.crewId, request.updatedByUserId];
          let idx = 3;

          const pushField = (
            column: string,
            value: unknown,
            cast = '',
          ): void => {
            setClauses.push(`${column} = $${idx}${cast}`);
            params.push(value);
            idx += 1;
          };

          if (request.name !== undefined)
            pushField('nombre', request.name.trim());
          if (request.description !== undefined) {
            pushField('descripcion', request.description?.trim() || null);
          }
          if (request.crewTypeCode !== undefined) {
            pushField('codigo_tipo_cuadrilla', request.crewTypeCode);
          }
          if (request.departmentId !== undefined) {
            pushField('id_departamento', request.departmentId);
          }
          if (request.shiftCode !== undefined) {
            pushField('codigo_turno', request.shiftCode);
          }
          if (request.supervisorId !== undefined) {
            pushField(
              'id_supervisor',
              request.supervisorId?.trim() || null,
              '::uuid',
            );
          }
          if (request.maxWorkOrdersCapacity !== undefined) {
            pushField('capacidad_maxima_ot', request.maxWorkOrdersCapacity);
          }
          if (request.minMembers !== undefined) {
            pushField('minimo_integrantes', request.minMembers);
          }
          if (request.maxMembers !== undefined) {
            pushField('maximo_integrantes', request.maxMembers);
          }
          if (request.isTemporary !== undefined) {
            pushField('es_temporal', request.isTemporary);
          }
          if (request.validFrom !== undefined) {
            pushField('vigente_desde', request.validFrom);
          }
          if (request.validUntil !== undefined) {
            pushField('vigente_hasta', request.validUntil);
          }
          if (request.vehiclePlate !== undefined) {
            pushField(
              'vehiculo_placa',
              request.vehiclePlate?.trim().toUpperCase() || null,
            );
          }
          if (request.vehicleDescription !== undefined) {
            pushField(
              'vehiculo_descripcion',
              request.vehicleDescription?.trim() || null,
            );
          }
          if (request.radioFrequency !== undefined) {
            pushField(
              'radio_frecuencia',
              request.radioFrequency?.trim() || null,
            );
          }
          if (request.contactPhone !== undefined) {
            pushField(
              'telefono_contacto',
              request.contactPhone?.trim() || null,
            );
          }
          if (request.colorHex !== undefined) {
            pushField('color_hex', request.colorHex?.trim() || '#0ea5e9');
          }
          if (request.metadata !== undefined) {
            pushField('metadata', JSON.stringify(request.metadata), '::jsonb');
          }
          if (request.active !== undefined) {
            pushField('activo', request.active);
          }

          let versionWhere = '';
          if (request.expectedVersion !== undefined) {
            versionWhere = `AND version = $${idx}`;
            params.push(request.expectedVersion);
          }

          const rows = await client.query<{ id_cuadrilla: string }>(
            `UPDATE work_orders.cuadrilla
             SET ${setClauses.join(', ')}
             WHERE id_cuadrilla = $1::uuid
               AND is_deleted = FALSE
               ${versionWhere}
             RETURNING id_cuadrilla::text;`,
            params,
          );

          if (rows.length === 0) {
            return false;
          }

          if (request.maxWorkOrdersCapacity !== undefined) {
            await client.query(
              `SELECT work_orders.fn_recalcular_estado_cuadrilla($1::uuid);`,
              [request.crewId],
            );
          }

          return true;
        },
      );

      if (!updated) {
        return null;
      }

      return this.loadSummaryOrFail(request.crewId);
    } catch (error: unknown) {
      this.rethrowPgError(error);
    }
  }

  async updateCrewStatus(
    request: UpdateCrewStatusRequest,
  ): Promise<CrewSummaryResponse | null> {
    try {
      const updated = await this.databaseService.transaction<boolean>(
        async (client) => {
          const rows = await client.query<{ id_cuadrilla: string }>(
            `UPDATE work_orders.cuadrilla
             SET codigo_estado = $2,
                 updated_by    = $3::uuid,
                 version       = version + 1,
                 updated_at    = NOW()
             WHERE id_cuadrilla = $1::uuid
               AND is_deleted   = FALSE
             RETURNING id_cuadrilla::text;`,
            [request.crewId, request.statusCode, request.updatedByUserId],
          );

          if (rows.length === 0) {
            return false;
          }

          if (request.reason && request.reason.trim() !== '') {
            await client.query(
              `UPDATE work_orders.cuadrilla_historial_estado
               SET motivo = $2
               WHERE id_historial = (
                 SELECT id_historial
                 FROM work_orders.cuadrilla_historial_estado
                 WHERE id_cuadrilla = $1::uuid
                 ORDER BY id_historial DESC
                 LIMIT 1
               );`,
              [request.crewId, request.reason.trim()],
            );
          }

          return true;
        },
      );

      if (!updated) {
        return null;
      }

      return this.loadSummaryOrFail(request.crewId);
    } catch (error: unknown) {
      this.rethrowPgError(error);
    }
  }

  async updateCrewLocation(
    request: UpdateCrewLocationRequest,
  ): Promise<CrewSummaryResponse | null> {
    const rows = await this.databaseService.query<{ id_cuadrilla: string }>(
      `UPDATE work_orders.cuadrilla
       SET ubicacion_actual         = public.ST_SetSRID(public.ST_MakePoint($3, $2), 4326),
           ultima_actualizacion_gps = NOW(),
           updated_by               = COALESCE($4::uuid, updated_by),
           updated_at               = NOW()
       WHERE id_cuadrilla = $1::uuid
         AND is_deleted   = FALSE
       RETURNING id_cuadrilla::text;`,
      [
        request.crewId,
        request.latitude,
        request.longitude,
        request.updatedByUserId ?? null,
      ],
    );

    if (rows.length === 0) {
      return null;
    }

    return this.loadSummaryOrFail(request.crewId);
  }

  async deleteCrew(crewId: string, deletedByUserId: string): Promise<boolean> {
    return this.databaseService.transaction<boolean>(async (client) => {
      const activeAssignments = await client.query<{ count: string }>(
        `SELECT COUNT(*)::text AS count
         FROM work_orders.asignacion_cuadrilla_orden aco
         JOIN work_orders.orden_trabajo ot ON ot.id_orden_trabajo = aco.id_orden_trabajo
         WHERE aco.id_cuadrilla = $1::uuid
           AND aco.es_asignacion_actual = TRUE
           AND aco.is_deleted = FALSE
           AND ot.is_deleted = FALSE
           AND ot.estado NOT IN ('COMPLETADA', 'INSPECCION_COMPLETADA', 'INSTALACION_COMPLETADA', 'CANCELADA');`,
        [crewId],
      );

      if (Number(activeAssignments[0]?.count ?? 0) > 0) {
        throw new RpcException({
          statusCode: statusCode.CONFLICT,
          message:
            'No se puede eliminar la cuadrilla mientras tenga órdenes de trabajo activas asignadas.',
        });
      }

      const deleted = await client.query<{ id_cuadrilla: string }>(
        `UPDATE work_orders.cuadrilla
         SET is_deleted    = TRUE,
             activo        = FALSE,
             codigo_estado = 'INACTIVA',
             deleted_at    = NOW(),
             updated_by    = $2::uuid,
             updated_at    = NOW()
         WHERE id_cuadrilla = $1::uuid
           AND is_deleted   = FALSE
         RETURNING id_cuadrilla::text;`,
        [crewId, deletedByUserId],
      );

      if (deleted.length === 0) {
        return false;
      }

      await client.query(
        `UPDATE work_orders.cuadrilla_miembro
         SET activo     = FALSE,
             fecha_fin  = COALESCE(fecha_fin, NOW()),
             updated_by = $2::uuid,
             updated_at = NOW()
         WHERE id_cuadrilla = $1::uuid
           AND activo = TRUE
           AND fecha_fin IS NULL;`,
        [crewId, deletedByUserId],
      );

      return true;
    });
  }

  async addCrewMember(
    request: AddCrewMemberRequest,
  ): Promise<CrewSummaryResponse> {
    try {
      await this.databaseService.transaction(async (client) => {
        const crewRows = await client.query<{
          maximo_integrantes: number;
          activos: string;
        }>(
          `SELECT c.maximo_integrantes,
                  (SELECT COUNT(*)::text
                   FROM work_orders.cuadrilla_miembro cm
                   WHERE cm.id_cuadrilla = c.id_cuadrilla
                     AND cm.activo = TRUE
                     AND cm.is_deleted = FALSE
                     AND cm.fecha_fin IS NULL
                     AND cm.id_trabajador <> $2::uuid) AS activos
           FROM work_orders.cuadrilla c
           WHERE c.id_cuadrilla = $1::uuid
             AND c.is_deleted = FALSE
           FOR UPDATE;`,
          [request.crewId, request.workerId],
        );

        if (crewRows.length === 0) {
          throw new RpcException({
            statusCode: statusCode.NOT_FOUND,
            message: `Cuadrilla ${request.crewId} no encontrada.`,
          });
        }

        if (Number(crewRows[0].activos) >= crewRows[0].maximo_integrantes) {
          throw new RpcException({
            statusCode: statusCode.CONFLICT,
            message: `La cuadrilla alcanzó su máximo de ${crewRows[0].maximo_integrantes} integrantes.`,
          });
        }

        if (request.isLeader) {
          await client.query(
            `UPDATE work_orders.cuadrilla_miembro
             SET es_lider   = FALSE,
                 updated_by = $3::uuid,
                 updated_at = NOW()
             WHERE id_cuadrilla  = $1::uuid
               AND id_trabajador <> $2::uuid
               AND es_lider      = TRUE
               AND activo        = TRUE
               AND is_deleted    = FALSE
               AND fecha_fin     IS NULL;`,
            [request.crewId, request.workerId, request.assignedByUserId],
          );
        }

        const existing = await client.query<{ id_miembro: string }>(
          `SELECT id_miembro::text
           FROM work_orders.cuadrilla_miembro
           WHERE id_cuadrilla  = $1::uuid
             AND id_trabajador = $2::uuid
             AND activo        = TRUE
             AND is_deleted    = FALSE
             AND fecha_fin     IS NULL
           LIMIT 1;`,
          [request.crewId, request.workerId],
        );

        if (existing.length > 0) {
          await client.query(
            `UPDATE work_orders.cuadrilla_miembro
             SET id_rol     = $2,
                 es_lider   = $3,
                 es_titular = $4,
                 updated_by = $5::uuid,
                 updated_at = NOW()
             WHERE id_miembro = $1::uuid;`,
            [
              existing[0].id_miembro,
              request.roleId,
              Boolean(request.isLeader),
              request.isTitular ?? true,
              request.assignedByUserId,
            ],
          );
        } else {
          await client.query(
            `INSERT INTO work_orders.cuadrilla_miembro (
               id_cuadrilla, id_trabajador, id_rol, es_lider, es_titular, created_by
             )
             VALUES ($1::uuid, $2::uuid, $3, $4, $5, $6::uuid);`,
            [
              request.crewId,
              request.workerId,
              request.roleId,
              Boolean(request.isLeader),
              request.isTitular ?? true,
              request.assignedByUserId,
            ],
          );
        }
      });

      return this.loadSummaryOrFail(request.crewId);
    } catch (error: unknown) {
      this.rethrowPgError(error);
    }
  }

  async removeCrewMember(
    request: RemoveCrewMemberRequest,
  ): Promise<CrewSummaryResponse> {
    const updated = await this.databaseService.query<{ id_miembro: string }>(
      `UPDATE work_orders.cuadrilla_miembro
       SET activo        = FALSE,
           es_lider      = FALSE,
           fecha_fin     = NOW(),
           motivo_salida = $3,
           updated_by    = $4::uuid,
           updated_at    = NOW()
       WHERE id_cuadrilla  = $1::uuid
         AND id_trabajador = $2::uuid
         AND activo        = TRUE
         AND is_deleted    = FALSE
         AND fecha_fin     IS NULL
       RETURNING id_miembro::text;`,
      [
        request.crewId,
        request.workerId,
        request.exitReason?.trim() || null,
        request.removedByUserId,
      ],
    );

    if (updated.length === 0) {
      throw new RpcException({
        statusCode: statusCode.NOT_FOUND,
        message: 'El trabajador no pertenece actualmente a la cuadrilla.',
      });
    }

    return this.loadSummaryOrFail(request.crewId);
  }

  async syncCrewSpecialties(
    request: SyncCrewSpecialtiesRequest,
  ): Promise<CrewSummaryResponse> {
    try {
      await this.databaseService.transaction(async (client) => {
        await this.ensureCrewExists(client, request.crewId);

        await client.query(
          `DELETE FROM work_orders.cuadrilla_especialidad
           WHERE id_cuadrilla = $1::uuid;`,
          [request.crewId],
        );

        for (const spec of request.specialties) {
          await client.query(
            `INSERT INTO work_orders.cuadrilla_especialidad (
               id_cuadrilla, id_tipo_trabajo, nivel_prioridad, created_by
             )
             VALUES ($1::uuid, $2, $3, $4::uuid)
             ON CONFLICT (id_cuadrilla, id_tipo_trabajo) DO UPDATE
               SET nivel_prioridad = EXCLUDED.nivel_prioridad;`,
            [
              request.crewId,
              spec.workTypeId,
              spec.priorityLevel ?? 1,
              request.updatedByUserId,
            ],
          );
        }
      });

      return this.loadSummaryOrFail(request.crewId);
    } catch (error: unknown) {
      this.rethrowPgError(error);
    }
  }

  async syncCrewZones(
    request: SyncCrewZonesRequest,
  ): Promise<CrewSummaryResponse> {
    try {
      await this.databaseService.transaction(async (client) => {
        await this.ensureCrewExists(client, request.crewId);

        await client.query(
          `UPDATE work_orders.cuadrilla_zona
           SET activo = FALSE, updated_at = NOW()
           WHERE id_cuadrilla = $1::uuid AND activo = TRUE;`,
          [request.crewId],
        );

        for (const zone of request.zones) {
          await client.query(
            `INSERT INTO work_orders.cuadrilla_zona (
               id_cuadrilla, zona_id, id_sector_hidrometrico, es_principal, activo, created_by
             )
             VALUES ($1::uuid, $2, $3, $4, TRUE, $5::uuid);`,
            [
              request.crewId,
              zone.zoneId ?? null,
              zone.hydrometricSectorId ?? null,
              Boolean(zone.isPrimary),
              request.updatedByUserId,
            ],
          );
        }
      });

      return this.loadSummaryOrFail(request.crewId);
    } catch (error: unknown) {
      this.rethrowPgError(error);
    }
  }

  async addCrewResource(
    request: AddCrewResourceRequest,
  ): Promise<CrewResourceResponse> {
    try {
      const rows = await this.databaseService.query<CrewResourceSqlRow>(
        `INSERT INTO work_orders.cuadrilla_recurso (
           id_cuadrilla, tipo_recurso, codigo_activo, nombre, descripcion,
           cantidad, estado_operativo, created_by
         )
         VALUES ($1::uuid, $2, $3, $4, $5, $6, $7, $8::uuid)
         RETURNING id_recurso, id_cuadrilla, tipo_recurso, codigo_activo, nombre,
                   descripcion, cantidad, estado_operativo, fecha_asignacion, activo;`,
        [
          request.crewId,
          request.resourceType,
          request.assetCode?.trim() || null,
          request.name.trim(),
          request.description?.trim() || null,
          request.quantity ?? 1,
          request.operationalStatus ?? 'OPERATIVO',
          request.createdByUserId,
        ],
      );

      return PostgresqlCrewAdapter.toResourceResponse(rows[0]);
    } catch (error: unknown) {
      this.rethrowPgError(error);
    }
  }

  async removeCrewResource(
    request: RemoveCrewResourceRequest,
  ): Promise<boolean> {
    const rows = await this.databaseService.query<{ id_recurso: string }>(
      `UPDATE work_orders.cuadrilla_recurso
       SET activo           = FALSE,
           is_deleted       = TRUE,
           deleted_at       = NOW(),
           fecha_devolucion = NOW(),
           updated_at       = NOW()
       WHERE id_recurso   = $1::uuid
         AND id_cuadrilla = $2::uuid
         AND is_deleted   = FALSE
       RETURNING id_recurso::text;`,
      [request.resourceId, request.crewId],
    );
    return rows.length > 0;
  }

  async createCrewUnavailability(
    request: CreateCrewUnavailabilityRequest,
  ): Promise<CrewUnavailabilityResponse> {
    try {
      const rows = await this.databaseService.query<CrewUnavailabilitySqlRow>(
        `INSERT INTO work_orders.cuadrilla_novedad (
           id_cuadrilla, tipo_novedad, fecha_inicio, fecha_fin,
           motivo, bloquea_despacho, created_by
         )
         VALUES ($1::uuid, $2, $3::timestamptz, $4::timestamptz, $5, $6, $7::uuid)
         RETURNING id_novedad, id_cuadrilla, tipo_novedad, fecha_inicio, fecha_fin,
                   motivo, bloquea_despacho, created_at;`,
        [
          request.crewId,
          request.unavailabilityType,
          request.startAt,
          request.endAt,
          request.reason.trim(),
          request.blocksDispatch ?? true,
          request.createdByUserId,
        ],
      );

      return PostgresqlCrewAdapter.toUnavailabilityResponse(rows[0]);
    } catch (error: unknown) {
      this.rethrowPgError(error);
    }
  }

  async suggestCrewsForOrder(
    workOrderId: string,
    limit = 10,
  ): Promise<CrewSuggestionResponse[]> {
    try {
      const rows = await this.databaseService.query<CrewSuggestionSqlRow>(
        `SELECT * FROM work_orders.fn_sugerir_cuadrillas_para_orden($1::uuid, $2);`,
        [workOrderId, limit],
      );
      return rows.map((row) => PostgresqlCrewAdapter.toSuggestionResponse(row));
    } catch (error: unknown) {
      this.rethrowPgError(error);
    }
  }

  async checkScheduleConflicts(
    request: CheckCrewScheduleConflictRequest,
  ): Promise<CrewScheduleConflictResponse[]> {
    const rows = await this.databaseService.query<CrewScheduleConflictSqlRow>(
      `SELECT *
       FROM work_orders.fn_verificar_conflicto_agenda_cuadrilla(
         $1::uuid, $2::timestamptz, $3::timestamptz, $4::uuid
       );`,
      [
        request.crewId,
        request.startAt,
        request.endAt,
        request.excludeWorkOrderId ?? null,
      ],
    );

    return rows.map((row) =>
      PostgresqlCrewAdapter.toScheduleConflictResponse(row),
    );
  }

  async assignCrewToOrder(
    request: AssignCrewToOrderRequest,
  ): Promise<CrewDispatchResultResponse> {
    try {
      const isPrimary = request.isPrimaryCrew ?? true;
      const rows = await this.databaseService.query<{
        id_asignacion: string;
      }>(
        `SELECT work_orders.fn_asignar_cuadrilla_a_orden(
           $1::uuid,
           $2::uuid,
           $3::uuid,
           $4::boolean,
           $5::timestamptz,
           $6::timestamptz,
           $7::varchar,
           $8::text
         )::text AS id_asignacion;`,
        [
          request.workOrderId,
          request.crewId,
          request.assignedByUserId,
          isPrimary,
          request.scheduledStartAt ?? null,
          request.scheduledEndAt ?? null,
          request.reassignmentReasonCode ?? null,
          request.observations?.trim() || null,
        ],
      );

      return new CrewDispatchResultResponse({
        assignmentId: rows[0].id_asignacion,
        workOrderId: request.workOrderId,
        crewId: request.crewId,
        isPrimaryCrew: isPrimary,
        action: 'ASSIGNED',
        processedAt: new Date().toISOString(),
      });
    } catch (error: unknown) {
      this.rethrowPgError(error);
    }
  }

  async unassignCrewFromOrder(
    request: UnassignCrewFromOrderRequest,
  ): Promise<CrewDispatchResultResponse> {
    try {
      await this.databaseService.query(
        `SELECT work_orders.fn_desasignar_cuadrilla_de_orden(
           $1::uuid,
           $2::uuid,
           $3::uuid,
           $4::varchar,
           $5::text
         );`,
        [
          request.workOrderId,
          request.crewId,
          request.unassignedByUserId,
          request.reassignmentReasonCode ?? 'OTRO',
          request.observations?.trim() || null,
        ],
      );

      return new CrewDispatchResultResponse({
        assignmentId: request.workOrderId,
        workOrderId: request.workOrderId,
        crewId: request.crewId,
        isPrimaryCrew: true,
        action: 'UNASSIGNED',
        processedAt: new Date().toISOString(),
      });
    } catch (error: unknown) {
      this.rethrowPgError(error);
    }
  }

  async updateCrewAssignmentStatus(
    request: UpdateCrewAssignmentStatusRequest,
  ): Promise<CrewDispatchResultResponse> {
    try {
      return await this.databaseService.transaction<CrewDispatchResultResponse>(
        async (client) => {
          const currentRows = await client.query<{
            id_asignacion_cuadrilla: string;
            id_orden_trabajo: string;
            id_cuadrilla: string;
            codigo_estado: CrewAssignmentStatusCode;
            es_cuadrilla_principal: boolean;
          }>(
            `SELECT id_asignacion_cuadrilla::text,
                    id_orden_trabajo::text,
                    id_cuadrilla::text,
                    codigo_estado,
                    es_cuadrilla_principal
             FROM work_orders.asignacion_cuadrilla_orden
             WHERE id_asignacion_cuadrilla = $1::uuid
               AND is_deleted = FALSE
             FOR UPDATE;`,
            [request.assignmentId],
          );

          if (currentRows.length === 0) {
            throw new RpcException({
              statusCode: statusCode.NOT_FOUND,
              message: `Asignación de cuadrilla ${request.assignmentId} no encontrada.`,
            });
          }

          const current = currentRows[0];
          if (
            !CrewDispatchPolicy.canTransitionAssignmentStatus(
              current.codigo_estado,
              request.statusCode,
            )
          ) {
            throw new RpcException({
              statusCode: statusCode.CONFLICT,
              message: `Transición de asignación inválida: ${current.codigo_estado} → ${request.statusCode}.`,
            });
          }

          const isClosing =
            request.statusCode === 'COMPLETADA' ||
            request.statusCode === 'REASIGNADA' ||
            request.statusCode === 'CANCELADA';

          await client.query(
            `UPDATE work_orders.asignacion_cuadrilla_orden
             SET codigo_estado        = $2::varchar,
                 es_asignacion_actual = CASE WHEN $3::boolean THEN FALSE ELSE es_asignacion_actual END,
                 fecha_aceptacion     = CASE WHEN $2::varchar = 'ACEPTADA'  AND fecha_aceptacion    IS NULL THEN NOW() ELSE fecha_aceptacion    END,
                 fecha_en_camino      = CASE WHEN $2::varchar = 'EN_CAMINO' AND fecha_en_camino     IS NULL THEN NOW() ELSE fecha_en_camino     END,
                 fecha_llegada_sitio  = CASE WHEN $2::varchar = 'EN_SITIO'  AND fecha_llegada_sitio IS NULL THEN NOW() ELSE fecha_llegada_sitio END,
                 fecha_fin_asignacion = CASE WHEN $3::boolean AND fecha_fin_asignacion IS NULL THEN NOW() ELSE fecha_fin_asignacion END,
                 observaciones        = COALESCE($4::text, observaciones),
                 updated_at           = NOW()
             WHERE id_asignacion_cuadrilla = $1::uuid;`,
            [
              request.assignmentId,
              request.statusCode,
              isClosing,
              request.observations?.trim() || null,
            ],
          );

          if (isClosing) {
            await client.query(
              `SELECT work_orders.fn_recalcular_estado_cuadrilla($1::uuid);`,
              [current.id_cuadrilla],
            );
          }

          return new CrewDispatchResultResponse({
            assignmentId: current.id_asignacion_cuadrilla,
            workOrderId: current.id_orden_trabajo,
            crewId: current.id_cuadrilla,
            isPrimaryCrew: current.es_cuadrilla_principal,
            action: 'STATUS_UPDATED',
            processedAt: new Date().toISOString(),
          });
        },
      );
    } catch (error: unknown) {
      this.rethrowPgError(error);
    }
  }

  async syncPendingOrdersMembers(
    request: SyncPendingOrdersMembersRequest,
  ): Promise<SyncPendingOrdersResultResponse> {
    try {
      const rows = await this.databaseService.query<{ actualizadas: number }>(
        `SELECT work_orders.fn_sincronizar_miembros_cuadrilla_ot_pendientes(
           $1::uuid, $2::uuid
         ) AS actualizadas;`,
        [request.crewId, request.updatedByUserId],
      );

      return new SyncPendingOrdersResultResponse({
        crewId: request.crewId,
        updatedWorkOrdersCount: Number(rows[0]?.actualizadas ?? 0),
        syncedAt: new Date().toISOString(),
      });
    } catch (error: unknown) {
      this.rethrowPgError(error);
    }
  }

  async getCrewsKpis(departmentId?: number): Promise<CrewKpiResponse[]> {
    const query =
      departmentId !== undefined
        ? `SELECT k.*
           FROM work_orders.view_cuadrillas_kpi_operativo k
           JOIN work_orders.cuadrilla c ON c.id_cuadrilla = k.id_cuadrilla
           WHERE c.id_departamento = $1
           ORDER BY k.ot_activas DESC, k.codigo_cuadrilla ASC;`
        : `SELECT *
           FROM work_orders.view_cuadrillas_kpi_operativo
           ORDER BY ot_activas DESC, codigo_cuadrilla ASC;`;

    const rows = await this.databaseService.query<CrewKpiSqlRow>(
      query,
      departmentId !== undefined ? [departmentId] : [],
    );

    return rows.map((row) => PostgresqlCrewAdapter.toKpiResponse(row));
  }

  async getActiveAssignments(
    crewId?: string,
  ): Promise<CrewActiveAssignmentResponse[]> {
    const query = crewId
      ? `SELECT *
         FROM work_orders.view_asignaciones_cuadrilla_activas
         WHERE id_cuadrilla = $1::uuid
         ORDER BY fecha_asignacion DESC;`
      : `SELECT *
         FROM work_orders.view_asignaciones_cuadrilla_activas
         ORDER BY fecha_asignacion DESC;`;

    const rows = await this.databaseService.query<CrewActiveAssignmentSqlRow>(
      query,
      crewId ? [crewId] : [],
    );

    return rows.map((row) =>
      PostgresqlCrewAdapter.toActiveAssignmentResponse(row),
    );
  }

  async getUnifiedOrderAssignment(
    workOrderId: string,
  ): Promise<UnifiedOrderAssignmentResponse | null> {
    const rows = await this.databaseService.query<UnifiedOrderAssignmentSqlRow>(
      `SELECT *
       FROM work_orders.view_ordenes_asignacion_unificada
       WHERE id_orden_trabajo = $1::uuid
       LIMIT 1;`,
      [workOrderId],
    );

    if (rows.length === 0) {
      return null;
    }

    return PostgresqlCrewAdapter.toUnifiedOrderAssignmentResponse(rows[0]);
  }

  private async ensureCrewExists(
    client: IDatabaseClient,
    crewId: string,
  ): Promise<void> {
    const rows = await client.query<{ id_cuadrilla: string }>(
      `SELECT id_cuadrilla::text
       FROM work_orders.cuadrilla
       WHERE id_cuadrilla = $1::uuid AND is_deleted = FALSE
       LIMIT 1;`,
      [crewId],
    );
    if (rows.length === 0) {
      throw new RpcException({
        statusCode: statusCode.NOT_FOUND,
        message: `Cuadrilla ${crewId} no encontrada.`,
      });
    }
  }

  private async loadSummaryOrFail(
    crewId: string,
  ): Promise<CrewSummaryResponse> {
    const rows = await this.databaseService.query<CrewSummarySqlRow>(
      `SELECT *
       FROM work_orders.view_cuadrillas_resumen
       WHERE id_cuadrilla = $1::uuid
       LIMIT 1;`,
      [crewId],
    );
    if (rows.length === 0) {
      throw new RpcException({
        statusCode: statusCode.NOT_FOUND,
        message: `Cuadrilla ${crewId} no encontrada.`,
      });
    }
    return PostgresqlCrewAdapter.toSummaryResponse(rows[0]);
  }

  private rethrowPgError(error: unknown): never {
    if (error instanceof RpcException) {
      throw error;
    }

    const pgErr = error as PgErrorShape;
    if (pgErr?.code === '23505') {
      const constraintMessageMap: Readonly<Record<string, string>> = {
        cuadrilla_codigo_key: 'Ya existe una cuadrilla con ese código.',
        uq_cuadrilla_miembro_activo:
          'El trabajador ya pertenece activamente a esta cuadrilla.',
        uq_cuadrilla_un_solo_lider:
          'La cuadrilla ya cuenta con un líder activo.',
        uq_trabajador_una_cuadrilla_titular:
          'El trabajador ya es titular activo en otra cuadrilla. Asígnelo como apoyo (isTitular: false) o retírelo de la anterior.',
        uq_aco_cuadrilla_activa_por_ot:
          'La cuadrilla ya se encuentra asignada activamente a esta orden de trabajo.',
      };

      throw new RpcException({
        statusCode: statusCode.CONFLICT,
        message:
          (pgErr.constraint && constraintMessageMap[pgErr.constraint]) ??
          pgErr.message ??
          'Conflicto de unicidad en la base de datos.',
      });
    }

    if (
      pgErr?.code === '23503' ||
      pgErr?.code === '23514' ||
      pgErr?.code === '22P02'
    ) {
      throw new RpcException({
        statusCode: statusCode.BAD_REQUEST,
        message:
          pgErr.message ??
          'Error de integridad referencial o formato de datos inválido.',
      });
    }

    if (pgErr?.code === 'P0001') {
      throw new RpcException({
        statusCode: statusCode.CONFLICT,
        message:
          pgErr.message ?? 'Regla de negocio incumplida en base de datos.',
      });
    }

    throw new RpcException({
      statusCode: statusCode.INTERNAL_SERVER_ERROR,
      message:
        error instanceof Error
          ? error.message
          : 'Error inesperado procesando la operación de cuadrillas.',
    });
  }
}
