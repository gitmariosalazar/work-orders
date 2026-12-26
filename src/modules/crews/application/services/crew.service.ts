import { Inject, Injectable } from '@nestjs/common';
import { RpcException } from '@nestjs/microservices';
import { statusCode } from '../../../../settings/environments/status-code';
import {
  CREW_REPOSITORY_TOKEN,
  type InterfaceCrewRepository,
} from '../../domain/contracts/crew.interface.repository';
import { CrewDispatchPolicy } from '../../domain/policies/crew-dispatch.policy';
import { CreateCrewRequest } from '../../domain/schemas/dto/request/create-crew.request';
import {
  FindCrewsFilterRequest,
  UpdateCrewLocationRequest,
  UpdateCrewRequest,
  UpdateCrewStatusRequest,
} from '../../domain/schemas/dto/request/update-crew.request';
import {
  AddCrewMemberRequest,
  AddCrewResourceRequest,
  CreateCrewUnavailabilityRequest,
  RemoveCrewMemberRequest,
  RemoveCrewResourceRequest,
  SyncCrewSpecialtiesRequest,
  SyncCrewZonesRequest,
} from '../../domain/schemas/dto/request/manage-crew-member.request';
import {
  AssignCrewToOrderRequest,
  CheckCrewScheduleConflictRequest,
  SyncPendingOrdersMembersRequest,
  UnassignCrewFromOrderRequest,
  UpdateCrewAssignmentStatusRequest,
} from '../../domain/schemas/dto/request/dispatch-crew.request';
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
} from '../../domain/schemas/dto/response/crew.response';
import { CrewMapper } from '../mappers/crew.mapper';
import type { InterfaceCrewUseCase } from '../usecases/crew.use-case.interface';

@Injectable()
export class CrewService implements InterfaceCrewUseCase {
  constructor(
    @Inject(CREW_REPOSITORY_TOKEN)
    private readonly crewRepository: InterfaceCrewRepository,
  ) {}

  async getCatalogs(): Promise<CrewCatalogsResponse> {
    return this.crewRepository.getCatalogs();
  }

  async createCrew(request: CreateCrewRequest): Promise<CrewDetailResponse> {
    const validation = CrewDispatchPolicy.validateCreateCrew(request);
    if (!validation.valid) {
      throw new RpcException({
        statusCode: statusCode.BAD_REQUEST,
        message: validation.errors,
      });
    }

    const model = CrewMapper.fromCreateRequestToModel(request);
    return this.crewRepository.createCrew(model);
  }

  async findAllCrews(
    filter?: FindCrewsFilterRequest,
  ): Promise<CrewSummaryResponse[]> {
    const normalizedFilter = new FindCrewsFilterRequest({
      ...filter,
      limit: Math.min(Math.max(filter?.limit ?? 100, 1), 500),
      offset: Math.max(filter?.offset ?? 0, 0),
    });
    return this.crewRepository.findAllCrews(normalizedFilter);
  }

  async findCrewById(crewId: string): Promise<CrewDetailResponse> {
    this.requireNonEmptyString(crewId, 'crewId');

    const crew = await this.crewRepository.findCrewById(crewId.trim());
    if (!crew) {
      throw new RpcException({
        statusCode: statusCode.NOT_FOUND,
        message: `Cuadrilla ${crewId} no encontrada.`,
      });
    }
    return crew;
  }

  async updateCrew(request: UpdateCrewRequest): Promise<CrewSummaryResponse> {
    const validation = CrewDispatchPolicy.validateUpdateCrew(request);
    if (!validation.valid) {
      throw new RpcException({
        statusCode: statusCode.BAD_REQUEST,
        message: validation.errors,
      });
    }

    const updated = await this.crewRepository.updateCrew(request);
    if (!updated) {
      throw new RpcException({
        statusCode: statusCode.NOT_FOUND,
        message: `Cuadrilla ${request.crewId} no encontrada o versión desactualizada.`,
      });
    }
    return updated;
  }

  async updateCrewStatus(
    request: UpdateCrewStatusRequest,
  ): Promise<CrewSummaryResponse> {
    this.requireNonEmptyString(request?.crewId, 'crewId');
    this.requireNonEmptyString(request?.updatedByUserId, 'updatedByUserId');

    if (!CrewDispatchPolicy.validateCrewStatusCode(request?.statusCode)) {
      throw new RpcException({
        statusCode: statusCode.BAD_REQUEST,
        message: `Estado de cuadrilla inválido: ${String(request?.statusCode)}.`,
      });
    }

    const updated = await this.crewRepository.updateCrewStatus(request);
    if (!updated) {
      throw new RpcException({
        statusCode: statusCode.NOT_FOUND,
        message: `Cuadrilla ${request.crewId} no encontrada.`,
      });
    }
    return updated;
  }

  async updateCrewLocation(
    request: UpdateCrewLocationRequest,
  ): Promise<CrewSummaryResponse> {
    this.requireNonEmptyString(request?.crewId, 'crewId');
    const coordCheck = CrewDispatchPolicy.validateCoordinates(
      request?.latitude,
      request?.longitude,
    );
    if (!coordCheck.valid) {
      throw new RpcException({
        statusCode: statusCode.BAD_REQUEST,
        message: coordCheck.errors,
      });
    }

    const updated = await this.crewRepository.updateCrewLocation(request);
    if (!updated) {
      throw new RpcException({
        statusCode: statusCode.NOT_FOUND,
        message: `Cuadrilla ${request.crewId} no encontrada.`,
      });
    }
    return updated;
  }

  async deleteCrew(
    crewId: string,
    deletedByUserId: string,
  ): Promise<{ deleted: boolean }> {
    this.requireNonEmptyString(crewId, 'crewId');
    this.requireNonEmptyString(deletedByUserId, 'deletedByUserId');

    const deleted = await this.crewRepository.deleteCrew(
      crewId.trim(),
      deletedByUserId.trim(),
    );
    if (!deleted) {
      throw new RpcException({
        statusCode: statusCode.NOT_FOUND,
        message: `Cuadrilla ${crewId} no encontrada.`,
      });
    }
    return { deleted: true };
  }

  async addCrewMember(
    request: AddCrewMemberRequest,
  ): Promise<CrewSummaryResponse> {
    const validation = CrewDispatchPolicy.validateAddMember(request);
    if (!validation.valid) {
      throw new RpcException({
        statusCode: statusCode.BAD_REQUEST,
        message: validation.errors,
      });
    }

    return this.crewRepository.addCrewMember(request);
  }

  async removeCrewMember(
    request: RemoveCrewMemberRequest,
  ): Promise<CrewSummaryResponse> {
    this.requireNonEmptyString(request?.crewId, 'crewId');
    this.requireNonEmptyString(request?.workerId, 'workerId');
    this.requireNonEmptyString(request?.removedByUserId, 'removedByUserId');

    return this.crewRepository.removeCrewMember(request);
  }

  async syncCrewSpecialties(
    request: SyncCrewSpecialtiesRequest,
  ): Promise<CrewSummaryResponse> {
    this.requireNonEmptyString(request?.crewId, 'crewId');
    this.requireNonEmptyString(request?.updatedByUserId, 'updatedByUserId');

    const specialties = request.specialties;
    if (!this.isArrayValue(specialties)) {
      throw new RpcException({
        statusCode: statusCode.BAD_REQUEST,
        message: 'specialties debe ser un arreglo.',
      });
    }

    for (const spec of specialties) {
      if (!Number.isInteger(spec.workTypeId) || spec.workTypeId <= 0) {
        throw new RpcException({
          statusCode: statusCode.BAD_REQUEST,
          message: 'Cada especialidad requiere un workTypeId entero positivo.',
        });
      }
      const priority = spec.priorityLevel ?? 1;
      if (!Number.isInteger(priority) || priority < 1 || priority > 5) {
        throw new RpcException({
          statusCode: statusCode.BAD_REQUEST,
          message: 'priorityLevel debe estar entre 1 y 5.',
        });
      }
    }

    return this.crewRepository.syncCrewSpecialties(request);
  }

  async syncCrewZones(
    request: SyncCrewZonesRequest,
  ): Promise<CrewSummaryResponse> {
    this.requireNonEmptyString(request?.crewId, 'crewId');
    this.requireNonEmptyString(request?.updatedByUserId, 'updatedByUserId');

    const zones = request.zones;
    if (!this.isArrayValue(zones)) {
      throw new RpcException({
        statusCode: statusCode.BAD_REQUEST,
        message: 'zones debe ser un arreglo.',
      });
    }

    for (const zone of zones) {
      if (zone.zoneId == null && zone.hydrometricSectorId == null) {
        throw new RpcException({
          statusCode: statusCode.BAD_REQUEST,
          message: 'Cada cobertura requiere zoneId o hydrometricSectorId.',
        });
      }
    }

    return this.crewRepository.syncCrewZones(request);
  }

  async addCrewResource(
    request: AddCrewResourceRequest,
  ): Promise<CrewResourceResponse> {
    const validation = CrewDispatchPolicy.validateAddResource(request);
    if (!validation.valid) {
      throw new RpcException({
        statusCode: statusCode.BAD_REQUEST,
        message: validation.errors,
      });
    }

    return this.crewRepository.addCrewResource(request);
  }

  async removeCrewResource(
    request: RemoveCrewResourceRequest,
  ): Promise<{ deleted: boolean }> {
    this.requireNonEmptyString(request?.crewId, 'crewId');
    this.requireNonEmptyString(request?.resourceId, 'resourceId');
    this.requireNonEmptyString(request?.removedByUserId, 'removedByUserId');

    const deleted = await this.crewRepository.removeCrewResource(request);
    if (!deleted) {
      throw new RpcException({
        statusCode: statusCode.NOT_FOUND,
        message: `Recurso ${request.resourceId} no encontrado en la cuadrilla.`,
      });
    }
    return { deleted: true };
  }

  async createCrewUnavailability(
    request: CreateCrewUnavailabilityRequest,
  ): Promise<CrewUnavailabilityResponse> {
    const validation = CrewDispatchPolicy.validateUnavailability(request);
    if (!validation.valid) {
      throw new RpcException({
        statusCode: statusCode.BAD_REQUEST,
        message: validation.errors,
      });
    }

    return this.crewRepository.createCrewUnavailability(request);
  }

  async suggestCrewsForOrder(
    workOrderId: string,
    limit?: number,
  ): Promise<CrewSuggestionResponse[]> {
    this.requireNonEmptyString(workOrderId, 'workOrderId');
    const safeLimit = Math.min(Math.max(limit ?? 10, 1), 50);
    return this.crewRepository.suggestCrewsForOrder(
      workOrderId.trim(),
      safeLimit,
    );
  }

  async checkScheduleConflicts(
    request: CheckCrewScheduleConflictRequest,
  ): Promise<CrewScheduleConflictResponse[]> {
    this.requireNonEmptyString(request?.crewId, 'crewId');
    const range = CrewDispatchPolicy.validateDateRange(
      request?.startAt,
      request?.endAt,
      'consulta de agenda',
    );
    if (!range.valid) {
      throw new RpcException({
        statusCode: statusCode.BAD_REQUEST,
        message: range.errors,
      });
    }

    return this.crewRepository.checkScheduleConflicts(request);
  }

  async assignCrewToOrder(
    request: AssignCrewToOrderRequest,
  ): Promise<CrewDispatchResultResponse> {
    this.requireNonEmptyString(request?.workOrderId, 'workOrderId');
    this.requireNonEmptyString(request?.crewId, 'crewId');
    this.requireNonEmptyString(request?.assignedByUserId, 'assignedByUserId');

    if (
      !CrewDispatchPolicy.validateReassignmentReasonCode(
        request.reassignmentReasonCode,
      )
    ) {
      throw new RpcException({
        statusCode: statusCode.BAD_REQUEST,
        message: `Motivo de reasignación inválido: ${String(request.reassignmentReasonCode)}.`,
      });
    }

    if (request.scheduledStartAt && request.scheduledEndAt) {
      const range = CrewDispatchPolicy.validateDateRange(
        request.scheduledStartAt,
        request.scheduledEndAt,
        'programación de la OT',
      );
      if (!range.valid) {
        throw new RpcException({
          statusCode: statusCode.BAD_REQUEST,
          message: range.errors,
        });
      }

      if (request.enforceScheduleConflictCheck) {
        const conflicts = await this.crewRepository.checkScheduleConflicts(
          new CheckCrewScheduleConflictRequest({
            crewId: request.crewId,
            startAt: request.scheduledStartAt,
            endAt: request.scheduledEndAt,
            excludeWorkOrderId: request.workOrderId,
          }),
        );
        if (conflicts.length > 0) {
          throw new RpcException({
            statusCode: statusCode.CONFLICT,
            message: `La cuadrilla presenta ${conflicts.length} conflicto(s) de agenda en el horario programado: ${conflicts[0].referenceLabel}.`,
          });
        }
      }
    }

    return this.crewRepository.assignCrewToOrder(request);
  }

  async unassignCrewFromOrder(
    request: UnassignCrewFromOrderRequest,
  ): Promise<CrewDispatchResultResponse> {
    this.requireNonEmptyString(request?.workOrderId, 'workOrderId');
    this.requireNonEmptyString(request?.crewId, 'crewId');
    this.requireNonEmptyString(
      request?.unassignedByUserId,
      'unassignedByUserId',
    );

    if (
      !CrewDispatchPolicy.validateReassignmentReasonCode(
        request.reassignmentReasonCode,
      )
    ) {
      throw new RpcException({
        statusCode: statusCode.BAD_REQUEST,
        message: `Motivo de desasignación inválido: ${String(request.reassignmentReasonCode)}.`,
      });
    }

    return this.crewRepository.unassignCrewFromOrder(request);
  }

  async updateCrewAssignmentStatus(
    request: UpdateCrewAssignmentStatusRequest,
  ): Promise<CrewDispatchResultResponse> {
    this.requireNonEmptyString(request?.assignmentId, 'assignmentId');
    this.requireNonEmptyString(request?.updatedByUserId, 'updatedByUserId');

    if (!CrewDispatchPolicy.validateAssignmentStatusCode(request?.statusCode)) {
      throw new RpcException({
        statusCode: statusCode.BAD_REQUEST,
        message: `Estado de asignación inválido: ${String(request?.statusCode)}.`,
      });
    }

    return this.crewRepository.updateCrewAssignmentStatus(request);
  }

  async syncPendingOrdersMembers(
    request: SyncPendingOrdersMembersRequest,
  ): Promise<SyncPendingOrdersResultResponse> {
    this.requireNonEmptyString(request?.crewId, 'crewId');
    this.requireNonEmptyString(request?.updatedByUserId, 'updatedByUserId');

    return this.crewRepository.syncPendingOrdersMembers(request);
  }

  async getCrewsKpis(departmentId?: number): Promise<CrewKpiResponse[]> {
    if (
      departmentId !== undefined &&
      (!Number.isInteger(departmentId) || departmentId <= 0)
    ) {
      throw new RpcException({
        statusCode: statusCode.BAD_REQUEST,
        message: 'departmentId debe ser un entero positivo.',
      });
    }
    return this.crewRepository.getCrewsKpis(departmentId);
  }

  async getActiveAssignments(
    crewId?: string,
  ): Promise<CrewActiveAssignmentResponse[]> {
    const cleanCrewId = crewId?.trim() || undefined;
    return this.crewRepository.getActiveAssignments(cleanCrewId);
  }

  async getUnifiedOrderAssignment(
    workOrderId: string,
  ): Promise<UnifiedOrderAssignmentResponse> {
    this.requireNonEmptyString(workOrderId, 'workOrderId');

    const result = await this.crewRepository.getUnifiedOrderAssignment(
      workOrderId.trim(),
    );
    if (!result) {
      throw new RpcException({
        statusCode: statusCode.NOT_FOUND,
        message: `Orden de trabajo ${workOrderId} no encontrada.`,
      });
    }
    return result;
  }

  private isArrayValue(value: unknown): boolean {
    return Array.isArray(value);
  }

  private requireNonEmptyString(value: unknown, fieldName: string): void {
    if (typeof value !== 'string' || value.trim() === '') {
      throw new RpcException({
        statusCode: statusCode.BAD_REQUEST,
        message: `${fieldName} es requerido.`,
      });
    }
  }
}
