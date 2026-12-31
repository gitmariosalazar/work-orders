/* eslint-disable no-useless-catch */
import { Injectable } from '@nestjs/common';
import { RpcException } from '@nestjs/microservices';
import { statusCode } from '../../../../../../settings/environments/status-code';
import {
  DatabaseAbstract,
  IDatabaseClient,
} from '../../../../../../shared/connections/database/abstract/abstract.database';
import { InterfaceProcessWorkOrderRepository } from '../../../../domain/contracts/process-work-order.interface.repository';
import { ProcessWorkOrderModel } from '../../../../domain/schemas/models/process-work-order.model';
import {
  ProcessWorkOrderBatchResponse,
  ProcessWorkOrderResponse,
} from '../../../../domain/schemas/dto/response/process-work-order.response';
import {
  AddAdditionalCostCommand,
  AddAdditionalCostsBatchCommand,
  AddPreparationInspectionDetailCommand,
  AddQualityControlDetailCommand,
  AddWorkOrderAttachmentCommand,
  AddWorkOrderMaterialCommand,
  AddWorkOrderMaterialsBatchCommand,
  AddWorkersBatchToWorkOrderCommand,
  AddWorkerToWorkOrderCommand,
  AssignWorkOrderToCrewCommand,
  AssignWorkOrderToWorkerCommand,
  CreatePreparationInspectionCommand,
  CreateQualityControlCommand,
  CreateWorkOrderCommand,
  RegisterSatisfactionSurveyCommand,
  RemoveWorkerFromWorkOrderCommand,
} from '../../../../domain/schemas/dto/process-work-order.commands';
import { ProcessWorkOrderRequest } from '../../../../domain/schemas/dto/request/process-work-order.request';
import { CreateWorkOrderFromIncidentCommand } from '../../../../domain/schemas/dto/request/create-work-order-from-incident.command';
import {
  OrdenTrabajoDetalle,
  OrdenTrabajoTracking,
  OrdenTrabajoVistaCliente,
  WorkOrderListItem,
} from '../../../../domain/schemas/dto/response/work-orders.get.response';
import {
  OrdenTrabajoDetalleSqlResult,
  OrdenTrabajoTrackingSqlResult,
  OrdenTrabajoVistaClienteSqlResult,
  WorkOrderListItemSqlResult,
} from '../../../interfaces/sql/work-orders.sql.response';
import { ProcessWorkOrderAdapter } from '../adapters/postgresql.process-work-order.adapter';
import { toNull } from '../../../../../../shared/validators/to-null';
import {
  WorkOrderUserPolicy,
  UserParams,
} from '../../../../../../shared/policies/work-order-user.policy';

type OrderSnapshot = {
  work_order_id: string;
  order_code: string;
  cadastral_key: string | null;
  current_status: string;
  current_status_name: string | null;
  created_by_user_id: string;
  assigned_user_id: string | null;
  completion_user_id: string | null;
  created_at: Date;
  assigned_at: Date | null;
  completed_at: Date | null;
};

type TransitionHistoryRow = {
  record_id: string;
  work_order_id: string;
  order_code: string;
  cadastral_key: string | null;
  previous_status: string | null;
  previous_status_name: string | null;
  new_status: string;
  new_status_name: string | null;
  current_status: string;
  current_status_name: string | null;
  processed_by_user_id: string;
  comment: string | null;
  processed_at: Date;
};

type GenericRecordRow = {
  record_id: string;
  work_order_id: string;
  processed_at: Date;
};

@Injectable()
export class PostgresqlProcessWorkOrderPersistence implements InterfaceProcessWorkOrderRepository {
  constructor(private readonly databaseService: DatabaseAbstract) {}

  async createWorkOrder(
    createWorkOrder: CreateWorkOrderCommand,
  ): Promise<ProcessWorkOrderResponse | null> {
    try {
      const result = await this.databaseService.transaction<
        Array<{
          record_id: string;
          work_order_id: string;
          order_code: string;
          cadastral_key: string | null;
          current_status: string;
          current_status_name: string | null;
          created_by_user_id: string;
          processed_at: Date;
        }>
      >(async (client) => {
        const query = `
          INSERT INTO work_orders.orden_trabajo (
            origen,
            id_tipo_trabajo,
            id_prioridad,
            id_cliente,
            clave_catastral,
            descripcion,
            direccion,
            geom_punto,
            created_by,
            metadata
          )
          VALUES (
            $1,
            $2,
            $3,
            $4,
            $5,
            $6,
            $7,
            CASE
              WHEN $8::double precision IS NULL OR $9::double precision IS NULL THEN NULL
              ELSE public.ST_SetSRID(public.ST_MakePoint($8, $9), 4326)
            END,
            $10,
            COALESCE($11::jsonb, '{}'::jsonb)
          )
          RETURNING
            id_orden_trabajo::TEXT AS record_id,
            id_orden_trabajo::TEXT AS work_order_id,
            codigo_orden AS order_code,
            clave_catastral AS cadastral_key,
            estado AS current_status,
            estado AS current_status_name,
            created_by::TEXT AS created_by_user_id,
            created_at AS processed_at;
        `;

        const rows = await client.query<{
          record_id: string;
          work_order_id: string;
          order_code: string;
          cadastral_key: string | null;
          current_status: string;
          current_status_name: string | null;
          created_by_user_id: string;
          processed_at: Date;
        }>(query, [
          createWorkOrder.origin,
          createWorkOrder.workTypeId,
          createWorkOrder.priorityId,
          createWorkOrder.clientId,
          createWorkOrder.cadastralKey ?? null,
          createWorkOrder.description ?? null,
          createWorkOrder.location,
          createWorkOrder.longitude ?? null,
          createWorkOrder.latitude ?? null,
          createWorkOrder.createdByUserId,
          createWorkOrder.metadata ?? null,
        ]);

        return rows;
      });

      if (result.length === 0) {
        throw new RpcException({
          statusCode: statusCode.INTERNAL_SERVER_ERROR,
          message: 'Work order could not be created.',
        });
      }

      return this.mapSnapshotToResponse(
        'create_work_order',
        result[0].work_order_id,
        result[0].work_order_id,
        result[0].order_code,
        result[0].cadastral_key,
        null,
        null,
        result[0].current_status,
        result[0].current_status_name,
        result[0].created_by_user_id,
        result[0].created_by_user_id,
        null,
        result[0].processed_at,
      );
    } catch (error) {
      throw error;
    }
  }

  async createWorkOrderFromIncident(
    command: CreateWorkOrderFromIncidentCommand,
  ): Promise<ProcessWorkOrderResponse | null> {
    const cleanText = (value?: string | null): string | null => {
      const trimmed = (value ?? '').trim();
      return trimmed.length > 0 ? trimmed : null;
    };

    const userIdAssignee = cleanText(command.userIdAssignee);
    const telefonos = cleanText(command.telefonos);
    const parroquia = cleanText(command.parroquia);
    const barrio = cleanText(command.barrio);
    const tipoCalle = cleanText(command.tipoCalle);
    const callePrincipal = cleanText(command.callePrincipal);
    const calleSecundaria = cleanText(command.calleSecundaria);
    const referencia = cleanText(command.referencia);
    const observacion = cleanText(command.observacion);
    const descripcionTrabajo = cleanText(command.descripcionTrabajo);
    const nombreCliente = cleanText(command.nombreCliente);
    const cedulaCliente = cleanText(command.cedulaCliente);
    const sectorCuenta = cleanText(command.sectorCuenta);

    const direccionCompuesta =
      callePrincipal && calleSecundaria
        ? `${callePrincipal} Y ${calleSecundaria}`
        : callePrincipal;

    const extraMetadata: Record<string, string> = {};
    if (telefonos) extraMetadata.telefonos = telefonos;
    if (parroquia) extraMetadata.parroquia = parroquia;
    if (barrio) extraMetadata.barrio = barrio;
    if (tipoCalle) extraMetadata.tipoCalle = tipoCalle;
    if (callePrincipal) extraMetadata.callePrincipal = callePrincipal;
    if (calleSecundaria) extraMetadata.calleSecundaria = calleSecundaria;
    if (referencia) extraMetadata.referencia = referencia;
    if (observacion) extraMetadata.observacion = observacion;
    if (nombreCliente) extraMetadata.nombreCliente = nombreCliente;
    if (cedulaCliente) extraMetadata.cedulaCliente = cedulaCliente;
    if (sectorCuenta) extraMetadata.sectorCuenta = sectorCuenta;

    return this.databaseService.transaction(async (client) => {
      const query = `
        WITH incidente_data AS (
            SELECT 
                im.incidente_id,
                im.codigo_incidente,
                im.descripcion_reporte,
                COALESCE(NULLIF(TRIM($5::text), ''), im.direccion_referencia, a.direccion, a.referencia, 'Sin dirección') AS direccion,
                COALESCE(NULLIF(TRIM($4::text), ''), a.referencia, im.direccion_referencia) AS ubicacion_detalles,
                im.coordenadas,
                im.prioridad,
                im.origen_reporte,
                im.usuario_reporta_id,
                im.datos_reportante,
                COALESCE(a.cliente_id, NULLIF(TRIM($9::varchar), '')) AS cliente_id,
                COALESCE(a.clave_catastral, NULLIF(TRIM($10::varchar), '')) AS clave_catastral,
                tim.nombre AS nombre_tipo_incidente
            FROM public.incidente_medidor im
            LEFT JOIN public.acometida a ON a.acometida_id = im.acometida_id
            LEFT JOIN public.tipo_incidente_medidor tim ON tim.tipo_incidente_id = im.tipo_incidente_id
            WHERE im.codigo_incidente = $1::text
        ),
        prioridad_data AS (
            SELECT id_prioridad FROM work_orders.prioridad_orden_trabajo 
            WHERE UPPER(nivel) = (SELECT UPPER(prioridad) FROM incidente_data)
            UNION ALL
            SELECT MIN(id_prioridad) FROM work_orders.prioridad_orden_trabajo
            LIMIT 1
        ),
        tipo_trabajo_data AS (
            -- Tipo de trabajo configurado para el tipo de incidente; si no hay, 'Inspección General' (12)
            SELECT COALESCE(
                (SELECT tim.id_tipo_trabajo_default
                   FROM public.incidente_medidor im
                   JOIN public.tipo_incidente_medidor tim ON tim.tipo_incidente_id = im.tipo_incidente_id
                  WHERE im.codigo_incidente = $1::text),
                (SELECT id_tipo_trabajo FROM work_orders.tipo_trabajo WHERE id_tipo_trabajo = 12),
                1
            ) AS id_tipo_trabajo
        ),
        insert_ot AS (
            INSERT INTO work_orders.orden_trabajo (
                origen,
                id_entidad_origen,
                codigo_entidad_origen,
                id_tipo_trabajo,
                id_prioridad,
                id_cliente,
                clave_catastral,
                estado,
                direccion,
                ubicacion_detalles,
                geom_punto,
                created_by,
                descripcion,
                metadata,
                usuario_asignado,
                usuario_asignacion,
                fecha_asignacion
            )
            SELECT 
                'INCIDENTE',
                i.incidente_id,
                i.codigo_incidente,
                t.id_tipo_trabajo,
                p.id_prioridad,
                i.cliente_id,
                i.clave_catastral,
                CASE WHEN $3::uuid IS NOT NULL THEN 'ASIGNADA' ELSE 'NOTIFICADA' END,
                i.direccion,
                LEFT(i.ubicacion_detalles, 255),
                i.coordenadas,
                COALESCE($2::uuid, i.usuario_reporta_id),
                COALESCE(NULLIF(TRIM($6::text), ''), i.descripcion_reporte),
                jsonb_build_object(
                    'codigo_incidente', i.codigo_incidente,
                    'origen_reporte', i.origen_reporte,
                    'datos_reportante', i.datos_reportante
                ) || COALESCE($7::jsonb, '{}'::jsonb),
                $3::uuid,
                CASE WHEN $3::uuid IS NOT NULL THEN COALESCE($2::uuid, i.usuario_reporta_id) ELSE NULL END,
                CASE WHEN $3::uuid IS NOT NULL THEN NOW() ELSE NULL END
            FROM incidente_data i
            CROSS JOIN prioridad_data p
            CROSS JOIN tipo_trabajo_data t
            RETURNING id_orden_trabajo, id_entidad_origen, codigo_entidad_origen, codigo_orden, clave_catastral, estado, usuario_asignado, created_by, created_at
        ),
        insert_asignacion AS (
            -- Si $3 no es nulo, inserta oficialmente en la tabla de asignaciones
            INSERT INTO work_orders.asignacion_trabajador_orden (
                id_orden_trabajo, 
                id_trabajador, 
                es_responsable, 
                created_by
            )
            SELECT 
                id_orden_trabajo, 
                usuario_asignado, 
                true, 
                created_by
            FROM insert_ot
            WHERE usuario_asignado IS NOT NULL
        ),
        insert_observacion_inicial AS (
            INSERT INTO work_orders.observaciones_orden_trabajo (
                id_orden_trabajo,
                texto,
                created_by
            )
            SELECT
                id_orden_trabajo,
                TRIM($8::text),
                created_by
            FROM insert_ot
            WHERE NULLIF(TRIM($8::text), '') IS NOT NULL
        ),
        update_incidente AS (
            UPDATE public.incidente_medidor im
            SET estado = 'EN_INSPECCION',
                codigo_orden_trabajo = iot.codigo_orden
            FROM insert_ot iot
            WHERE im.incidente_id = iot.id_entidad_origen
              AND im.estado = 'REPORTADO'
            RETURNING im.incidente_id, im.estado AS estado_nuevo
        ),
        insert_historial AS (
            INSERT INTO public.historial_incidente (
                incidente_id,
                estado_anterior,
                estado_nuevo,
                usuario_id,
                observacion
            )
            SELECT
                ui.incidente_id,
                'REPORTADO',
                ui.estado_nuevo,
                $2::uuid,
                'Orden de Trabajo generada automáticamente'
            FROM update_incidente ui
        )
        -- Retornar el ID y el código para que el backend lo use
        SELECT 
            id_orden_trabajo::TEXT AS record_id,
            id_orden_trabajo::TEXT AS work_order_id,
            codigo_entidad_origen AS codigo_entidad_origen,
            codigo_orden AS order_code,
            clave_catastral AS cadastral_key,
            estado AS current_status,
            estado AS current_status_name,
            created_by::TEXT AS created_by_user_id,
            created_at AS processed_at
        FROM insert_ot;
      `;

      const rows = await client.query<{
        record_id: string;
        work_order_id: string;
        order_code: string;
        cadastral_key: string | null;
        current_status: string;
        current_status_name: string | null;
        created_by_user_id: string;
        processed_at: Date;
      }>(query, [
        command.incidentCode,
        command.userIdCreator,
        userIdAssignee,
        referencia,
        direccionCompuesta,
        descripcionTrabajo,
        JSON.stringify(extraMetadata),
        observacion,
        cedulaCliente,
        sectorCuenta,
      ]);

      if (rows.length === 0) {
        throw new RpcException({
          statusCode: statusCode.INTERNAL_SERVER_ERROR,
          message: 'Work order could not be created from incident.',
        });
      }

      return this.mapSnapshotToResponse(
        'create_work_order_from_incident',
        rows[0].work_order_id,
        rows[0].work_order_id,
        rows[0].order_code,
        rows[0].cadastral_key,
        null,
        null,
        rows[0].current_status,
        rows[0].current_status_name,
        rows[0].created_by_user_id,
        rows[0].created_by_user_id,
        null,
        rows[0].processed_at,
      );
    });
  }

  async processWorkOrder(
    processWorkOrder: ProcessWorkOrderModel,
  ): Promise<ProcessWorkOrderResponse | null> {
    return this.transitionWorkOrder(
      processWorkOrder.workOrderId,
      processWorkOrder.newStatus ?? '',
      processWorkOrder.userId,
      processWorkOrder.comment ?? null,
      'transition_work_order',
    );
  }

  async receiveWorkOrder(
    receiveWorkOrder: ProcessWorkOrderRequest,
  ): Promise<ProcessWorkOrderResponse | null> {
    return this.transitionWorkOrder(
      receiveWorkOrder.workOrderId,
      receiveWorkOrder.newStatus,
      receiveWorkOrder.userId,
      receiveWorkOrder.comment ?? null,
      'receive_work_order',
    );
  }

  async assignWorkOrderToCrew(
    assignWorkOrderToCrew: AssignWorkOrderToCrewCommand,
  ): Promise<ProcessWorkOrderResponse | null> {
    return this.databaseService.transaction(async (client) => {
      const isPrimaryCrew = assignWorkOrderToCrew.isPrimaryCrew ?? true;

      const assignedRows = await client.query<{
        id_asignacion: string;
        processed_at: Date;
      }>(
        `
          SELECT
            work_orders.fn_asignar_cuadrilla_a_orden(
              $1::uuid,
              $2::uuid,
              $3::uuid,
              $4::boolean,
              $5::timestamptz,
              $6::timestamptz,
              $7::varchar,
              $8::text
            )::text AS id_asignacion,
            NOW()   AS processed_at;
        `,
        [
          assignWorkOrderToCrew.workOrderId,
          assignWorkOrderToCrew.crewId,
          assignWorkOrderToCrew.assignedByUserId,
          isPrimaryCrew,
          assignWorkOrderToCrew.scheduledStartAt ?? null,
          assignWorkOrderToCrew.scheduledEndAt ?? null,
          assignWorkOrderToCrew.reassignmentReasonCode ?? null,
          assignWorkOrderToCrew.comment ?? null,
        ],
      );

      const snapshot = await this.getOrderSnapshot(
        client,
        assignWorkOrderToCrew.workOrderId,
      );

      return this.mapSnapshotToResponse(
        'assign_work_order_to_crew',
        assignedRows[0]?.id_asignacion ?? assignWorkOrderToCrew.workOrderId,
        assignWorkOrderToCrew.workOrderId,
        snapshot?.order_code ?? assignWorkOrderToCrew.workOrderId,
        snapshot?.cadastral_key ?? null,
        null,
        null,
        snapshot?.current_status ?? 'ASIGNADA',
        snapshot?.current_status_name ?? 'Asignada',
        assignWorkOrderToCrew.assignedByUserId,
        assignWorkOrderToCrew.assignedByUserId,
        null,
        assignedRows[0]?.processed_at ?? new Date(),
        {
          crewId: assignWorkOrderToCrew.crewId,
          isPrimaryCrew,
          assignedLeaderId: snapshot?.assigned_user_id ?? null,
        },
      );
    });
  }

  async assignWorkOrderToWorker(
    assignWorkOrderToWorker: AssignWorkOrderToWorkerCommand,
  ): Promise<ProcessWorkOrderResponse | null> {
    return this.databaseService.transaction(async (client) => {
      await client.query(
        `
            UPDATE work_orders.orden_trabajo
            SET usuario_asignado = $2::uuid,
                usuario_asignacion = $3::uuid,
                fecha_asignacion = NOW(),
                updated_at = NOW()
            WHERE id_orden_trabajo = $1::uuid
              AND is_deleted = FALSE;
          `,
        [
          assignWorkOrderToWorker.workOrderId,
          assignWorkOrderToWorker.workerId,
          assignWorkOrderToWorker.assignedByUserId,
        ],
      );

      return this.transitionWorkOrderWithClient(
        client,
        assignWorkOrderToWorker.workOrderId,
        'ASIGNADA',
        assignWorkOrderToWorker.assignedByUserId,
        assignWorkOrderToWorker.comment ?? 'Assigned to worker.',
        'assign_work_order_to_worker',
        { assignedWorkerId: assignWorkOrderToWorker.workerId },
      );
    });
  }

  async startPreparation(
    startPreparation: ProcessWorkOrderRequest,
  ): Promise<ProcessWorkOrderResponse | null> {
    return this.databaseService.transaction(async (client) => {
      // Si viene de REVISION_RECHAZADA, elimina (soft-delete) la inspeccion anterior
      // para que se pueda crear una nueva inspeccion en el proximo ciclo
      await client.query(
        `
          UPDATE work_orders.inspeccion_preparacion
          SET    is_deleted = TRUE,
                 updated_at = NOW()
          WHERE  id_orden_trabajo = $1::uuid
            AND  is_deleted       = FALSE;
        `,
        [startPreparation.workOrderId],
      );

      return this.transitionWorkOrderWithClient(
        client,
        startPreparation.workOrderId,
        startPreparation.newStatus,
        startPreparation.userId,
        startPreparation.comment ?? null,
        'start_preparation',
      );
    });
  }

  async createPreparationInspection(
    createPreparationInspection: CreatePreparationInspectionCommand,
  ): Promise<ProcessWorkOrderResponse | null> {
    return this.databaseService.transaction(async (client) => {
      const result = await client.query<GenericRecordRow>(
        `
          INSERT INTO work_orders.inspeccion_preparacion (
            id_orden_trabajo,
            id_cuadrilla,
            pasa_revision,
            observaciones,
            created_by
          )
          VALUES ($1::uuid, $2::uuid, $3, $4, $5::uuid)
          RETURNING
            id_inspeccion::TEXT AS record_id,
            id_orden_trabajo::TEXT AS work_order_id,
            created_at AS processed_at;
        `,
        [
          createPreparationInspection.workOrderId,
          createPreparationInspection.crewId ?? null,
          createPreparationInspection.passed,
          createPreparationInspection.observations ?? null,
          createPreparationInspection.createdByUserId,
        ],
      );

      if (result.length === 0) {
        throw new RpcException({
          statusCode: statusCode.INTERNAL_SERVER_ERROR,
          message: 'Preparation inspection could not be created.',
        });
      }

      const snapshot = await this.getOrderSnapshot(
        client,
        createPreparationInspection.workOrderId,
      );

      return this.mapSnapshotToResponse(
        'create_preparation_inspection',
        result[0].record_id,
        createPreparationInspection.workOrderId,
        snapshot?.order_code ?? createPreparationInspection.workOrderId,
        snapshot?.cadastral_key ?? null,
        null,
        null,
        snapshot?.current_status ?? null,
        snapshot?.current_status_name ?? null,
        createPreparationInspection.createdByUserId,
        createPreparationInspection.createdByUserId,
        createPreparationInspection.passed,
        result[0].processed_at,
        { crewId: createPreparationInspection.crewId ?? null },
      );
    });
  }

  async addPreparationInspectionDetail(
    addPreparationInspectionDetail: AddPreparationInspectionDetailCommand,
  ): Promise<ProcessWorkOrderResponse | null> {
    return this.databaseService.transaction(async (client) => {
      const result = await client.query<GenericRecordRow>(
        `
          INSERT INTO work_orders.inspeccion_preparacion_detalle (
            id_inspeccion,
            codigo_item,
            cumple,
            observacion,
            created_by
          )
          VALUES ($1::uuid, $2, $3, $4, $5::uuid)
          RETURNING
            id_detalle::TEXT AS record_id,
            id_inspeccion::TEXT AS work_order_id,
            created_at AS processed_at;
        `,
        [
          addPreparationInspectionDetail.inspectionId,
          addPreparationInspectionDetail.code,
          addPreparationInspectionDetail.passed,
          addPreparationInspectionDetail.comment ?? null,
          addPreparationInspectionDetail.createdByUserId,
        ],
      );

      if (result.length === 0) {
        throw new RpcException({
          statusCode: statusCode.INTERNAL_SERVER_ERROR,
          message: 'Preparation inspection detail could not be created.',
        });
      }

      return this.mapGenericResponse(
        'add_preparation_inspection_detail',
        result[0].record_id,
        addPreparationInspectionDetail.workOrderId,
        addPreparationInspectionDetail.createdByUserId,
        result[0].processed_at,
        {
          code: addPreparationInspectionDetail.code,
          passed: addPreparationInspectionDetail.passed,
        },
      );
    });
  }

  async resolvePreparationInspection(
    resolvePreparationInspection: ProcessWorkOrderRequest,
  ): Promise<ProcessWorkOrderResponse | null> {
    console.log(
      '[RESOLVE-INSPECTION] newStatus received:',
      resolvePreparationInspection.newStatus,
      '| workOrderId:',
      resolvePreparationInspection.workOrderId,
    );
    return this.transitionWorkOrder(
      resolvePreparationInspection.workOrderId,
      resolvePreparationInspection.newStatus,
      resolvePreparationInspection.userId,
      resolvePreparationInspection.comment ?? null,
      'resolve_preparation_inspection',
    );
  }

  async markWorkOrderExecutionStarted(
    markWorkOrderExecutionStarted: ProcessWorkOrderRequest,
  ): Promise<ProcessWorkOrderResponse | null> {
    return this.databaseService.transaction(async (client) => {
      if (markWorkOrderExecutionStarted.newStatus?.startsWith('EN_PROCESO')) {
        await client.query(
          `
            UPDATE work_orders.orden_trabajo
            SET fecha_inicio_campo = COALESCE(fecha_inicio_campo, NOW()),
                updated_at = NOW()
            WHERE id_orden_trabajo = $1::uuid
              AND is_deleted = FALSE;
          `,
          [markWorkOrderExecutionStarted.workOrderId],
        );
      }

      return this.transitionWorkOrderWithClient(
        client,
        markWorkOrderExecutionStarted.workOrderId,
        markWorkOrderExecutionStarted.newStatus,
        markWorkOrderExecutionStarted.userId,
        markWorkOrderExecutionStarted.comment ?? null,
        'mark_work_order_execution_started',
      );
    });
  }

  async addWorkOrderMaterial(
    addWorkOrderMaterial: AddWorkOrderMaterialCommand,
  ): Promise<ProcessWorkOrderResponse | null> {
    return this.databaseService.transaction(async (client) => {
      const result = await client.query<GenericRecordRow>(
        `
          INSERT INTO work_orders.detalle_orden_trabajo_material (
            id_orden_trabajo,
            id_material,
            cantidad,
            costo_unitario,
            codigo,
            nombre,
            created_by
          )
          VALUES ($1::uuid, $2, $3, $4, $5, $6, $7::uuid)
          RETURNING
            id_detalle_material::TEXT AS record_id,
            id_orden_trabajo::TEXT AS work_order_id,
            created_at AS processed_at;
        `,
        [
          addWorkOrderMaterial.workOrderId,
          addWorkOrderMaterial.materialId,
          addWorkOrderMaterial.quantity,
          addWorkOrderMaterial.unitCost,
          addWorkOrderMaterial.codigoMaterial,
          addWorkOrderMaterial.nombreMaterial,
          addWorkOrderMaterial.createdByUserId,
        ],
      );

      if (result.length === 0) {
        throw new RpcException({
          statusCode: statusCode.INTERNAL_SERVER_ERROR,
          message: 'Work order material could not be created.',
        });
      }

      return this.mapGenericResponse(
        'add_work_order_material',
        result[0].record_id,
        result[0].work_order_id,
        addWorkOrderMaterial.createdByUserId,
        result[0].processed_at,
        {
          materialId: addWorkOrderMaterial.materialId,
          quantity: addWorkOrderMaterial.quantity,
          unitCost: addWorkOrderMaterial.unitCost,
        },
      );
    });
  }

  async addAdditionalCost(
    addAdditionalCost: AddAdditionalCostCommand,
  ): Promise<ProcessWorkOrderResponse | null> {
    return this.databaseService.transaction(async (client) => {
      const result = await client.query<GenericRecordRow>(
        `
          INSERT INTO work_orders.costo_adicional_orden (
            id_orden_trabajo,
            concepto,
            cantidad,
            costo_unitario,
            created_by
          )
          VALUES ($1::uuid, $2, $3, $4, $5::uuid)
          RETURNING
            id_costo_adicional::TEXT AS record_id,
            id_orden_trabajo::TEXT AS work_order_id,
            created_at AS processed_at;
        `,
        [
          addAdditionalCost.workOrderId,
          addAdditionalCost.concept,
          addAdditionalCost.quantity,
          addAdditionalCost.unitCost,
          addAdditionalCost.createdByUserId,
        ],
      );

      if (result.length === 0) {
        throw new RpcException({
          statusCode: statusCode.INTERNAL_SERVER_ERROR,
          message: 'Additional cost could not be created.',
        });
      }

      return this.mapGenericResponse(
        'add_additional_cost',
        result[0].record_id,
        result[0].work_order_id,
        addAdditionalCost.createdByUserId,
        result[0].processed_at,
        {
          concept: addAdditionalCost.concept,
          quantity: addAdditionalCost.quantity,
          unitCost: addAdditionalCost.unitCost,
        },
      );
    });
  }

  async addAdditionalCostsBatch(
    cmd: AddAdditionalCostsBatchCommand,
  ): Promise<ProcessWorkOrderBatchResponse | null> {
    return this.databaseService.transaction(async (client) => {
      const items: ProcessWorkOrderResponse[] = [];

      for (const cost of cmd.costs) {
        const result = await client.query<GenericRecordRow>(
          `
            INSERT INTO work_orders.costo_adicional_orden (
              id_orden_trabajo,
              concepto,
              cantidad,
              costo_unitario,
              created_by
            )
            VALUES ($1::uuid, $2, $3, $4, $5::uuid)
            RETURNING
              id_costo_adicional::TEXT AS record_id,
              id_orden_trabajo::TEXT   AS work_order_id,
              created_at               AS processed_at;
          `,
          [
            cmd.workOrderId,
            cost.concept,
            cost.quantity,
            cost.unitCost,
            cmd.createdByUserId,
          ],
        );

        if (result.length === 0) {
          throw new RpcException({
            statusCode: statusCode.INTERNAL_SERVER_ERROR,
            message: `Additional cost "${cost.concept}" could not be inserted.`,
          });
        }

        items.push(
          this.mapGenericResponse(
            'add_additional_cost',
            result[0].record_id,
            result[0].work_order_id,
            cmd.createdByUserId,
            result[0].processed_at,
            {
              concept: cost.concept,
              quantity: cost.quantity,
              unitCost: cost.unitCost,
            },
          ),
        );
      }

      return {
        action: 'add_additional_costs_batch',
        workOrderId: cmd.workOrderId,
        createdByUserId: cmd.createdByUserId,
        processedAt: items[items.length - 1].processedAt,
        count: items.length,
        items,
      };
    });
  }

  async addWorkOrderAttachment(
    addWorkOrderAttachment: AddWorkOrderAttachmentCommand,
  ): Promise<ProcessWorkOrderResponse | null> {
    return this.databaseService.transaction(async (client) => {
      const result = await client.query<GenericRecordRow>(
        `
          INSERT INTO work_orders.adjuntos_orden_trabajo (
            id_orden_trabajo,
            nombre_archivo,
            tipo_adjunto,
            url_archivo,
            created_by,
            codigo_etapa_evidencia
          )
          VALUES ($1::uuid, $2, $3, $4, $5::uuid, $6)
          RETURNING
            id_adjunto::TEXT AS record_id,
            id_orden_trabajo::TEXT AS work_order_id,
            created_at AS processed_at;
        `,
        [
          addWorkOrderAttachment.workOrderId,
          addWorkOrderAttachment.fileName,
          addWorkOrderAttachment.fileType,
          addWorkOrderAttachment.fileUrl,
          addWorkOrderAttachment.createdByUserId,
          addWorkOrderAttachment.evidenceStageCode ?? null,
        ],
      );

      if (result.length === 0) {
        throw new RpcException({
          statusCode: statusCode.INTERNAL_SERVER_ERROR,
          message: 'Work order attachment could not be created.',
        });
      }

      return this.mapGenericResponse(
        'add_work_order_attachment',
        result[0].record_id,
        result[0].work_order_id,
        addWorkOrderAttachment.createdByUserId,
        result[0].processed_at,
        {
          fileName: addWorkOrderAttachment.fileName,
          fileType: addWorkOrderAttachment.fileType,
          fileUrl: addWorkOrderAttachment.fileUrl,
        },
      );
    });
  }

  async createQualityControl(
    createQualityControl: CreateQualityControlCommand,
  ): Promise<ProcessWorkOrderResponse | null> {
    return this.databaseService.transaction(async (client) => {
      const result = await client.query<GenericRecordRow>(
        `
          INSERT INTO work_orders.control_calidad (
            id_orden_trabajo,
            trabajo_aprobado,
            comentarios,
            created_by
          )
          VALUES ($1::uuid, $2, $3, $4::uuid)
          RETURNING
            id_control::TEXT AS record_id,
            id_orden_trabajo::TEXT AS work_order_id,
            created_at AS processed_at;
        `,
        [
          createQualityControl.workOrderId,
          createQualityControl.approved,
          createQualityControl.comments ?? null,
          createQualityControl.createdByUserId,
        ],
      );

      if (result.length === 0) {
        throw new RpcException({
          statusCode: statusCode.INTERNAL_SERVER_ERROR,
          message: 'Quality control could not be created.',
        });
      }

      const snapshot = await this.getOrderSnapshot(
        client,
        createQualityControl.workOrderId,
      );

      return this.mapSnapshotToResponse(
        'create_quality_control',
        result[0].record_id,
        createQualityControl.workOrderId,
        snapshot?.order_code ?? createQualityControl.workOrderId,
        snapshot?.cadastral_key ?? null,
        null,
        null,
        snapshot?.current_status ?? null,
        snapshot?.current_status_name ?? null,
        createQualityControl.createdByUserId,
        createQualityControl.createdByUserId,
        createQualityControl.approved,
        result[0].processed_at,
      );
    });
  }

  async addQualityControlDetail(
    addQualityControlDetail: AddQualityControlDetailCommand,
  ): Promise<ProcessWorkOrderResponse | null> {
    return this.databaseService.transaction(async (client) => {
      const result = await client.query<GenericRecordRow>(
        `
          INSERT INTO work_orders.control_calidad_detalle (
            id_control,
            codigo_item,
            cumple,
            observacion,
            created_by
          )
          VALUES ($1::uuid, $2, $3, $4, $5::uuid)
          RETURNING
            id_detalle::TEXT AS record_id,
            id_control::TEXT AS work_order_id,
            created_at AS processed_at;
        `,
        [
          addQualityControlDetail.controlId,
          addQualityControlDetail.code,
          addQualityControlDetail.passed,
          addQualityControlDetail.comment ?? null,
          addQualityControlDetail.createdByUserId,
        ],
      );

      if (result.length === 0) {
        throw new RpcException({
          statusCode: statusCode.INTERNAL_SERVER_ERROR,
          message: 'Quality control detail could not be created.',
        });
      }

      return this.mapGenericResponse(
        'add_quality_control_detail',
        result[0].record_id,
        addQualityControlDetail.workOrderId,
        addQualityControlDetail.createdByUserId,
        result[0].processed_at,
        {
          code: addQualityControlDetail.code,
          passed: addQualityControlDetail.passed,
        },
      );
    });
  }

  async resolveQualityControl(
    resolveQualityControl: ProcessWorkOrderRequest,
  ): Promise<ProcessWorkOrderResponse | null> {
    return this.transitionWorkOrder(
      resolveQualityControl.workOrderId,
      resolveQualityControl.newStatus,
      resolveQualityControl.userId,
      resolveQualityControl.comment ?? null,
      'resolve_quality_control',
    );
  }

  async completeWorkOrder(
    completeWorkOrder: ProcessWorkOrderRequest,
  ): Promise<ProcessWorkOrderResponse | null> {
    return this.databaseService.transaction(async (client) => {
      await client.query(
        `
          UPDATE work_orders.orden_trabajo
          SET fecha_completada = NOW(),
              usuario_completacion = $2::uuid,
              descripcion_finalizacion = $3,
              updated_at = NOW()
          WHERE id_orden_trabajo = $1::uuid
            AND is_deleted = FALSE;
        `,
        [
          completeWorkOrder.workOrderId,
          completeWorkOrder.userId,
          completeWorkOrder.finalizationDescription?.trim(),
        ],
      );

      return this.transitionWorkOrderWithClient(
        client,
        completeWorkOrder.workOrderId,
        completeWorkOrder.newStatus,
        completeWorkOrder.userId,
        completeWorkOrder.comment ?? null,
        'complete_work_order',
      );
    });
  }

  async registerSatisfactionSurvey(
    registerSatisfactionSurvey: RegisterSatisfactionSurveyCommand,
  ): Promise<ProcessWorkOrderResponse | null> {
    return this.databaseService.transaction(async (client) => {
      const result = await client.query<GenericRecordRow>(
        `
          INSERT INTO work_orders.encuesta_satisfaccion (
            id_orden_trabajo,
            calificacion,
            comentarios,
            created_by
          )
          VALUES ($1::uuid, $2, $3, $4::uuid)
          RETURNING
            id_encuesta::TEXT AS record_id,
            id_orden_trabajo::TEXT AS work_order_id,
            created_at AS processed_at;
        `,
        [
          registerSatisfactionSurvey.workOrderId,
          registerSatisfactionSurvey.rating,
          registerSatisfactionSurvey.comments ?? null,
          registerSatisfactionSurvey.createdByUserId,
        ],
      );

      if (result.length === 0) {
        throw new RpcException({
          statusCode: statusCode.INTERNAL_SERVER_ERROR,
          message: 'Satisfaction survey could not be created.',
        });
      }

      return this.mapGenericResponse(
        'register_satisfaction_survey',
        result[0].record_id,
        result[0].work_order_id,
        registerSatisfactionSurvey.createdByUserId,
        result[0].processed_at,
        { rating: registerSatisfactionSurvey.rating },
      );
    });
  }

  private async transitionWorkOrder(
    workOrderId: string,
    newStatus: string,
    userId: string,
    comment: string | null,
    action: string,
  ): Promise<ProcessWorkOrderResponse | null> {
    return this.databaseService.transaction(async (client) =>
      this.transitionWorkOrderWithClient(
        client,
        workOrderId,
        newStatus,
        userId,
        comment,
        action,
      ),
    );
  }

  private async transitionWorkOrderWithClient(
    client: IDatabaseClient,
    workOrderId: string,
    newStatus: string,
    userId: string,
    comment: string | null,
    action: string,
    metadata?: Record<string, string | number | boolean | null>,
  ): Promise<ProcessWorkOrderResponse | null> {
    // 1. Transicionar la OT
    await client.query(
      `
        SELECT work_orders.fn_cambiar_estado_orden($1::uuid, $2, $3::uuid, $4);
      `,
      [workOrderId, newStatus, userId, comment],
    );

    // Cualquier camino hacia EN_PROCESO* registra el inicio en campo (si aún no se registró)
    if (newStatus.startsWith('EN_PROCESO')) {
      await client.query(
        `
          UPDATE work_orders.orden_trabajo
          SET fecha_inicio_campo = COALESCE(fecha_inicio_campo, NOW()),
              updated_at = NOW()
          WHERE id_orden_trabajo = $1::uuid
            AND is_deleted = FALSE;
        `,
        [workOrderId],
      );
    }

    // Cualquier camino hacia COMPLETADA registra quién y cuándo completó
    if (newStatus.endsWith('COMPLETADA')) {
      await client.query(
        `
          UPDATE work_orders.orden_trabajo
          SET fecha_completada = COALESCE(fecha_completada, NOW()),
              usuario_completacion = COALESCE(usuario_completacion, $2::uuid),
              updated_at = NOW()
          WHERE id_orden_trabajo = $1::uuid
            AND is_deleted = FALSE;
        `,
        [workOrderId, userId],
      );
    }

    // 2. Si la OT viene de acometidas, avanzar la solicitud en la misma transacción
    await this.advanceSolicitudFromOT(client, workOrderId, newStatus, userId);

    const latestHistory = await client.query<TransitionHistoryRow>(
      `
        SELECT
          hist.id_historial::TEXT AS record_id,
          hist.id_orden_trabajo::TEXT AS work_order_id,
          ot.codigo_orden AS order_code,
          ot.clave_catastral AS cadastral_key,
          hist.estado_anterior AS previous_status,
          previous_state.nombre AS previous_status_name,
          hist.estado_nuevo AS new_status,
          new_state.nombre AS new_status_name,
          ot.estado AS current_status,
          current_state.nombre AS current_status_name,
          hist.id_usuario::TEXT AS processed_by_user_id,
          hist.descripcion_cambio AS comment,
          hist.fecha_cambio AS processed_at
        FROM work_orders.historial_estado_orden_trabajo hist
        INNER JOIN work_orders.orden_trabajo ot
          ON ot.id_orden_trabajo = hist.id_orden_trabajo
        LEFT JOIN work_orders.cat_estado_orden previous_state
          ON previous_state.codigo = hist.estado_anterior
        LEFT JOIN work_orders.cat_estado_orden new_state
          ON new_state.codigo = hist.estado_nuevo
        LEFT JOIN work_orders.cat_estado_orden current_state
          ON current_state.codigo = ot.estado
        WHERE hist.id_orden_trabajo = $1::uuid
        ORDER BY hist.id_historial DESC
        LIMIT 1;
      `,
      [workOrderId],
    );

    if (latestHistory.length === 0) {
      throw new RpcException({
        statusCode: statusCode.INTERNAL_SERVER_ERROR,
        message: `The work order ${workOrderId} was processed, but the audit trail could not be loaded.`,
      });
    }

    const history = latestHistory[0];

    return {
      action,
      recordId: history.record_id,
      workOrderId: history.work_order_id,
      orderCode: history.order_code,
      cadastralKey: history.cadastral_key ?? undefined,
      previousStatus: history.previous_status ?? undefined,
      previousStatusName: history.previous_status_name ?? undefined,
      newStatus: history.new_status,
      newStatusName: history.new_status_name ?? undefined,
      currentStatus: history.current_status,
      currentStatusName: history.current_status_name ?? undefined,
      createdByUserId: userId,
      processedByUserId: history.processed_by_user_id,
      comment: history.comment ?? undefined,
      processedAt: history.processed_at,
      metadata,
    };
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Hook automático: avanza tramites.solicitud cuando la OT ligada cambia
  // de estado. Se ejecuta dentro de la transacción padre.
  // ─────────────────────────────────────────────────────────────────────────
  private async advanceSolicitudFromOT(
    client: IDatabaseClient,
    workOrderId: string,
    newStatus: string,
    userId: string,
  ): Promise<void> {
    // ── Estados de OT que deben reflejarse en la solicitud de acometidas ────
    // Incluye tanto los estados genéricos como los diferenciados por tipo.
    const RELEVANT = new Set([
      // Genéricos (retrocompatibilidad)
      'EN_PROCESO',
      'EJECUTADA',
      'COMPLETADA',
      // Flujo INSPECCION (exclusivo acometidas)
      'EN_PROCESO_INSPECCION',
      'INSPECCION_EJECUTADA',
      'INSPECCION_COMPLETADA',
      // Flujo INSTALACION (exclusivo acometidas)
      'EN_PROCESO_INSTALACION',
      'INSTALACION_EJECUTADA',
      'INSTALACION_COMPLETADA',
    ]);
    if (!RELEVANT.has(newStatus)) return;

    // Obtener datos de la OT: origen, id_entidad_origen, tipo de trabajo
    const rows = await client.query<{
      origen: string;
      id_entidad_origen: string | null;
      tipo_trabajo_nombre: string;
      estado_solicitud: string | null;
    }>(
      `
        SELECT
          ot.origen,
          ot.id_entidad_origen::TEXT,
          tt.nombre AS tipo_trabajo_nombre,
          sol.estado AS estado_solicitud
        FROM work_orders.orden_trabajo ot
        JOIN work_orders.tipo_trabajo tt ON tt.id_tipo_trabajo = ot.id_tipo_trabajo
        LEFT JOIN tramites.solicitud sol ON sol.id_solicitud = ot.id_entidad_origen
        WHERE ot.id_orden_trabajo = $1::uuid
        LIMIT 1;
      `,
      [workOrderId],
    );

    if (rows.length === 0) return;
    const row = rows[0];

    // Solo aplica a OTs originadas por el módulo de Acometidas
    if (
      row.origen !== 'SOLICITUD' ||
      !row.id_entidad_origen ||
      !row.estado_solicitud
    )
      return;

    const nombreTipo = (row.tipo_trabajo_nombre ?? '').trim().toUpperCase();
    const esInspeccion =
      nombreTipo.includes('INSPECCION') ||
      nombreTipo.includes('INSPECCIÓN') ||
      nombreTipo.includes('FACTIBILIDAD');
    const esInstalacion =
      nombreTipo.includes('INSTALACION') ||
      nombreTipo.includes('INSTALACIÓN') ||
      nombreTipo.includes('MEDIDOR');

    // ── Tabla de avance automático (estados diferenciados + genéricos) ───────
    //
    // Flujo INSPECCION:
    //   OT → EN_PROCESO_INSPECCION  + solicitud en ORDEN_INSPECCION_EMITIDA → INSPECCION_EN_PROCESO
    //   OT → INSPECCION_EJECUTADA   + solicitud en INSPECCION_EN_PROCESO    → INFORME_EN_REVISION
    //   OT → INSPECCION_COMPLETADA  + solicitud en INSPECCION_EN_PROCESO    → INFORME_EN_REVISION
    //   [Retrocompat] OT → EN_PROCESO + ORDEN_INSPECCION_EMITIDA            → INSPECCION_EN_PROCESO
    //   [Retrocompat] OT → EJECUTADA/COMPLETADA + INSPECCION_EN_PROCESO     → INFORME_EN_REVISION
    //
    // Flujo INSTALACION:
    //   OT → EN_PROCESO_INSTALACION  + solicitud en OT_INSTALACION_EMITIDA  → INSTALACION_EN_PROCESO
    //   OT → INSTALACION_EJECUTADA   + solicitud en INSTALACION_EN_PROCESO  → INSTALACION_COMPLETADA
    //   OT → INSTALACION_COMPLETADA  + solicitud en INSTALACION_EN_PROCESO  → INSTALACION_COMPLETADA
    //   [Retrocompat] OT → EN_PROCESO + OT_INSTALACION_EMITIDA              → INSTALACION_EN_PROCESO
    //   [Retrocompat] OT → COMPLETADA + INSTALACION_EN_PROCESO              → INSTALACION_COMPLETADA
    let nuevoEstadoSolicitud: string | null = null;

    if (esInspeccion) {
      if (
        (newStatus === 'EN_PROCESO_INSPECCION' || newStatus === 'EN_PROCESO') &&
        row.estado_solicitud === 'ORDEN_INSPECCION_EMITIDA'
      ) {
        nuevoEstadoSolicitud = 'INSPECCION_EN_PROCESO';
      } else if (
        (newStatus === 'INSPECCION_EJECUTADA' ||
          newStatus === 'INSPECCION_COMPLETADA' ||
          newStatus === 'EJECUTADA' ||
          newStatus === 'COMPLETADA') &&
        row.estado_solicitud === 'INSPECCION_EN_PROCESO'
      ) {
        // EJECUTADA/COMPLETADA llevan a INFORME_EN_REVISION para que el analista
        // decida manualmente si INFORME_APROBADO o RECHAZADA_TECNICA
        nuevoEstadoSolicitud = 'INFORME_EN_REVISION';
      }
    } else if (esInstalacion) {
      if (
        (newStatus === 'EN_PROCESO_INSTALACION' ||
          newStatus === 'EN_PROCESO') &&
        row.estado_solicitud === 'OT_INSTALACION_EMITIDA'
      ) {
        nuevoEstadoSolicitud = 'INSTALACION_EN_PROCESO';
      } else if (
        newStatus === 'COMPLETADA' &&
        row.estado_solicitud === 'INSTALACION_EN_PROCESO'
      ) {
        nuevoEstadoSolicitud = 'INSTALACION_COMPLETADA';
      }
    }

    if (!nuevoEstadoSolicitud) return;

    // Ejecutar la transición atómica de la solicitud usando la función existente
    await client.query(
      `
        SELECT tramites.fn_cambiar_estado_solicitud(
          $1::uuid,
          $2,
          $3::uuid,
          $4,
          '{}'::jsonb
        );
      `,
      [
        row.id_entidad_origen,
        nuevoEstadoSolicitud,
        userId,
        `Avance automático por OT ${workOrderId} → ${newStatus}`,
      ],
    );
  }

  private async getOrderSnapshot(
    client: IDatabaseClient,
    workOrderId: string,
  ): Promise<OrderSnapshot | null> {
    const result = await client.query<OrderSnapshot>(
      `
        SELECT
          ot.id_orden_trabajo::TEXT        AS work_order_id,
          ot.codigo_orden                  AS order_code,
          ot.clave_catastral               AS cadastral_key,
          ot.estado                        AS current_status,
          ceo.nombre                       AS current_status_name,
          ot.created_by::TEXT              AS created_by_user_id,
          ot.usuario_asignado::TEXT        AS assigned_user_id,
          ot.usuario_completacion::TEXT    AS completion_user_id,
          ot.created_at,
          ot.fecha_asignacion              AS assigned_at,
          ot.fecha_completada              AS completed_at
        FROM  work_orders.orden_trabajo   ot
        JOIN  work_orders.cat_estado_orden ceo ON ceo.codigo = ot.estado
        WHERE ot.id_orden_trabajo = $1::uuid
        LIMIT 1;
      `,
      [workOrderId],
    );

    return result.length > 0 ? result[0] : null;
  }

  private mapSnapshotToResponse(
    action: string,
    recordId: string,
    workOrderId: string,
    orderCode: string,
    cadastralKey: string | null,
    previousStatus: string | null,
    previousStatusName: string | null,
    newStatus: string | null,
    newStatusName: string | null,
    createdByUserId: string,
    processedByUserId: string,
    approved: boolean | null,
    processedAt: Date,
    metadata?: Record<string, string | number | boolean | null>,
    currentStatus?: string | null,
    currentStatusName?: string | null,
  ): ProcessWorkOrderResponse {
    return {
      action,
      recordId,
      workOrderId,
      orderCode,
      cadastralKey: cadastralKey ?? undefined,
      previousStatus: previousStatus ?? undefined,
      previousStatusName: previousStatusName ?? undefined,
      newStatus: newStatus ?? undefined,
      newStatusName: newStatusName ?? undefined,
      currentStatus: currentStatus ?? newStatus ?? undefined,
      currentStatusName: currentStatusName ?? newStatusName ?? undefined,
      createdByUserId,
      processedByUserId,
      approved: approved ?? undefined,
      processedAt,
      metadata,
    };
  }

  private mapGenericResponse(
    action: string,
    recordId: string,
    workOrderId: string,
    createdByUserId: string,
    processedAt: Date,
    metadata?: Record<string, string | number | boolean | null>,
  ): ProcessWorkOrderResponse {
    return {
      action,
      recordId,
      workOrderId,
      createdByUserId,
      processedByUserId: createdByUserId,
      processedAt,
      metadata,
    };
  }

  async addWorkerToWorkOrder(
    cmd: AddWorkerToWorkOrderCommand,
  ): Promise<ProcessWorkOrderResponse | null> {
    return this.databaseService.transaction(async (client) => {
      if (cmd.isResponsible) {
        await client.query(
          `
            UPDATE work_orders.asignacion_trabajador_orden
            SET es_responsable = FALSE,
                updated_at     = NOW()
            WHERE id_orden_trabajo = $1::uuid
              AND id_trabajador   <> $2::uuid
              AND es_responsable   = TRUE
              AND is_deleted       = FALSE;
          `,
          [cmd.workOrderId, cmd.workerId],
        );
      }

      const result = await client.query<GenericRecordRow>(
        `
          INSERT INTO work_orders.asignacion_trabajador_orden (
            id_orden_trabajo,
            id_trabajador,
            id_rol,
            es_responsable,
            origen_asignacion,
            created_by
          )
          SELECT
            $1::uuid,
            $2::uuid,
            $3,
            $4,
            CASE WHEN ot.id_cuadrilla_asignada IS NOT NULL THEN 'REFUERZO' ELSE 'INDIVIDUAL' END,
            $5::uuid
          FROM work_orders.orden_trabajo ot
          WHERE ot.id_orden_trabajo = $1::uuid
            AND ot.is_deleted = FALSE
          ON CONFLICT (id_orden_trabajo, id_trabajador) DO UPDATE
            SET is_deleted        = FALSE,
                deleted_at        = NULL,
                id_rol            = EXCLUDED.id_rol,
                es_responsable    = EXCLUDED.es_responsable,
                origen_asignacion = CASE
                  WHEN work_orders.asignacion_trabajador_orden.id_asignacion_cuadrilla IS NOT NULL
                       AND work_orders.asignacion_trabajador_orden.is_deleted = FALSE
                  THEN work_orders.asignacion_trabajador_orden.origen_asignacion
                  ELSE EXCLUDED.origen_asignacion
                END,
                updated_at        = NOW()
          RETURNING
            id_asignacion::TEXT AS record_id,
            id_orden_trabajo::TEXT AS work_order_id,
            created_at AS processed_at;
        `,
        [
          cmd.workOrderId,
          cmd.workerId,
          cmd.roleId ?? null,
          cmd.isResponsible ?? false,
          cmd.assignedByUserId,
        ],
      );

      if (result.length === 0) {
        throw new RpcException({
          statusCode: statusCode.INTERNAL_SERVER_ERROR,
          message: 'Worker could not be added to work order.',
        });
      }

      // Si es responsable, actualizar usuario_asignado en la OT (desnormalización para búsquedas rápidas)
      if (cmd.isResponsible) {
        await client.query(
          `
            UPDATE work_orders.orden_trabajo
            SET usuario_asignado    = $2::uuid,
                usuario_asignacion  = $3::uuid,
                fecha_asignacion    = COALESCE(fecha_asignacion, NOW()),
                updated_at          = NOW()
            WHERE id_orden_trabajo = $1::uuid
              AND is_deleted = FALSE;
          `,
          [cmd.workOrderId, cmd.workerId, cmd.assignedByUserId],
        );
      }

      return this.mapGenericResponse(
        'add_worker_to_work_order',
        result[0].record_id,
        result[0].work_order_id,
        cmd.assignedByUserId,
        result[0].processed_at,
        {
          workerId: cmd.workerId,
          roleId: cmd.roleId ?? null,
          isResponsible: cmd.isResponsible ?? false,
        },
      );
    });
  }

  async addWorkOrderMaterialsBatch(
    cmd: AddWorkOrderMaterialsBatchCommand,
  ): Promise<ProcessWorkOrderBatchResponse | null> {
    return this.databaseService.transaction(async (client) => {
      const items: ProcessWorkOrderResponse[] = [];

      for (const material of cmd.materials) {
        const result = await client.query<GenericRecordRow>(
          `
            INSERT INTO work_orders.detalle_orden_trabajo_material (
              id_orden_trabajo,
              id_material,
              cantidad,
              costo_unitario,
              codigo,
              nombre,
              created_by
            )
            VALUES ($1::uuid, $2, $3, $4, $5, $6, $7::uuid)
            RETURNING
              id_detalle_material::TEXT AS record_id,
              id_orden_trabajo::TEXT    AS work_order_id,
              created_at                AS processed_at;
          `,
          [
            cmd.workOrderId,
            material.materialId,
            material.quantity,
            material.unitCost,
            material.codigoMaterial,
            material.nombreMaterial,
            cmd.createdByUserId,
          ],
        );

        if (result.length === 0) {
          throw new RpcException({
            statusCode: statusCode.INTERNAL_SERVER_ERROR,
            message: `Material ${material.materialId} could not be inserted.`,
          });
        }

        items.push(
          this.mapGenericResponse(
            'add_work_order_material',
            result[0].record_id,
            result[0].work_order_id,
            cmd.createdByUserId,
            result[0].processed_at,
            {
              materialId: material.materialId,
              quantity: material.quantity,
              unitCost: material.unitCost,
              codigoMaterial: material.codigoMaterial,
              nombreMaterial: material.nombreMaterial,
            },
          ),
        );
      }

      return {
        action: 'add_work_order_materials_batch',
        workOrderId: cmd.workOrderId,
        createdByUserId: cmd.createdByUserId,
        processedAt: items[items.length - 1].processedAt,
        count: items.length,
        items,
      };
    });
  }

  async addWorkersBatchToWorkOrder(
    cmd: AddWorkersBatchToWorkOrderCommand,
  ): Promise<ProcessWorkOrderBatchResponse | null> {
    return this.databaseService.transaction(async (client) => {
      const items: ProcessWorkOrderResponse[] = [];

      for (const worker of cmd.workers) {
        if (worker.isResponsible) {
          await client.query(
            `
              UPDATE work_orders.asignacion_trabajador_orden
              SET es_responsable = FALSE,
                  updated_at     = NOW()
              WHERE id_orden_trabajo = $1::uuid
                AND id_trabajador   <> $2::uuid
                AND es_responsable   = TRUE
                AND is_deleted       = FALSE;
            `,
            [cmd.workOrderId, worker.workerId],
          );
        }

        const result = await client.query<GenericRecordRow>(
          `
            INSERT INTO work_orders.asignacion_trabajador_orden (
              id_orden_trabajo,
              id_trabajador,
              id_rol,
              es_responsable,
              origen_asignacion,
              created_by
            )
            SELECT
              $1::uuid,
              $2::uuid,
              $3,
              $4,
              CASE WHEN ot.id_cuadrilla_asignada IS NOT NULL THEN 'REFUERZO' ELSE 'INDIVIDUAL' END,
              $5::uuid
            FROM work_orders.orden_trabajo ot
            WHERE ot.id_orden_trabajo = $1::uuid
              AND ot.is_deleted = FALSE
            ON CONFLICT (id_orden_trabajo, id_trabajador) DO UPDATE
              SET is_deleted        = FALSE,
                  deleted_at        = NULL,
                  id_rol            = EXCLUDED.id_rol,
                  es_responsable    = EXCLUDED.es_responsable,
                  origen_asignacion = CASE
                    WHEN work_orders.asignacion_trabajador_orden.id_asignacion_cuadrilla IS NOT NULL
                         AND work_orders.asignacion_trabajador_orden.is_deleted = FALSE
                    THEN work_orders.asignacion_trabajador_orden.origen_asignacion
                    ELSE EXCLUDED.origen_asignacion
                  END,
                  updated_at        = NOW()
            RETURNING
              id_asignacion::TEXT      AS record_id,
              id_orden_trabajo::TEXT   AS work_order_id,
              created_at               AS processed_at;
          `,
          [
            cmd.workOrderId,
            worker.workerId,
            worker.roleId ?? null,
            worker.isResponsible ?? false,
            cmd.assignedByUserId,
          ],
        );

        if (result.length === 0) {
          throw new RpcException({
            statusCode: statusCode.INTERNAL_SERVER_ERROR,
            message: `Worker ${worker.workerId} could not be added.`,
          });
        }

        // Si es responsable, actualizar el campo desnormalizado de la OT
        if (worker.isResponsible) {
          await client.query(
            `
              UPDATE work_orders.orden_trabajo
              SET usuario_asignado   = $2::uuid,
                  usuario_asignacion = $3::uuid,
                  fecha_asignacion   = COALESCE(fecha_asignacion, NOW()),
                  updated_at         = NOW()
              WHERE id_orden_trabajo = $1::uuid
                AND is_deleted = FALSE;
            `,
            [cmd.workOrderId, worker.workerId, cmd.assignedByUserId],
          );
        }

        items.push(
          this.mapGenericResponse(
            'add_worker_to_work_order',
            result[0].record_id,
            result[0].work_order_id,
            cmd.assignedByUserId,
            result[0].processed_at,
            {
              workerId: worker.workerId,
              roleId: worker.roleId ?? null,
              isResponsible: worker.isResponsible ?? false,
            },
          ),
        );
      }

      return {
        action: 'add_workers_batch_to_work_order',
        workOrderId: cmd.workOrderId,
        createdByUserId: cmd.assignedByUserId,
        processedAt: items[items.length - 1].processedAt,
        count: items.length,
        items,
      };
    });
  }

  async removeWorkerFromWorkOrder(
    cmd: RemoveWorkerFromWorkOrderCommand,
  ): Promise<ProcessWorkOrderResponse | null> {
    return this.databaseService.transaction(async (client) => {
      const result = await client.query<GenericRecordRow>(
        `
          UPDATE work_orders.asignacion_trabajador_orden
          SET is_deleted  = TRUE,
              deleted_at  = NOW(),
              updated_at  = NOW()
          WHERE id_orden_trabajo = $1::uuid
            AND id_trabajador    = $2::uuid
            AND is_deleted = FALSE
          RETURNING
            id_asignacion::TEXT AS record_id,
            id_orden_trabajo::TEXT AS work_order_id,
            updated_at AS processed_at;
        `,
        [cmd.workOrderId, cmd.workerId],
      );

      if (result.length === 0) {
        throw new RpcException({
          statusCode: statusCode.NOT_FOUND,
          message: 'Worker assignment not found or already removed.',
        });
      }

      // Si era el responsable, limpiar usuario_asignado de la OT
      await client.query(
        `
          UPDATE work_orders.orden_trabajo
          SET usuario_asignado = NULL,
              updated_at       = NOW()
          WHERE id_orden_trabajo = $1::uuid
            AND usuario_asignado = $2::uuid
            AND is_deleted = FALSE;
        `,
        [cmd.workOrderId, cmd.workerId],
      );

      return this.mapGenericResponse(
        'remove_worker_from_work_order',
        result[0].record_id,
        result[0].work_order_id,
        cmd.removedByUserId,
        result[0].processed_at,
        { workerId: cmd.workerId },
      );
    });
  }

  async getOrdenTrabajoDetalleByNumeroOrden(
    numeroOrden: string,
    user?: UserParams,
  ): Promise<OrdenTrabajoDetalle | null> {
    const filterUserId = WorkOrderUserPolicy.resolveScopeUserId(user);
    const query: string = /*sql*/ `
        SELECT
            -- ── Identificación ────────────────────────────────────────────────────────
            ot.id_orden_trabajo,
            ot.codigo_orden,
            ot.numero_secuencial,
            ot.version,
            ot.estado,
            ceo.nombre                                                      AS estado_label,
            ceo.descripcion                                                 AS estado_descripcion,
            ot.origen,
            coo.nombre                                                      AS origen_label,
            ot.codigo_entidad_origen                                        AS codigo_entidad_origen,
            ot.id_entidad_origen,

            -- ── Clasificación ─────────────────────────────────────────────────────────
            ot.id_tipo_trabajo,
            tt.nombre                                                       AS tipo_trabajo,
            tt.descripcion                                                  AS tipo_trabajo_descripcion,
            dep.id_departamento,
            dep.nombre                                                      AS departamento,
            ot.id_prioridad,
            pot.nivel                                                       AS prioridad,
            pot.sla_horas,

            -- ── Ubicación ─────────────────────────────────────────────────────────────
            ot.direccion,
            ot.ubicacion_detalles,
            ot.clave_catastral,
            CASE
                WHEN a.acometida_id IS NOT NULL THEN
                    jsonb_build_object(
                        'connection_id',      a.acometida_id,
                        'rate_id',            t.tarifa_id,
                        'rate_name',          t.descripcion,
                        'category_id',        cat.categoria_id,
                        'category_name',      cat.nombre,
                        'address',            a.direccion,
                        'meter_number',       a.numero_medidor,
                        'sector',             a.sector,
                        'account',            a.cuenta,
                        'location', CASE
                                        WHEN a.coordenadas IS NOT NULL THEN
                                          jsonb_build_object(
                                              'lat', public.ST_Y(a.coordenadas),
                                              'lng', public.ST_X(a.coordenadas)
                                          )
                                        ELSE NULL
                                    END
                    )
                ELSE NULL
            END                                                             AS "acometida",
            CASE
                WHEN e.empresa_id IS NOT NULL THEN
                    jsonb_build_object(
                        'company_id', e.empresa_id,
                        'commercial_name', e.nombre_comercial,
                        'business_name', e.razon_social,
                        'ruc', e.ruc,
                        'address', e.direccion,
                        'parish_id', e.parroquia_id,
                        'country', e.pais,
                        'client_id', e.cliente_id,
                        'phones', ccc.phones,
                        'emails', ccc.correos
                    )
                ELSE NULL
            END                                                             AS "company",

            -- Person Data (if applicable)
            CASE
                WHEN ci.ciudadano_id IS NOT NULL THEN
                    jsonb_build_object(
                        'person_id', ci.ciudadano_id,
                        'first_name', ci.nombres,
                        'last_name', ci.apellidos,
                        'birth_date', ci.fecha_nacimiento,
                        'is_deceased', ci.fallecido,
                        'gender_id', ci.sexo_id,
                        'civil_status_id', ci.estado_civil_id,
                        'profession_id', ci.profesion_id,
                        'parish_id', ci.parroquia_id,
                        'address', ci.direccion,
                        'country', ci.pais_origen,
                        'phones', ccc.phones,
                        'emails', ccc.correos
                    )
                ELSE NULL
            END                                                             AS "person",
            public.ST_AsText(ot.geom_punto)                                 AS coordenadas_punto,
            public.ST_AsText(ot.geom_trazado)                               AS coordenadas_trazado,
            public.ST_AsText(ot.geom_area)                                  AS coordenadas_area,
            public.ST_Y(ot.geom_punto)                                      AS latitud,
            public.ST_X(ot.geom_punto)                                      AS longitud,

            -- ── Descripción y Metadata ────────────────────────────────────────────────
            ot.descripcion,
            ot.descripcion_finalizacion,
            ot.metadata,

            -- ── Métricas de tiempo ────────────────────────────────────────────────────
            ot.fecha_creacion,
            LPAD(EXTRACT(DAY FROM ot.fecha_creacion)::TEXT, 2, '0') || ' de ' ||
            CASE EXTRACT(MONTH FROM ot.fecha_creacion)
                WHEN 1  THEN 'enero'      WHEN 2  THEN 'febrero'   WHEN 3  THEN 'marzo'
                WHEN 4  THEN 'abril'      WHEN 5  THEN 'mayo'      WHEN 6  THEN 'junio'
                WHEN 7  THEN 'julio'      WHEN 8  THEN 'agosto'    WHEN 9  THEN 'septiembre'
                WHEN 10 THEN 'octubre'    WHEN 11 THEN 'noviembre' WHEN 12 THEN 'diciembre'
            END || ', ' || EXTRACT(YEAR FROM ot.fecha_creacion)::TEXT       AS fecha_creacion_es,
            ot.fecha_asignacion,
            COALESCE(ot.fecha_inicio_campo, ini_h.fecha_cambio)             AS fecha_inicio_campo,
            ot.fecha_completada,
            ot.created_at,
            ot.updated_at,
            EXTRACT(DAY FROM (COALESCE(ot.fecha_completada, NOW()) - ot.fecha_creacion))::INT
                                                                            AS dias_en_proceso,
            (EXTRACT(EPOCH FROM (COALESCE(ot.fecha_completada, NOW()) - ot.fecha_creacion)) / 3600)
                ::NUMERIC(10,2)                                             AS horas_totales_proceso,
            (EXTRACT(EPOCH FROM (ot.fecha_asignacion - ot.fecha_creacion)) / 3600)
                ::NUMERIC(10,2)                                             AS horas_hasta_asignacion,
            (EXTRACT(EPOCH FROM (ot.fecha_completada - COALESCE(ot.fecha_inicio_campo, ini_h.fecha_cambio))) / 3600)
                ::NUMERIC(10,2)                                             AS horas_ejecucion_campo,

            -- ── SLA ───────────────────────────────────────────────────────────────────
            ot.escala_supervisor,
            ot.motivo_escalamiento,
            CASE
                WHEN ot.fecha_completada IS NOT NULL
                    THEN (ot.fecha_completada <= ot.fecha_creacion + (pot.sla_horas || ' hours')::INTERVAL)
                ELSE (NOW() <= ot.fecha_creacion + (pot.sla_horas || ' hours')::INTERVAL)
            END                                                             AS cumple_sla,
            CASE
                WHEN (EXTRACT(EPOCH FROM (COALESCE(ot.fecha_completada, NOW()) - ot.fecha_creacion)) / 3600) > pot.sla_horas
                    THEN TRUE
                ELSE FALSE
            END                                                             AS sla_vencido,
            (pot.sla_horas - (EXTRACT(EPOCH FROM (COALESCE(ot.fecha_completada, NOW()) - ot.fecha_creacion)) / 3600))
                ::NUMERIC(10,2)                                             AS horas_restantes_sla,

            -- ── Último movimiento ─────────────────────────────────────────────────────
            ult_h.fecha_cambio                                              AS ultimo_movimiento,
            ult_h.descripcion_cambio                                        AS ultimo_comentario,
            ult_h.estado_nuevo                                              AS ultimo_estado_codigo,

            -- ── Asignación operativa ──────────────────────────────────────────────────
            CASE
                WHEN ot.usuario_asignado IS NOT NULL THEN 'INDIVIDUAL'
                ELSE 'SIN_ASIGNAR'
            END                                                             AS tipo_asignacion,

            -- Inspector / técnico individual asignado
            ot.usuario_asignado                                             AS id_usuario_asignado,
            ua.username                                                     AS inspector_username,
            NULLIF(TRIM(CONCAT(emp_asig.nombres, ' ', emp_asig.apellidos)), '')
                                                                            AS inspector_nombre,

            -- Responsable de asignación administrativa
            ot.usuario_asignacion                                           AS id_usuario_asignacion,
            u_asig_adm.username                                             AS asignador_username,
            NULLIF(TRIM(CONCAT(emp_asig_adm.nombres, ' ', emp_asig_adm.apellidos)), '')
                                                                            AS nombre_asignador,

            -- Responsable de cierre
            ot.usuario_completacion                                         AS id_usuario_completacion,
            u_cierre.username                                               AS completador_username,
            NULLIF(TRIM(CONCAT(emp_cierre.nombres, ' ', emp_cierre.apellidos)), '')
                                                                            AS nombre_completador,

            -- Creador de la orden
            ot.created_by                                                   AS id_usuario_creador,
            uc.username                                                     AS creador_username,
            NULLIF(TRIM(CONCAT(emp_crea.nombres, ' ', emp_crea.apellidos)), '')
                                                                            AS creador_nombre,

            -- ── Cliente vinculado ─────────────────────────────────────────────────────
            ot.id_cliente,

            -- ── Personal asignado directamente a la OT ────────────────────────────────
            COALESCE(
                (SELECT jsonb_agg(
                    jsonb_build_object(
                        'id_asignacion',     ato.id_asignacion,
                        'id_trabajador',     ato.id_trabajador,
                        'username',          u_ato.username,
                        'nombre_trabajador', NULLIF(TRIM(CONCAT(emp_ato.nombres, ' ', emp_ato.apellidos)), ''),
                        'id_rol',            ato.id_rol,
                        'rol',               rt_ato.nombre,
                        'es_responsable',    ato.es_responsable,
                        'fecha_asignacion',  ato.fecha_asignacion
                    ) ORDER BY ato.es_responsable DESC, ato.fecha_asignacion ASC
                )
                FROM work_orders.asignacion_trabajador_orden ato
                LEFT JOIN public.usuarios            u_ato   ON u_ato.usuario_id   = ato.id_trabajador
                LEFT JOIN public.empleados           emp_ato ON emp_ato.usuario_id = ato.id_trabajador
                LEFT JOIN work_orders.rol_trabajador rt_ato  ON rt_ato.id_rol      = ato.id_rol
                WHERE ato.id_orden_trabajo = ot.id_orden_trabajo
                  AND ato.is_deleted       = FALSE),
                '[]'::jsonb
            )                                                               AS personal_asignado,

            -- ── Materiales utilizados agrupados como JSON array ───────────────────────
            COALESCE(
                (SELECT jsonb_agg(
                    jsonb_build_object(
                        'id_detalle',       dotm.id_detalle_material,
                        'id_material',      dotm.id_material,
                        'cantidad',         dotm.cantidad,
                        'costo_unitario',   dotm.costo_unitario,
                        'codigo_material',  dotm.codigo,
                        'nombre_material',  dotm.nombre,
                        'subtotal',         dotm.subtotal
                    ) ORDER BY dotm.created_at ASC
                )
                FROM work_orders.detalle_orden_trabajo_material dotm
                WHERE dotm.id_orden_trabajo = ot.id_orden_trabajo
                  AND dotm.is_deleted       = FALSE),
                '[]'::jsonb
            )                                                               AS materiales,

            -- ── Adjuntos / Evidencias fotográficas agrupados como JSON array ──────────
            COALESCE(
                (SELECT jsonb_agg(
                    jsonb_build_object(
                        'id_adjunto',       aot.id_adjunto,
                        'nombre_archivo',   aot.nombre_archivo,
                        'url',              aot.url_archivo,
                        'tipo_adjunto',     aot.tipo_adjunto,
                        'evidence_step',    aot.codigo_etapa_evidencia,
                        'mime_type',        aot.mime_type,
                        'fecha_carga',      aot.created_at
                    ) ORDER BY aot.created_at ASC
                )
                FROM work_orders.adjuntos_orden_trabajo aot
                WHERE aot.id_orden_trabajo = ot.id_orden_trabajo
                  AND aot.is_deleted       = FALSE),
                '[]'::jsonb
            )                                                               AS adjuntos,

            -- ── Observaciones / Bitácora de campo agrupadas como JSON array ───────────
            COALESCE(
                (SELECT jsonb_agg(
                    jsonb_build_object(
                        'id_observacion',   oot.id_observacion,
                        'texto',            oot.texto,
                        'fecha',            oot.created_at,
                        'autor_id',         oot.created_by,
                        'autor_username',   u_oot.username,
                        'autor_nombre',     NULLIF(TRIM(CONCAT(emp_oot.nombres, ' ', emp_oot.apellidos)), '')
                    ) ORDER BY oot.created_at ASC
                )
                FROM work_orders.observaciones_orden_trabajo oot
                LEFT JOIN public.usuarios  u_oot   ON u_oot.usuario_id   = oot.created_by
                LEFT JOIN public.empleados emp_oot ON emp_oot.usuario_id = oot.created_by
                WHERE oot.id_orden_trabajo = ot.id_orden_trabajo
                  AND oot.is_deleted       = FALSE),
                '[]'::jsonb
            )                                                               AS observaciones,

            -- ── Costos adicionales agrupados como JSON array ──────────────────────────
            COALESCE(
                (SELECT jsonb_agg(
                    jsonb_build_object(
                        'id_costo',         cao.id_costo_adicional,
                        'concepto',         cao.concepto,
                        'cantidad',         cao.cantidad,
                        'costo_unitario',   cao.costo_unitario,
                        'total',            cao.total
                    ) ORDER BY cao.created_at ASC
                )
                FROM work_orders.costo_adicional_orden cao
                WHERE cao.id_orden_trabajo = ot.id_orden_trabajo
                  AND cao.is_deleted       = FALSE),
                '[]'::jsonb
            )                                                               AS costos_adicionales,

            -- ── Resumen de costos ─────────────────────────────────────────────────────
            (SELECT COALESCE(SUM(m.subtotal), 0) FROM work_orders.detalle_orden_trabajo_material m WHERE m.id_orden_trabajo = ot.id_orden_trabajo AND m.is_deleted = FALSE)
                ::NUMERIC(12,2)                                             AS costo_total_materiales,
            (SELECT COALESCE(SUM(c.total), 0) FROM work_orders.costo_adicional_orden c WHERE c.id_orden_trabajo = ot.id_orden_trabajo AND c.is_deleted = FALSE)
                ::NUMERIC(12,2)                                             AS costo_total_adicionales,
            (
                (SELECT COALESCE(SUM(m.subtotal), 0) FROM work_orders.detalle_orden_trabajo_material m WHERE m.id_orden_trabajo = ot.id_orden_trabajo AND m.is_deleted = FALSE) +
                (SELECT COALESCE(SUM(c.total), 0) FROM work_orders.costo_adicional_orden c WHERE c.id_orden_trabajo = ot.id_orden_trabajo AND c.is_deleted = FALSE)
            )::NUMERIC(12,2)                                                AS costo_total_orden,

            -- ── Checklist / Inspección de Preparación ─────────────────────────────────
            ic.id_inspeccion,
            ic.pasa_revision                                                AS checklist_aprobado,
            ic.observaciones                                                AS observaciones_checklist,
            (SELECT COUNT(*) FROM work_orders.inspeccion_preparacion ip
             WHERE ip.id_orden_trabajo = ot.id_orden_trabajo
               AND ip.pasa_revision    = FALSE
            )::INT                                                          AS rechazos_checklist,
            COALESCE(
                (SELECT jsonb_agg(
                    jsonb_build_object(
                        'id_detalle',  ipd.id_detalle,
                        'codigo_item', ipd.codigo_item,
                        'nombre_item', cci.nombre,
                        'cumple',      ipd.cumple,
                        'observacion', ipd.observacion,
                        'fecha',       ipd.created_at
                    ) ORDER BY ipd.created_at ASC
                )
                FROM work_orders.inspeccion_preparacion_detalle ipd
                LEFT JOIN work_orders.cat_checklist_item cci ON cci.codigo = ipd.codigo_item
                WHERE ipd.id_inspeccion = ic.id_inspeccion
                  AND ipd.is_deleted    = FALSE),
                '[]'::jsonb
            )                                                               AS inspeccion_detalles,

            -- ── Control de Calidad ────────────────────────────────────────────────────
            cc.id_control,
            cc.trabajo_aprobado                                             AS calidad_aprobada,
            cc.comentarios                                                  AS comentarios_calidad,
            (SELECT COUNT(*) FROM work_orders.control_calidad cq
             WHERE cq.id_orden_trabajo = ot.id_orden_trabajo
               AND cq.trabajo_aprobado = FALSE
               AND cq.is_deleted       = FALSE
            )::INT                                                          AS rechazos_calidad,
            COALESCE(
                (SELECT jsonb_agg(
                    jsonb_build_object(
                        'id_detalle',  ccd.id_detalle,
                        'codigo_item', ccd.codigo_item,
                        'nombre_item', cic.nombre,
                        'cumple',      ccd.cumple,
                        'observacion', ccd.observacion,
                        'fecha',       ccd.created_at
                    ) ORDER BY ccd.created_at ASC
                )
                FROM work_orders.control_calidad_detalle ccd
                LEFT JOIN work_orders.cat_item_calidad cic ON cic.codigo = ccd.codigo_item
                WHERE ccd.id_control = cc.id_control
                  AND ccd.is_deleted = FALSE),
                '[]'::jsonb
            )                                                               AS calidad_detalles,

            -- ── Encuesta de Satisfacción ──────────────────────────────────────────────
            es.id_encuesta,
            es.calificacion                                                 AS calificacion_satisfaccion,
            es.comentarios                                                  AS comentarios_satisfaccion,
            (es.id_encuesta IS NOT NULL)                                    AS encuesta_completada,

            -- ── Corte de Servicio vinculado ───────────────────────────────────────────
            cs.id_corte,
            cs.tipo_corte,
            cs.sector_afectado,
            cs.fecha_inicio                                                 AS corte_fecha_inicio,
            cs.fecha_fin_estimada                                           AS corte_fecha_fin_estimada,
            cs.fecha_restablecido                                           AS corte_fecha_restablecido,
            cs.notificacion_enviada                                         AS corte_notificado,

            -- ── Orden padre (jerarquía) ───────────────────────────────────────────────
            ot.id_orden_padre,
            ot_padre.codigo_orden                                           AS codigo_orden_padre,

            -- ── Timeline completo (JSON ordenado cronológicamente) ────────────────────
            COALESCE(
                (SELECT jsonb_agg(
                    jsonb_build_object(
                        'estado',          h.estado_nuevo,
                        'estadoLabel',     h2.nombre,
                        'estadoAnterior',  h.estado_anterior,
                        'fecha',           h.fecha_cambio,
                        'comentario',      h.descripcion_cambio,
                        'usuario_id',      h.id_usuario,
                        'usuarioUsername', u_h.username,
                        'usuarioNombre',   NULLIF(TRIM(CONCAT(emp_h.nombres, ' ', emp_h.apellidos)), '')
                    ) ORDER BY h.fecha_cambio ASC, h.id_historial ASC
                )
                FROM work_orders.historial_estado_orden_trabajo h
                JOIN work_orders.cat_estado_orden h2 ON h2.codigo = h.estado_nuevo
                LEFT JOIN public.usuarios  u_h   ON u_h.usuario_id   = h.id_usuario
                LEFT JOIN public.empleados emp_h ON emp_h.usuario_id = h.id_usuario
                WHERE h.id_orden_trabajo = ot.id_orden_trabajo),
                '[]'::jsonb
            )                                                               AS historial

        FROM work_orders.orden_trabajo                  ot

        -- Catálogos
        JOIN  work_orders.cat_estado_orden              ceo  ON ceo.codigo          = ot.estado
        JOIN  work_orders.cat_origen_orden              coo  ON coo.codigo          = ot.origen
        JOIN  work_orders.tipo_trabajo                  tt   ON tt.id_tipo_trabajo  = ot.id_tipo_trabajo
        JOIN  work_orders.departamento_trabajo          dep  ON dep.id_departamento = tt.id_departamento
        JOIN  work_orders.prioridad_orden_trabajo       pot  ON pot.id_prioridad    = ot.id_prioridad

        -- Inspector / técnico individual
        LEFT JOIN public.usuarios                       ua      ON ua.usuario_id        = ot.usuario_asignado
        LEFT JOIN public.empleados                      emp_asig ON emp_asig.usuario_id = ot.usuario_asignado

        -- Responsable de asignación administrativa
        LEFT JOIN public.usuarios                       u_asig_adm   ON u_asig_adm.usuario_id   = ot.usuario_asignacion
        LEFT JOIN public.empleados                      emp_asig_adm ON emp_asig_adm.usuario_id = ot.usuario_asignacion

        -- Responsable de cierre
        LEFT JOIN public.usuarios                       u_cierre   ON u_cierre.usuario_id   = ot.usuario_completacion
        LEFT JOIN public.empleados                      emp_cierre ON emp_cierre.usuario_id = ot.usuario_completacion

        -- Creador de la orden
        LEFT JOIN public.usuarios                       uc       ON uc.usuario_id       = ot.created_by
        LEFT JOIN public.empleados                      emp_crea ON emp_crea.usuario_id = ot.created_by

        -- Primer paso a EN_PROCESO* (respaldo histórico de fecha_inicio_campo)
        LEFT JOIN LATERAL (
            SELECT h.fecha_cambio
            FROM work_orders.historial_estado_orden_trabajo h
            WHERE h.id_orden_trabajo = ot.id_orden_trabajo
              AND h.estado_nuevo IN ('EN_PROCESO', 'EN_PROCESO_INSPECCION', 'EN_PROCESO_INSTALACION')
            ORDER BY h.fecha_cambio ASC, h.id_historial ASC
            LIMIT 1
        ) ini_h ON TRUE

        -- Último movimiento del historial
        LEFT JOIN LATERAL (
            SELECT h.fecha_cambio, h.descripcion_cambio, h.estado_nuevo
            FROM work_orders.historial_estado_orden_trabajo h
            WHERE h.id_orden_trabajo = ot.id_orden_trabajo
            ORDER BY h.fecha_cambio DESC, h.id_historial DESC
            LIMIT 1
        ) ult_h ON TRUE

        -- Última inspección de preparación vigente
        LEFT JOIN LATERAL (
            SELECT ip.id_inspeccion, ip.pasa_revision, ip.observaciones
            FROM work_orders.inspeccion_preparacion ip
            WHERE ip.id_orden_trabajo = ot.id_orden_trabajo
              AND ip.is_deleted       = FALSE
            ORDER BY ip.created_at DESC
            LIMIT 1
        ) ic ON TRUE

        -- Último control de calidad vigente
        LEFT JOIN LATERAL (
            SELECT q.id_control, q.trabajo_aprobado, q.comentarios
            FROM work_orders.control_calidad q
            WHERE q.id_orden_trabajo = ot.id_orden_trabajo
              AND q.is_deleted       = FALSE
            ORDER BY q.created_at DESC
            LIMIT 1
        ) cc ON TRUE

        -- Encuesta de satisfacción (1:1 por orden)
        LEFT JOIN work_orders.encuesta_satisfaccion     es
              ON es.id_orden_trabajo   = ot.id_orden_trabajo
              AND es.is_deleted         = FALSE

        -- Último corte de servicio vinculado
        LEFT JOIN LATERAL (
            SELECT s.id_corte, s.tipo_corte, s.sector_afectado,
                   s.fecha_inicio, s.fecha_fin_estimada, s.fecha_restablecido,
                   s.notificacion_enviada
            FROM work_orders.corte_servicio s
            WHERE s.id_orden_trabajo = ot.id_orden_trabajo
              AND s.is_deleted       = FALSE
            ORDER BY s.created_at DESC
            LIMIT 1
        ) cs ON TRUE

        -- Orden padre
        LEFT JOIN work_orders.orden_trabajo             ot_padre
              ON ot_padre.id_orden_trabajo = ot.id_orden_padre

        -- Cliente y acometida
        LEFT JOIN public.cliente                        c    ON c.cliente_id     = ot.id_cliente
        LEFT JOIN public.ciudadano                      ci   ON ci.ciudadano_id  = c.cliente_id
        LEFT JOIN LATERAL (
            SELECT emp.*
            FROM public.empresa emp
            WHERE emp.cliente_id = c.cliente_id
               OR emp.ruc        = c.cliente_id
            LIMIT 1
        ) e ON c.cliente_id IS NOT NULL
        LEFT JOIN public.cliente_contacto               ccc  ON ccc.cliente_id   = c.cliente_id
        LEFT JOIN public.acometida                      a    ON ot.clave_catastral = a.acometida_id
        LEFT JOIN public.tarifa                         t    ON t.tarifa_id      = a.tarifa_id
        LEFT JOIN public.categoria                      cat  ON cat.categoria_id = t.categoria_id

        WHERE (
          ot.codigo_orden = $1
        )
          AND ot.is_deleted = FALSE
          AND (
            $2::text IS NULL
            OR ot.usuario_asignado::text = $2::text
            OR EXISTS (
              SELECT 1 FROM work_orders.asignacion_trabajador_orden ato
              WHERE ato.id_orden_trabajo = ot.id_orden_trabajo
                AND ato.id_trabajador::text = $2::text
                AND ato.is_deleted = FALSE
            )
          );
      `;
    const result =
      await this.databaseService.query<OrdenTrabajoDetalleSqlResult>(query, [
        numeroOrden,
        filterUserId,
      ]);

    if (!result || result.length === 0) {
      return null;
    }

    const response =
      ProcessWorkOrderAdapter.fromOrdenTrabajoDetalleSqlResultToOrdenTrabajoDetalle(
        result[0],
      );
    return response;
  }

  async getOrdenTrabajoTrackingByNumeroOrden(
    searchValue: string,
    user?: UserParams,
  ): Promise<OrdenTrabajoTracking[]> {
    try {
      const filterUserId = WorkOrderUserPolicy.resolveScopeUserId(user);
      const query: string = `
      SELECT
          -- ── Identificación ────────────────────────────────────────────────────────
          ot.id_orden_trabajo,
          ot.codigo_orden,
          ot.numero_secuencial,
          ot.version,
          ot.origen,
          coo.nombre                                                      AS origen_label,
          ot.id_entidad_origen,
          ot.codigo_entidad_origen,

          -- ── Clasificación ─────────────────────────────────────────────────────────
          ot.id_tipo_trabajo,
          tt.nombre                                                       AS tipo_trabajo,
          tt.descripcion                                                  AS tipo_trabajo_descripcion,
          dep.id_departamento,
          dep.nombre                                                      AS departamento,
          ot.id_prioridad,
          pot.nivel                                                       AS prioridad,
          pot.sla_horas,

          -- ── Ubicación ─────────────────────────────────────────────────────────────
          ot.direccion,
          ot.ubicacion_detalles,
          ot.clave_catastral,
          public.ST_Y(ot.geom_punto)                                      AS latitud,
          public.ST_X(ot.geom_punto)                                      AS longitud,

          -- ── Descripción y Metadata ────────────────────────────────────────────────
          ot.descripcion,
          ot.descripcion_finalizacion,
          ot.metadata,

          -- ── Fecha creación en español ─────────────────────────────────────────────
          LPAD(EXTRACT(DAY  FROM ot.fecha_creacion)::TEXT, 2, '0') || ' de ' ||
          CASE EXTRACT(MONTH FROM ot.fecha_creacion)
              WHEN 1  THEN 'enero'      WHEN 2  THEN 'febrero'   WHEN 3  THEN 'marzo'
              WHEN 4  THEN 'abril'      WHEN 5  THEN 'mayo'      WHEN 6  THEN 'junio'
              WHEN 7  THEN 'julio'      WHEN 8  THEN 'agosto'    WHEN 9  THEN 'septiembre'
              WHEN 10 THEN 'octubre'    WHEN 11 THEN 'noviembre' WHEN 12 THEN 'diciembre'
          END || ', ' || EXTRACT(YEAR FROM ot.fecha_creacion)::TEXT       AS fecha_creacion_es,

          -- ── Estado actual ─────────────────────────────────────────────────────────
          ot.estado                                                       AS estado_codigo,
          ceo.nombre                                                      AS estado_actual_label,
          ceo.descripcion                                                 AS estado_descripcion,

          -- ── SLA ───────────────────────────────────────────────────────────────────
          ot.escala_supervisor,
          ot.motivo_escalamiento,
          EXTRACT(DAY FROM (COALESCE(ot.fecha_completada, NOW()) - ot.fecha_creacion))::INT
                                                                          AS dias_en_proceso,
          (EXTRACT(EPOCH FROM (COALESCE(ot.fecha_completada, NOW()) - ot.fecha_creacion)) / 3600)
              ::NUMERIC(10,2)                                             AS horas_totales_proceso,
          (EXTRACT(EPOCH FROM (ot.fecha_asignacion - ot.fecha_creacion)) / 3600)
              ::NUMERIC(10,2)                                             AS horas_hasta_asignacion,
          (EXTRACT(EPOCH FROM (ot.fecha_completada - COALESCE(ot.fecha_inicio_campo, ini_h.fecha_cambio))) / 3600)
              ::NUMERIC(10,2)                                             AS horas_ejecucion_campo,
          (pot.sla_horas - (EXTRACT(EPOCH FROM (COALESCE(ot.fecha_completada, NOW()) - ot.fecha_creacion)) / 3600))
              ::NUMERIC(10,2)                                             AS horas_restantes_sla,
          CASE
              WHEN ot.fecha_completada IS NOT NULL
                  THEN (ot.fecha_completada <= ot.fecha_creacion + (pot.sla_horas || ' hours')::INTERVAL)
              ELSE (NOW() <= ot.fecha_creacion + (pot.sla_horas || ' hours')::INTERVAL)
          END                                                             AS cumple_sla,
          CASE
              WHEN (EXTRACT(EPOCH FROM (COALESCE(ot.fecha_completada, NOW()) - ot.fecha_creacion)) / 3600) > pot.sla_horas
              THEN TRUE ELSE FALSE
          END                                                             AS sla_vencido,

          -- ── Hitos de tiempo ───────────────────────────────────────────────────────
          ot.fecha_creacion,
          ot.fecha_asignacion,
          COALESCE(ot.fecha_inicio_campo, ini_h.fecha_cambio)             AS fecha_inicio_campo,
          ot.fecha_completada,
          ot.created_at,
          ot.updated_at,

          -- ── Último movimiento (desde historial) ───────────────────────────────────
          ult_h.fecha_cambio                                              AS ultimo_movimiento,
          ult_h.descripcion_cambio                                        AS ultimo_comentario,
          ult_h.estado_nuevo                                              AS ultimo_estado_codigo,

          -- ── Conteo de adjuntos ────────────────────────────────────────────────────
          (SELECT COUNT(*) FROM work_orders.adjuntos_orden_trabajo a
           WHERE a.id_orden_trabajo = ot.id_orden_trabajo AND a.is_deleted = FALSE
          )::INT                                                          AS adjuntos_total,

          -- ── Conteo y costos de materiales ─────────────────────────────────────────
          (SELECT COUNT(*) FROM work_orders.detalle_orden_trabajo_material m
           WHERE m.id_orden_trabajo = ot.id_orden_trabajo AND m.is_deleted = FALSE
          )::INT                                                          AS materiales_total,
          (SELECT COALESCE(SUM(m.subtotal), 0) FROM work_orders.detalle_orden_trabajo_material m
           WHERE m.id_orden_trabajo = ot.id_orden_trabajo AND m.is_deleted = FALSE
          )::NUMERIC(12,2)                                                AS costo_total_materiales,

          -- ── Conteo y costos adicionales ───────────────────────────────────────────
          (SELECT COUNT(*) FROM work_orders.costo_adicional_orden c
           WHERE c.id_orden_trabajo = ot.id_orden_trabajo AND c.is_deleted = FALSE
          )::INT                                                          AS costos_adicionales_total,
          (SELECT COALESCE(SUM(c.total), 0) FROM work_orders.costo_adicional_orden c
           WHERE c.id_orden_trabajo = ot.id_orden_trabajo AND c.is_deleted = FALSE
          )::NUMERIC(12,2)                                                AS costo_total_adicionales,
          (
              (SELECT COALESCE(SUM(m.subtotal), 0) FROM work_orders.detalle_orden_trabajo_material m
               WHERE m.id_orden_trabajo = ot.id_orden_trabajo AND m.is_deleted = FALSE) +
              (SELECT COALESCE(SUM(c.total), 0) FROM work_orders.costo_adicional_orden c
               WHERE c.id_orden_trabajo = ot.id_orden_trabajo AND c.is_deleted = FALSE)
          )::NUMERIC(12,2)                                                AS costo_total_orden,

          -- ── Observaciones ─────────────────────────────────────────────────────────
          (SELECT COUNT(*) FROM work_orders.observaciones_orden_trabajo o
           WHERE o.id_orden_trabajo = ot.id_orden_trabajo AND o.is_deleted = FALSE
          )::INT                                                          AS observaciones_total,

          -- ── Control de calidad ────────────────────────────────────────────────────
          cc.id_control,
          cc.trabajo_aprobado                                             AS calidad_aprobada,
          cc.comentarios                                                  AS comentarios_calidad,
          (SELECT COUNT(*) FROM work_orders.control_calidad cq
           WHERE cq.id_orden_trabajo = ot.id_orden_trabajo
             AND cq.trabajo_aprobado = FALSE AND cq.is_deleted = FALSE
          )::INT                                                          AS rechazos_calidad,

          -- ── Inspección de preparación ─────────────────────────────────────────────
          ic.id_inspeccion,
          ic.pasa_revision                                                AS checklist_aprobado,
          ic.observaciones                                                AS observaciones_checklist,
          (SELECT COUNT(*) FROM work_orders.inspeccion_preparacion ip
           WHERE ip.id_orden_trabajo = ot.id_orden_trabajo
             AND ip.pasa_revision    = FALSE
          )::INT                                                          AS rechazos_checklist,

          -- ── Asignación y trazabilidad de usuarios ─────────────────────────────────
          CASE
              WHEN ot.usuario_asignado IS NOT NULL THEN 'INDIVIDUAL'
              ELSE 'SIN_ASIGNAR'
          END                                                             AS tipo_asignacion,
          ot.usuario_asignado                                             AS id_usuario_asignado,
          ua.username                                                     AS asignado_username,
          NULLIF(TRIM(CONCAT(emp_asig.nombres, ' ', emp_asig.apellidos)), '')
                                                                          AS asignado_nombre,
          ot.usuario_asignacion                                           AS id_usuario_asignacion,
          NULLIF(TRIM(CONCAT(emp_asig_adm.nombres, ' ', emp_asig_adm.apellidos)), '')
                                                                          AS nombre_asignador,
          ot.usuario_completacion                                         AS id_usuario_completacion,
          u_cierre.username                                               AS completador_username,
          NULLIF(TRIM(CONCAT(emp_cierre.nombres, ' ', emp_cierre.apellidos)), '')
                                                                          AS nombre_completador,
          ot.created_by                                                   AS id_usuario_creador,
          uc.username                                                     AS creador_username,
          NULLIF(TRIM(CONCAT(emp_crea.nombres, ' ', emp_crea.apellidos)), '')
                                                                          AS creador_nombre,
          (SELECT COUNT(*) FROM work_orders.asignacion_trabajador_orden ato
           WHERE ato.id_orden_trabajo = ot.id_orden_trabajo AND ato.is_deleted = FALSE
          )::INT                                                          AS personal_asignado_total,
          COALESCE(
              (SELECT jsonb_agg(
                  jsonb_build_object(
                      'id_asignacion',     ato.id_asignacion,
                      'id_trabajador',     ato.id_trabajador,
                      'username',          u_ato.username,
                      'nombre_trabajador', NULLIF(TRIM(CONCAT(emp_ato.nombres, ' ', emp_ato.apellidos)), ''),
                      'id_rol',            ato.id_rol,
                      'rol',               rt_ato.nombre,
                      'es_responsable',    ato.es_responsable,
                      'fecha_asignacion',  ato.fecha_asignacion
                  ) ORDER BY ato.es_responsable DESC, ato.fecha_asignacion ASC
              )
              FROM work_orders.asignacion_trabajador_orden ato
              LEFT JOIN public.usuarios            u_ato   ON u_ato.usuario_id   = ato.id_trabajador
              LEFT JOIN public.empleados           emp_ato ON emp_ato.usuario_id = ato.id_trabajador
              LEFT JOIN work_orders.rol_trabajador rt_ato  ON rt_ato.id_rol      = ato.id_rol
              WHERE ato.id_orden_trabajo = ot.id_orden_trabajo
                AND ato.is_deleted       = FALSE),
              '[]'::jsonb
          )                                                               AS personal_asignado,

          -- ── Encuesta de satisfacción ──────────────────────────────────────────────
          es.id_encuesta,
          es.calificacion                                                 AS calificacion_satisfaccion,
          es.comentarios                                                  AS comentarios_satisfaccion,
          (es.id_encuesta IS NOT NULL)                                    AS encuesta_completada,

          -- ── Corte de servicio vinculado ───────────────────────────────────────────
          cs.id_corte,
          cs.tipo_corte,
          cs.sector_afectado,
          cs.fecha_inicio                                                 AS corte_fecha_inicio,
          cs.fecha_fin_estimada                                           AS corte_fecha_fin_estimada,
          cs.fecha_restablecido                                           AS corte_fecha_restablecido,
          cs.notificacion_enviada                                         AS corte_notificado,

          -- ── Orden padre (jerarquía) ───────────────────────────────────────────────
          ot.id_orden_padre,
          ot_padre.codigo_orden                                           AS codigo_orden_padre,

          -- ── Cliente ───────────────────────────────────────────────────────────────
          ot.id_cliente,

          -- ── Timeline completo (JSON ordenado cronológicamente) ────────────────────
          COALESCE(
              (SELECT jsonb_agg(
                  jsonb_build_object(
                      'estado',          h.estado_nuevo,
                      'estadoLabel',     h2.nombre,
                      'estadoAnterior',  h.estado_anterior,
                      'fecha',           h.fecha_cambio,
                      'comentario',      h.descripcion_cambio,
                      'usuario_id',      h.id_usuario,
                      'usuarioUsername', u_h.username,
                      'usuarioNombre',   NULLIF(TRIM(CONCAT(emp_h.nombres, ' ', emp_h.apellidos)), '')
                  ) ORDER BY h.fecha_cambio ASC, h.id_historial ASC
              )
              FROM work_orders.historial_estado_orden_trabajo h
              JOIN work_orders.cat_estado_orden h2 ON h2.codigo = h.estado_nuevo
              LEFT JOIN public.usuarios  u_h   ON u_h.usuario_id   = h.id_usuario
              LEFT JOIN public.empleados emp_h ON emp_h.usuario_id = h.id_usuario
              WHERE h.id_orden_trabajo = ot.id_orden_trabajo),
              '[]'::jsonb
          )                                                               AS historial

      FROM work_orders.orden_trabajo                  ot
      JOIN  work_orders.cat_estado_orden              ceo  ON ceo.codigo          = ot.estado
      JOIN  work_orders.cat_origen_orden              coo  ON coo.codigo          = ot.origen
      JOIN  work_orders.tipo_trabajo                  tt   ON tt.id_tipo_trabajo  = ot.id_tipo_trabajo
      JOIN  work_orders.departamento_trabajo          dep  ON dep.id_departamento = tt.id_departamento
      JOIN  work_orders.prioridad_orden_trabajo       pot  ON pot.id_prioridad    = ot.id_prioridad
      LEFT JOIN public.usuarios                       ua           ON ua.usuario_id           = ot.usuario_asignado
      LEFT JOIN public.empleados                      emp_asig     ON emp_asig.usuario_id     = ot.usuario_asignado
      LEFT JOIN public.empleados                      emp_asig_adm ON emp_asig_adm.usuario_id = ot.usuario_asignacion
      LEFT JOIN public.usuarios                       u_cierre     ON u_cierre.usuario_id     = ot.usuario_completacion
      LEFT JOIN public.empleados                      emp_cierre   ON emp_cierre.usuario_id   = ot.usuario_completacion
      LEFT JOIN public.usuarios                       uc           ON uc.usuario_id           = ot.created_by
      LEFT JOIN public.empleados                      emp_crea     ON emp_crea.usuario_id     = ot.created_by
      LEFT JOIN LATERAL (
          SELECT h.fecha_cambio
          FROM work_orders.historial_estado_orden_trabajo h
          WHERE h.id_orden_trabajo = ot.id_orden_trabajo
            AND h.estado_nuevo IN ('EN_PROCESO', 'EN_PROCESO_INSPECCION', 'EN_PROCESO_INSTALACION')
          ORDER BY h.fecha_cambio ASC, h.id_historial ASC
          LIMIT 1
      ) ini_h ON TRUE
      LEFT JOIN LATERAL (
          SELECT h.fecha_cambio, h.descripcion_cambio, h.estado_nuevo
          FROM work_orders.historial_estado_orden_trabajo h
          WHERE h.id_orden_trabajo = ot.id_orden_trabajo
          ORDER BY h.fecha_cambio DESC, h.id_historial DESC
          LIMIT 1
      ) ult_h ON TRUE
      LEFT JOIN LATERAL (
          SELECT ip.id_inspeccion, ip.pasa_revision, ip.observaciones
          FROM work_orders.inspeccion_preparacion ip
          WHERE ip.id_orden_trabajo = ot.id_orden_trabajo
            AND ip.is_deleted       = FALSE
          ORDER BY ip.created_at DESC
          LIMIT 1
      ) ic ON TRUE
      LEFT JOIN LATERAL (
          SELECT q.id_control, q.trabajo_aprobado, q.comentarios
          FROM work_orders.control_calidad q
          WHERE q.id_orden_trabajo = ot.id_orden_trabajo
            AND q.is_deleted       = FALSE
          ORDER BY q.created_at DESC
          LIMIT 1
      ) cc ON TRUE
      LEFT JOIN work_orders.encuesta_satisfaccion     es
            ON es.id_orden_trabajo = ot.id_orden_trabajo
            AND es.is_deleted      = FALSE
      LEFT JOIN LATERAL (
          SELECT s.id_corte, s.tipo_corte, s.sector_afectado,
                 s.fecha_inicio, s.fecha_fin_estimada, s.fecha_restablecido,
                 s.notificacion_enviada
          FROM work_orders.corte_servicio s
          WHERE s.id_orden_trabajo = ot.id_orden_trabajo
            AND s.is_deleted       = FALSE
          ORDER BY s.created_at DESC
          LIMIT 1
      ) cs ON TRUE
      LEFT JOIN work_orders.orden_trabajo             ot_padre
            ON ot_padre.id_orden_trabajo = ot.id_orden_padre

      WHERE (
          ot.codigo_orden         = $1
          OR ot.id_cliente        = $1
          OR ot.clave_catastral   = $1
          OR ot.codigo_entidad_origen = $1
      )
        AND ot.is_deleted = FALSE
        AND (
          $2::text IS NULL
          OR ot.usuario_asignado::text = $2::text
          OR EXISTS (
            SELECT 1 FROM work_orders.asignacion_trabajador_orden ato
            WHERE ato.id_orden_trabajo = ot.id_orden_trabajo
              AND ato.id_trabajador::text = $2::text
              AND ato.is_deleted = FALSE
          )
        )

      ORDER BY ot.fecha_creacion DESC;
      `;
      const result =
        await this.databaseService.query<OrdenTrabajoTrackingSqlResult>(query, [
          searchValue,
          filterUserId,
        ]);

      if (result.length === 0) {
        throw new RpcException({
          statusCode: statusCode.NOT_FOUND,
          message: `Work order with provided search value ${searchValue} not found.`,
        });
      }

      const response = result.map((r) =>
        ProcessWorkOrderAdapter.fromOrdenTrabajoTrackingSqlResultToOrdenTrabajoTracking(
          r,
        ),
      );
      return response;
    } catch (error) {
      throw error;
    }
  }

  async getOrdenesTrabajoBySolicitudId(
    solicitudId: string,
    user?: UserParams,
  ): Promise<OrdenTrabajoVistaCliente[]> {
    const filterUserId = WorkOrderUserPolicy.resolveScopeUserId(user);
    const query: string = `
      SELECT
          -- ── Identificación de la OT ───────────────────────────────────────────────
          sot.id_orden_trabajo,
          sot.tipo_orden,                                                 -- INSPECCION | INSTALACION | etc.
          ot.codigo_orden,                                                -- OT-2026-0000001
          ot.numero_secuencial,
          ot.origen,
          coo.nombre                                                      AS origen_label,
          ot.id_entidad_origen,
          ot.codigo_entidad_origen,
          ot.clave_catastral,
          ot.id_cliente,

          -- ── Descripción visible para el cliente ───────────────────────────────────
          tt.nombre                                                       AS tipo_trabajo,
          dep.nombre                                                      AS departamento_ejecutor,
          COALESCE(ot.descripcion, ot.metadata->>'descripcion', '')       AS descripcion,
          ot.descripcion_finalizacion,
          ot.metadata,

          -- ── Estado actual con etiqueta legible ────────────────────────────────────
          ot.estado                                                       AS estado_codigo,
          eot.nombre                                                      AS estado_label,
          eot.descripcion                                                 AS estado_descripcion,
          -- Semáforo simple de progreso para mostrar en UI
          CASE ot.estado
              WHEN 'NOTIFICADA'         THEN 0
              WHEN 'PENDIENTE'          THEN 10
              WHEN 'ASIGNADA'           THEN 25
              WHEN 'PREPARACION'        THEN 40
              WHEN 'REVISION_RECHAZADA' THEN 35
              WHEN 'EN_PROCESO'         THEN 60
              WHEN 'EJECUTADA'          THEN 80
              WHEN 'RECHAZADA_TECNICA'  THEN 75
              WHEN 'COMPLETADA'         THEN 100
              WHEN 'CANCELADA'          THEN -1
          END                                                             AS progreso_pct,

          -- ── Prioridad y SLA ───────────────────────────────────────────────────────
          pot.nivel                                                       AS prioridad,
          pot.sla_horas,
          ot.escala_supervisor,
          ot.motivo_escalamiento,
          CASE
              WHEN ot.fecha_completada IS NOT NULL
                  THEN (ot.fecha_completada <= ot.fecha_creacion + (pot.sla_horas || ' hours')::INTERVAL)
              ELSE (NOW() <= ot.fecha_creacion + (pot.sla_horas || ' hours')::INTERVAL)
          END                                                             AS cumple_sla,
          CASE
              WHEN (EXTRACT(EPOCH FROM (COALESCE(ot.fecha_completada, NOW()) - ot.fecha_creacion)) / 3600) > pot.sla_horas
                  THEN TRUE
              ELSE FALSE
          END                                                             AS sla_vencido,
          (EXTRACT(EPOCH FROM (COALESCE(ot.fecha_completada, NOW()) - ot.fecha_creacion)) / 3600)
              ::NUMERIC(10,2)                                             AS horas_totales_proceso,
          (pot.sla_horas - (EXTRACT(EPOCH FROM (COALESCE(ot.fecha_completada, NOW()) - ot.fecha_creacion)) / 3600))
              ::NUMERIC(10,2)                                             AS horas_restantes_sla,

          -- ── Hitos de tiempo (para mostrar línea de tiempo al cliente) ─────────────
          ot.fecha_creacion,
          ot.fecha_asignacion,
          COALESCE(ot.fecha_inicio_campo, ini_h.fecha_cambio)             AS fecha_inicio_campo,
          ot.fecha_completada,
          ot.created_at,
          ot.updated_at,
          EXTRACT(DAY FROM (COALESCE(ot.fecha_completada, NOW()) - ot.fecha_creacion))::INT
                                                                          AS dias_en_proceso,

          -- Fecha creación en español
          LPAD(EXTRACT(DAY  FROM ot.fecha_creacion)::TEXT, 2, '0') || ' de ' ||
          CASE EXTRACT(MONTH FROM ot.fecha_creacion)
              WHEN 1  THEN 'enero'      WHEN 2  THEN 'febrero'   WHEN 3  THEN 'marzo'
              WHEN 4  THEN 'abril'      WHEN 5  THEN 'mayo'      WHEN 6  THEN 'junio'
              WHEN 7  THEN 'julio'      WHEN 8  THEN 'agosto'    WHEN 9  THEN 'septiembre'
              WHEN 10 THEN 'octubre'    WHEN 11 THEN 'noviembre' WHEN 12 THEN 'diciembre'
          END || ', ' || EXTRACT(YEAR FROM ot.fecha_creacion)::TEXT       AS fecha_creacion_es,

          -- ── Ubicación de la OT ────────────────────────────────────────────────────
          ot.direccion                                                    AS direccion_trabajo,
          ot.ubicacion_detalles,
          public.ST_Y(ot.geom_punto)                                      AS latitud,
          public.ST_X(ot.geom_punto)                                      AS longitud,

          -- ── Técnico responsable ───────────────────────────────────────────────────
          CASE
              WHEN ot.usuario_asignado IS NOT NULL THEN 'TECNICO_INDIVIDUAL'
              ELSE 'PENDIENTE_ASIGNACION'
          END                                                             AS tipo_asignacion,
          ot.usuario_asignado                                             AS id_usuario_asignado,
          ua.username                                                     AS tecnico_username,
          NULLIF(TRIM(CONCAT(emp_asig.nombres, ' ', emp_asig.apellidos)), '')
                                                                          AS tecnico_nombre,
          ot.usuario_completacion                                         AS id_usuario_completacion,
          NULLIF(TRIM(CONCAT(emp_cierre.nombres, ' ', emp_cierre.apellidos)), '')
                                                                          AS completador_nombre,
          COALESCE(
              (SELECT jsonb_agg(
                  jsonb_build_object(
                      'id_asignacion',     ato.id_asignacion,
                      'id_trabajador',     ato.id_trabajador,
                      'username',          u_ato.username,
                      'nombre_trabajador', NULLIF(TRIM(CONCAT(emp_ato.nombres, ' ', emp_ato.apellidos)), ''),
                      'id_rol',            ato.id_rol,
                      'rol',               rt_ato.nombre,
                      'es_responsable',    ato.es_responsable,
                      'fecha_asignacion',  ato.fecha_asignacion
                  ) ORDER BY ato.es_responsable DESC, ato.fecha_asignacion ASC
              )
              FROM work_orders.asignacion_trabajador_orden ato
              LEFT JOIN public.usuarios            u_ato   ON u_ato.usuario_id   = ato.id_trabajador
              LEFT JOIN public.empleados           emp_ato ON emp_ato.usuario_id = ato.id_trabajador
              LEFT JOIN work_orders.rol_trabajador rt_ato  ON rt_ato.id_rol      = ato.id_rol
              WHERE ato.id_orden_trabajo = ot.id_orden_trabajo
                AND ato.is_deleted       = FALSE),
              '[]'::jsonb
          )                                                               AS personal_asignado,

          -- ── Último movimiento (para "última actualización" en el portal) ──────────
          ult_h.fecha_cambio                                              AS ultima_actualizacion,
          ult_h.descripcion_cambio                                        AS ultimo_comentario_tecnico,

          -- ── Evidencias fotográficas (el cliente puede ver las fotos del trabajo) ───
          (SELECT COUNT(*) FROM work_orders.adjuntos_orden_trabajo a
           WHERE a.id_orden_trabajo = ot.id_orden_trabajo AND a.is_deleted = FALSE
          )::INT                                                          AS total_fotos_evidencia,
          COALESCE(
              (SELECT jsonb_agg(jsonb_build_object(
                  'id_adjunto',    a.id_adjunto,
                  'nombre',        a.nombre_archivo,
                  'url',           a.url_archivo,
                  'tipo',          a.tipo_adjunto,
                  'mime_type',     a.mime_type,
                  'evidence_step', a.codigo_etapa_evidencia,
                  'fecha_carga',   a.created_at
              ) ORDER BY a.created_at ASC)
              FROM work_orders.adjuntos_orden_trabajo a
              WHERE a.id_orden_trabajo = ot.id_orden_trabajo AND a.is_deleted = FALSE),
              '[]'::jsonb
          )                                                               AS fotos_evidencia,

          -- ── Conteos y costos resumidos ────────────────────────────────────────────
          (SELECT COUNT(*) FROM work_orders.observaciones_orden_trabajo o
           WHERE o.id_orden_trabajo = ot.id_orden_trabajo AND o.is_deleted = FALSE
          )::INT                                                          AS observaciones_total,
          (SELECT COUNT(*) FROM work_orders.detalle_orden_trabajo_material m
           WHERE m.id_orden_trabajo = ot.id_orden_trabajo AND m.is_deleted = FALSE
          )::INT                                                          AS materiales_total,
          (SELECT COALESCE(SUM(m.subtotal), 0) FROM work_orders.detalle_orden_trabajo_material m
           WHERE m.id_orden_trabajo = ot.id_orden_trabajo AND m.is_deleted = FALSE
          )::NUMERIC(12,2)                                                AS costo_total_materiales,
          (SELECT COALESCE(SUM(c.total), 0) FROM work_orders.costo_adicional_orden c
           WHERE c.id_orden_trabajo = ot.id_orden_trabajo AND c.is_deleted = FALSE
          )::NUMERIC(12,2)                                                AS costo_total_adicionales,
          (
              (SELECT COALESCE(SUM(m.subtotal), 0) FROM work_orders.detalle_orden_trabajo_material m
               WHERE m.id_orden_trabajo = ot.id_orden_trabajo AND m.is_deleted = FALSE) +
              (SELECT COALESCE(SUM(c.total), 0) FROM work_orders.costo_adicional_orden c
               WHERE c.id_orden_trabajo = ot.id_orden_trabajo AND c.is_deleted = FALSE)
          )::NUMERIC(12,2)                                                AS costo_total_orden,

          -- ── Checklist de seguridad: revisión previa de preparación ────────────────
          ic.pasa_revision                                                AS checklist_aprobado,
          ic.observaciones                                                AS observaciones_checklist,
          (SELECT COUNT(*) FROM work_orders.inspeccion_preparacion ip
           WHERE ip.id_orden_trabajo = ot.id_orden_trabajo
             AND ip.pasa_revision    = FALSE
          )::INT                                                          AS rechazos_checklist,

          -- ── Control de calidad: si el trabajo fue aprobado técnicamente ───────────
          cc.trabajo_aprobado                                             AS trabajo_aprobado_calidad,
          cc.comentarios                                                  AS comentarios_calidad,
          (SELECT COUNT(*) FROM work_orders.control_calidad cq
           WHERE cq.id_orden_trabajo = ot.id_orden_trabajo
             AND cq.trabajo_aprobado = FALSE AND cq.is_deleted = FALSE
          )::INT                                                          AS rechazos_calidad,

          -- ── Encuesta de satisfacción (¿ya fue calificada?) ────────────────────────
          es.calificacion                                                 AS calificacion_satisfaccion,
          es.comentarios                                                  AS comentarios_encuesta,
          CASE WHEN es.id_encuesta IS NOT NULL THEN TRUE ELSE FALSE END   AS encuesta_completada,

          -- ── Corte de servicio: si este trabajo genera un corte de agua ────────────
          cs.tipo_corte,
          cs.sector_afectado,
          cs.fecha_inicio                                                 AS corte_inicio,
          cs.fecha_fin_estimada                                           AS corte_fin_estimado,
          cs.fecha_restablecido,
          cs.notificacion_enviada                                         AS corte_notificado,

          -- ── Orden padre (jerarquía) ───────────────────────────────────────────────
          ot.id_orden_padre,
          ot_padre.codigo_orden                                           AS codigo_orden_padre,

          -- ── Timeline completo (historial de estados para el stepper del cliente) ──
          COALESCE(
              (SELECT jsonb_agg(
                  jsonb_build_object(
                      'estado',          h.estado_nuevo,
                      'estadoLabel',     h2.nombre,
                      'estadoAnterior',  h.estado_anterior,
                      'fecha',           h.fecha_cambio,
                      'comentario',      h.descripcion_cambio,
                      'usuario_id',      h.id_usuario,
                      'usuarioUsername', u_h.username,
                      'usuarioNombre',   NULLIF(TRIM(CONCAT(emp_h.nombres, ' ', emp_h.apellidos)), '')
                  ) ORDER BY h.fecha_cambio ASC, h.id_historial ASC
              )
              FROM work_orders.historial_estado_orden_trabajo h
              JOIN work_orders.cat_estado_orden h2 ON h2.codigo = h.estado_nuevo
              LEFT JOIN public.usuarios  u_h   ON u_h.usuario_id   = h.id_usuario
              LEFT JOIN public.empleados emp_h ON emp_h.usuario_id = h.id_usuario
              WHERE h.id_orden_trabajo = ot.id_orden_trabajo),
              '[]'::jsonb
          )                                                               AS historial_estados

      FROM tramites.solicitud_orden_trabajo         sot
      JOIN  work_orders.orden_trabajo               ot       ON ot.id_orden_trabajo   = sot.id_orden_trabajo
      JOIN  work_orders.cat_estado_orden            eot      ON eot.codigo            = ot.estado
      JOIN  work_orders.cat_origen_orden            coo      ON coo.codigo            = ot.origen
      JOIN  work_orders.tipo_trabajo                tt       ON tt.id_tipo_trabajo    = ot.id_tipo_trabajo
      JOIN  work_orders.departamento_trabajo        dep      ON dep.id_departamento   = tt.id_departamento
      JOIN  work_orders.prioridad_orden_trabajo     pot      ON pot.id_prioridad      = ot.id_prioridad
      LEFT JOIN public.usuarios                     ua       ON ua.usuario_id         = ot.usuario_asignado
      LEFT JOIN public.empleados                    emp_asig ON emp_asig.usuario_id   = ot.usuario_asignado
      LEFT JOIN public.empleados                    emp_cierre ON emp_cierre.usuario_id = ot.usuario_completacion
      LEFT JOIN LATERAL (
          SELECT h.fecha_cambio
          FROM work_orders.historial_estado_orden_trabajo h
          WHERE h.id_orden_trabajo = ot.id_orden_trabajo
            AND h.estado_nuevo IN ('EN_PROCESO', 'EN_PROCESO_INSPECCION', 'EN_PROCESO_INSTALACION')
          ORDER BY h.fecha_cambio ASC, h.id_historial ASC
          LIMIT 1
      ) ini_h ON TRUE
      LEFT JOIN LATERAL (
          SELECT h.fecha_cambio, h.descripcion_cambio
          FROM work_orders.historial_estado_orden_trabajo h
          WHERE h.id_orden_trabajo = ot.id_orden_trabajo
          ORDER BY h.fecha_cambio DESC, h.id_historial DESC
          LIMIT 1
      ) ult_h ON TRUE
      LEFT JOIN LATERAL (
          SELECT ip.pasa_revision, ip.observaciones
          FROM work_orders.inspeccion_preparacion ip
          WHERE ip.id_orden_trabajo = ot.id_orden_trabajo
            AND ip.is_deleted       = FALSE
          ORDER BY ip.created_at DESC
          LIMIT 1
      ) ic ON TRUE
      LEFT JOIN LATERAL (
          SELECT q.trabajo_aprobado, q.comentarios
          FROM work_orders.control_calidad q
          WHERE q.id_orden_trabajo = ot.id_orden_trabajo
            AND q.is_deleted       = FALSE
          ORDER BY q.created_at DESC
          LIMIT 1
      ) cc ON TRUE
      LEFT JOIN work_orders.encuesta_satisfaccion   es
            ON es.id_orden_trabajo = ot.id_orden_trabajo AND es.is_deleted = FALSE
      LEFT JOIN LATERAL (
          SELECT s.tipo_corte, s.sector_afectado, s.fecha_inicio,
                 s.fecha_fin_estimada, s.fecha_restablecido, s.notificacion_enviada
          FROM work_orders.corte_servicio s
          WHERE s.id_orden_trabajo = ot.id_orden_trabajo
            AND s.is_deleted       = FALSE
          ORDER BY s.created_at DESC
          LIMIT 1
      ) cs ON TRUE
      LEFT JOIN work_orders.orden_trabajo           ot_padre
            ON ot_padre.id_orden_trabajo = ot.id_orden_padre

      WHERE sot.id_solicitud::text = $1
        AND ot.is_deleted    = FALSE
        AND (
          $2::text IS NULL
          OR ot.usuario_asignado::text = $2::text
          OR EXISTS (
            SELECT 1 FROM work_orders.asignacion_trabajador_orden ato
            WHERE ato.id_orden_trabajo = ot.id_orden_trabajo
              AND ato.id_trabajador::text = $2::text
              AND ato.is_deleted = FALSE
          )
        )

      ORDER BY ot.fecha_creacion ASC;
      `;
    const result =
      await this.databaseService.query<OrdenTrabajoVistaClienteSqlResult>(
        query,
        [solicitudId, filterUserId],
      );
    const response = result.map((row) =>
      ProcessWorkOrderAdapter.fromOrdenTrabajoVistaClienteSqlResultToOrdenTrabajoVistaCliente(
        row,
      ),
    );
    return response;
  }

  async getAllWorkOrders(
    searchValue?: string,
    limit?: number,
    offset?: number,
    user?: UserParams,
  ): Promise<WorkOrderListItem[]> {
    const filterUserId = WorkOrderUserPolicy.resolveScopeUserId(user);
    const term = searchValue?.trim() ? `%${searchValue.trim()}%` : null;

    const query: string = `
      SELECT
        ot.id_orden_trabajo::TEXT                       AS work_order_id,
        ot.codigo_orden                                 AS order_code,
        ot.numero_secuencial                            AS sequential_number,
        ot.version                                      AS version,
        ot.origen                                       AS origin,
        coo.nombre                                      AS origin_label,
        ot.id_entidad_origen::TEXT                      AS origin_entity_id,
        ot.codigo_entidad_origen                        AS origin_entity_code,
        ot.id_tipo_trabajo                              AS work_type_id,
        tt.nombre                                       AS work_type_name,
        ot.id_prioridad                                 AS priority_id,
        ot.id_cliente::TEXT                             AS client_id,

        CASE
          WHEN emp.cliente_id IS NOT NULL
            THEN COALESCE(emp.razon_social, emp.nombre_comercial, 'Sin nombre')
          ELSE
            TRIM(COALESCE(ciud.nombres, '') || ' ' || COALESCE(ciud.apellidos, ''))
        END                                             AS client_name,

        CASE
          WHEN emp.cliente_id IS NOT NULL THEN 'JURIDICA'
          ELSE 'NATURAL'
        END                                             AS person_type,

        ot.fecha_creacion                               AS creation_date,
        ot.fecha_asignacion                             AS assignation_date,
        COALESCE(ot.fecha_inicio_campo, ini_h.fecha_cambio)
                                                        AS field_start_date,
        ot.fecha_completada                             AS completion_date,
        ot.created_at                                   AS created_at,
        ot.updated_at                                   AS updated_at,
        ot.estado                                       AS status,
        ceo.nombre                                      AS status_label,
        ot.descripcion                                  AS description,
        ot.descripcion_finalizacion                     AS finalization_description,
        ot.direccion                                    AS location,
        ot.ubicacion_detalles                           AS location_details,
        ot.escala_supervisor                            AS escalated_to_supervisor,
        ot.motivo_escalamiento                          AS escalation_reason,
        pot.sla_horas                                   AS sla_hours,
        (pot.sla_horas - (EXTRACT(EPOCH FROM (COALESCE(ot.fecha_completada, NOW()) - ot.fecha_creacion)) / 3600))
            ::NUMERIC(10,2)                             AS sla_remaining_hours,
        CASE
          WHEN (EXTRACT(EPOCH FROM (COALESCE(ot.fecha_completada, NOW()) - ot.fecha_creacion)) / 3600) > pot.sla_horas
            THEN TRUE
          ELSE FALSE
        END                                             AS sla_expired,
        ot.id_orden_padre::TEXT                         AS parent_order_id,
        ot.created_by::TEXT                             AS created_user_id,
        ot.usuario_asignado::TEXT                       AS assigned_user_id,
        empl.ciudadano_id::TEXT                         AS assigned_username,
        NULLIF(TRIM(CONCAT(empl.nombres, ' ', empl.apellidos)), '')
                                                        AS assigned_names,
        ot.usuario_completacion::TEXT                   AS completed_user_id,
        empl_comp.ciudadano_id::TEXT                    AS completed_username,
        NULLIF(TRIM(CONCAT(empl_comp.nombres, ' ', empl_comp.apellidos)), '')
                                                        AS completed_names,
        public.ST_AsText(ot.geom_punto)                 AS coordinates,
        ot.metadata::TEXT                               AS metadata,
        ot.clave_catastral                              AS cadastral_key,
        ot.is_deleted                                   AS is_deleted,
        dt.id_departamento                              AS department_id,
        dt.nombre                                       AS department_name,
        pot.nivel                                       AS priority_level

      FROM work_orders.orden_trabajo ot
      INNER JOIN work_orders.tipo_trabajo tt ON tt.id_tipo_trabajo = ot.id_tipo_trabajo
      LEFT JOIN work_orders.cat_estado_orden ceo ON ceo.codigo = ot.estado
      LEFT JOIN work_orders.cat_origen_orden coo ON coo.codigo = ot.origen
      LEFT JOIN public.empleados empl ON empl.usuario_id = ot.usuario_asignado
      LEFT JOIN public.empleados empl_comp ON empl_comp.usuario_id = ot.usuario_completacion
      LEFT JOIN public.cliente c ON c.cliente_id = ot.id_cliente
      LEFT JOIN public.ciudadano ciud ON ciud.ciudadano_id = c.cliente_id
      LEFT JOIN LATERAL (
        SELECT e.*
        FROM public.empresa e
        WHERE e.cliente_id = c.cliente_id
           OR e.ruc        = c.cliente_id
        LIMIT 1
      ) emp ON c.cliente_id IS NOT NULL
      LEFT JOIN work_orders.departamento_trabajo dt ON tt.id_departamento = dt.id_departamento
      LEFT JOIN work_orders.prioridad_orden_trabajo pot ON ot.id_prioridad = pot.id_prioridad
      LEFT JOIN LATERAL (
        SELECT h.fecha_cambio
        FROM work_orders.historial_estado_orden_trabajo h
        WHERE h.id_orden_trabajo = ot.id_orden_trabajo
          AND h.estado_nuevo IN ('EN_PROCESO', 'EN_PROCESO_INSPECCION', 'EN_PROCESO_INSTALACION')
        ORDER BY h.fecha_cambio ASC, h.id_historial ASC
        LIMIT 1
      ) ini_h ON TRUE
      WHERE ot.is_deleted = FALSE
      AND (
        $1::text IS NULL
        OR ot.codigo_orden ILIKE $1::text
        OR ot.id_cliente::TEXT ILIKE $1::text
        OR ot.clave_catastral ILIKE $1::text
        OR ot.codigo_entidad_origen ILIKE $1::text
      )
      AND (
        $4::text IS NULL
        OR ot.usuario_asignado::text = $4::text
        OR EXISTS (
          SELECT 1 FROM work_orders.asignacion_trabajador_orden ato
          WHERE ato.id_orden_trabajo = ot.id_orden_trabajo
            AND ato.id_trabajador::text = $4::text
            AND ato.is_deleted = FALSE
        )
      )
      ORDER BY ot.fecha_creacion DESC
      LIMIT COALESCE($2::int, 100)
      OFFSET COALESCE($3::int, 0);
      `;
    const values = [term, toNull(limit), toNull(offset), filterUserId];

    const result = await this.databaseService.query<WorkOrderListItemSqlResult>(
      query,
      values,
    );
    const response = result.map((row) =>
      ProcessWorkOrderAdapter.fromWorkOrderListItemSqlResultToWorkOrderListItem(
        row,
      ),
    );
    return response;
  }
}
