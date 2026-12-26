import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { CrewService } from '../../application/services/crew.service';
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

@Controller('crews')
export class CrewController {
  constructor(private readonly crewService: CrewService) {}

  @MessagePattern('work-orders.crews.catalogs')
  async getCatalogs() {
    return this.crewService.getCatalogs();
  }

  @MessagePattern('work-orders.crews.create')
  async createCrew(@Payload() payload: CreateCrewRequest) {
    return this.crewService.createCrew(payload);
  }

  @MessagePattern('work-orders.crews.find-all')
  async findAllCrews(@Payload() payload?: FindCrewsFilterRequest) {
    return this.crewService.findAllCrews(payload);
  }

  @MessagePattern('work-orders.crews.find-by-id')
  async findCrewById(@Payload() payload: string | { crewId: string }) {
    const crewId =
      typeof payload === 'string' ? payload : (payload?.crewId ?? '');
    return this.crewService.findCrewById(crewId);
  }

  @MessagePattern('work-orders.crews.update')
  async updateCrew(@Payload() payload: UpdateCrewRequest) {
    return this.crewService.updateCrew(payload);
  }

  @MessagePattern('work-orders.crews.update-status')
  async updateCrewStatus(@Payload() payload: UpdateCrewStatusRequest) {
    return this.crewService.updateCrewStatus(payload);
  }

  @MessagePattern('work-orders.crews.update-location')
  async updateCrewLocation(@Payload() payload: UpdateCrewLocationRequest) {
    return this.crewService.updateCrewLocation(payload);
  }

  @MessagePattern('work-orders.crews.delete')
  async deleteCrew(
    @Payload() payload: { crewId: string; deletedByUserId: string },
  ) {
    return this.crewService.deleteCrew(
      payload?.crewId,
      payload?.deletedByUserId,
    );
  }

  @MessagePattern('work-orders.crews.add-member')
  async addCrewMember(@Payload() payload: AddCrewMemberRequest) {
    return this.crewService.addCrewMember(payload);
  }

  @MessagePattern('work-orders.crews.remove-member')
  async removeCrewMember(@Payload() payload: RemoveCrewMemberRequest) {
    return this.crewService.removeCrewMember(payload);
  }

  @MessagePattern('work-orders.crews.sync-specialties')
  async syncCrewSpecialties(@Payload() payload: SyncCrewSpecialtiesRequest) {
    return this.crewService.syncCrewSpecialties(payload);
  }

  @MessagePattern('work-orders.crews.sync-zones')
  async syncCrewZones(@Payload() payload: SyncCrewZonesRequest) {
    return this.crewService.syncCrewZones(payload);
  }

  @MessagePattern('work-orders.crews.add-resource')
  async addCrewResource(@Payload() payload: AddCrewResourceRequest) {
    return this.crewService.addCrewResource(payload);
  }

  @MessagePattern('work-orders.crews.remove-resource')
  async removeCrewResource(@Payload() payload: RemoveCrewResourceRequest) {
    return this.crewService.removeCrewResource(payload);
  }

  @MessagePattern('work-orders.crews.add-unavailability')
  async createCrewUnavailability(
    @Payload() payload: CreateCrewUnavailabilityRequest,
  ) {
    return this.crewService.createCrewUnavailability(payload);
  }

  @MessagePattern('work-orders.crews.suggest-for-order')
  async suggestCrewsForOrder(
    @Payload() payload: string | { workOrderId: string; limit?: number },
  ) {
    const workOrderId =
      typeof payload === 'string' ? payload : (payload?.workOrderId ?? '');
    const limit = typeof payload === 'object' ? payload?.limit : undefined;
    return this.crewService.suggestCrewsForOrder(workOrderId, limit);
  }

  @MessagePattern('work-orders.crews.check-schedule-conflicts')
  async checkScheduleConflicts(
    @Payload() payload: CheckCrewScheduleConflictRequest,
  ) {
    return this.crewService.checkScheduleConflicts(payload);
  }

  @MessagePattern('work-orders.crews.assign-order')
  async assignCrewToOrder(@Payload() payload: AssignCrewToOrderRequest) {
    return this.crewService.assignCrewToOrder(payload);
  }

  @MessagePattern('work-orders.crews.unassign-order')
  async unassignCrewFromOrder(
    @Payload() payload: UnassignCrewFromOrderRequest,
  ) {
    return this.crewService.unassignCrewFromOrder(payload);
  }

  @MessagePattern('work-orders.crews.update-assignment-status')
  async updateCrewAssignmentStatus(
    @Payload() payload: UpdateCrewAssignmentStatusRequest,
  ) {
    return this.crewService.updateCrewAssignmentStatus(payload);
  }

  @MessagePattern('work-orders.crews.sync-pending-orders')
  async syncPendingOrdersMembers(
    @Payload() payload: SyncPendingOrdersMembersRequest,
  ) {
    return this.crewService.syncPendingOrdersMembers(payload);
  }

  @MessagePattern('work-orders.crews.kpis')
  async getCrewsKpis(@Payload() payload?: { departmentId?: number }) {
    return this.crewService.getCrewsKpis(payload?.departmentId);
  }

  @MessagePattern('work-orders.crews.active-assignments')
  async getActiveAssignments(
    @Payload() payload?: string | { crewId?: string },
  ) {
    const crewId = typeof payload === 'string' ? payload : payload?.crewId;
    return this.crewService.getActiveAssignments(crewId);
  }

  @MessagePattern('work-orders.crews.unified-order-assignment')
  async getUnifiedOrderAssignment(
    @Payload() payload: string | { workOrderId: string },
  ) {
    const workOrderId =
      typeof payload === 'string' ? payload : (payload?.workOrderId ?? '');
    return this.crewService.getUnifiedOrderAssignment(workOrderId);
  }
}
