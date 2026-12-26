import {
  CrewAssignmentStatusCode,
  ReassignmentReasonCode,
} from '../../../enums/crew.enums';

export class AssignCrewToOrderRequest {
  readonly workOrderId: string;
  readonly crewId: string;
  readonly assignedByUserId: string;
  readonly isPrimaryCrew?: boolean;
  readonly scheduledStartAt?: string | null;
  readonly scheduledEndAt?: string | null;
  readonly reassignmentReasonCode?: ReassignmentReasonCode | null;
  readonly observations?: string | null;
  readonly enforceScheduleConflictCheck?: boolean;

  constructor(params: AssignCrewToOrderRequest) {
    Object.assign(this, params);
  }
}

export class UnassignCrewFromOrderRequest {
  readonly workOrderId: string;
  readonly crewId: string;
  readonly unassignedByUserId: string;
  readonly reassignmentReasonCode?: ReassignmentReasonCode | null;
  readonly observations?: string | null;

  constructor(params: UnassignCrewFromOrderRequest) {
    Object.assign(this, params);
  }
}

export class UpdateCrewAssignmentStatusRequest {
  readonly assignmentId: string;
  readonly statusCode: CrewAssignmentStatusCode;
  readonly observations?: string | null;
  readonly updatedByUserId: string;

  constructor(params: UpdateCrewAssignmentStatusRequest) {
    Object.assign(this, params);
  }
}

export class SyncPendingOrdersMembersRequest {
  readonly crewId: string;
  readonly updatedByUserId: string;

  constructor(params: SyncPendingOrdersMembersRequest) {
    Object.assign(this, params);
  }
}

export class CheckCrewScheduleConflictRequest {
  readonly crewId: string;
  readonly startAt: string;
  readonly endAt: string;
  readonly excludeWorkOrderId?: string | null;

  constructor(params: CheckCrewScheduleConflictRequest) {
    Object.assign(this, params);
  }
}
