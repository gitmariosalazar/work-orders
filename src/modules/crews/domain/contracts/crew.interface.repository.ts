import type { CrewModel } from '../schemas/models/crew.model';
import type {
  FindCrewsFilterRequest,
  UpdateCrewLocationRequest,
  UpdateCrewRequest,
  UpdateCrewStatusRequest,
} from '../schemas/dto/request/update-crew.request';
import type {
  AddCrewMemberRequest,
  AddCrewResourceRequest,
  CreateCrewUnavailabilityRequest,
  RemoveCrewMemberRequest,
  RemoveCrewResourceRequest,
  SyncCrewSpecialtiesRequest,
  SyncCrewZonesRequest,
} from '../schemas/dto/request/manage-crew-member.request';
import type {
  AssignCrewToOrderRequest,
  CheckCrewScheduleConflictRequest,
  SyncPendingOrdersMembersRequest,
  UnassignCrewFromOrderRequest,
  UpdateCrewAssignmentStatusRequest,
} from '../schemas/dto/request/dispatch-crew.request';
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
} from '../schemas/dto/response/crew.response';

export const CREW_REPOSITORY_TOKEN = 'CrewRepository';

export interface InterfaceCrewRepository {
  getCatalogs(): Promise<CrewCatalogsResponse>;
  createCrew(model: CrewModel): Promise<CrewDetailResponse>;
  findAllCrews(filter: FindCrewsFilterRequest): Promise<CrewSummaryResponse[]>;
  findCrewById(crewId: string): Promise<CrewDetailResponse | null>;
  updateCrew(request: UpdateCrewRequest): Promise<CrewSummaryResponse | null>;
  updateCrewStatus(
    request: UpdateCrewStatusRequest,
  ): Promise<CrewSummaryResponse | null>;
  updateCrewLocation(
    request: UpdateCrewLocationRequest,
  ): Promise<CrewSummaryResponse | null>;
  deleteCrew(crewId: string, deletedByUserId: string): Promise<boolean>;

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
  removeCrewResource(request: RemoveCrewResourceRequest): Promise<boolean>;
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
  ): Promise<UnifiedOrderAssignmentResponse | null>;
}
