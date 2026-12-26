import type { CreateCrewRequest } from '../../domain/schemas/dto/request/create-crew.request';
import type {
  FindCrewsFilterRequest,
  UpdateCrewLocationRequest,
  UpdateCrewRequest,
  UpdateCrewStatusRequest,
} from '../../domain/schemas/dto/request/update-crew.request';
import type {
  AddCrewMemberRequest,
  AddCrewResourceRequest,
  CreateCrewUnavailabilityRequest,
  RemoveCrewMemberRequest,
  RemoveCrewResourceRequest,
  SyncCrewSpecialtiesRequest,
  SyncCrewZonesRequest,
} from '../../domain/schemas/dto/request/manage-crew-member.request';
import type {
  AssignCrewToOrderRequest,
  CheckCrewScheduleConflictRequest,
  SyncPendingOrdersMembersRequest,
  UnassignCrewFromOrderRequest,
  UpdateCrewAssignmentStatusRequest,
} from '../../domain/schemas/dto/request/dispatch-crew.request';
import type {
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

export interface InterfaceCrewUseCase {
  getCatalogs(): Promise<CrewCatalogsResponse>;
  createCrew(request: CreateCrewRequest): Promise<CrewDetailResponse>;
  findAllCrews(filter?: FindCrewsFilterRequest): Promise<CrewSummaryResponse[]>;
  findCrewById(crewId: string): Promise<CrewDetailResponse>;
  updateCrew(request: UpdateCrewRequest): Promise<CrewSummaryResponse>;
  updateCrewStatus(
    request: UpdateCrewStatusRequest,
  ): Promise<CrewSummaryResponse>;
  updateCrewLocation(
    request: UpdateCrewLocationRequest,
  ): Promise<CrewSummaryResponse>;
  deleteCrew(
    crewId: string,
    deletedByUserId: string,
  ): Promise<{ deleted: boolean }>;

  addCrewMember(request: AddCrewMemberRequest): Promise<CrewSummaryResponse>;
  removeCrewMember(
    request: RemoveCrewMemberRequest,
  ): Promise<CrewSummaryResponse>;
  syncCrewSpecialties(
    request: SyncCrewSpecialtiesRequest,
  ): Promise<CrewSummaryResponse>;
  syncCrewZones(request: SyncCrewZonesRequest): Promise<CrewSummaryResponse>;
  addCrewResource(
    request: AddCrewResourceRequest,
  ): Promise<CrewResourceResponse>;
  removeCrewResource(
    request: RemoveCrewResourceRequest,
  ): Promise<{ deleted: boolean }>;
  createCrewUnavailability(
    request: CreateCrewUnavailabilityRequest,
  ): Promise<CrewUnavailabilityResponse>;

  suggestCrewsForOrder(
    workOrderId: string,
    limit?: number,
  ): Promise<CrewSuggestionResponse[]>;
  checkScheduleConflicts(
    request: CheckCrewScheduleConflictRequest,
  ): Promise<CrewScheduleConflictResponse[]>;
  assignCrewToOrder(
    request: AssignCrewToOrderRequest,
  ): Promise<CrewDispatchResultResponse>;
  unassignCrewFromOrder(
    request: UnassignCrewFromOrderRequest,
  ): Promise<CrewDispatchResultResponse>;
  updateCrewAssignmentStatus(
    request: UpdateCrewAssignmentStatusRequest,
  ): Promise<CrewDispatchResultResponse>;
  syncPendingOrdersMembers(
    request: SyncPendingOrdersMembersRequest,
  ): Promise<SyncPendingOrdersResultResponse>;

  getCrewsKpis(departmentId?: number): Promise<CrewKpiResponse[]>;
  getActiveAssignments(
    crewId?: string,
  ): Promise<CrewActiveAssignmentResponse[]>;
  getUnifiedOrderAssignment(
    workOrderId: string,
  ): Promise<UnifiedOrderAssignmentResponse>;
}
