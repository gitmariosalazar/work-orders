import {
  AssignmentMode,
  CrewAssignmentStatusCode,
  CrewResourceOperationalStatus,
  CrewResourceType,
  CrewShiftCode,
  CrewStatusCode,
  CrewTypeCode,
  CrewUnavailabilityType,
} from '../../../enums/crew.enums';

export class CrewMemberResponse {
  readonly memberId: string;
  readonly workerId: string;
  readonly username: string;
  readonly fullName: string;
  readonly idCard: string | null;
  readonly phone: string | null;
  readonly roleId: number;
  readonly roleName: string | null;
  readonly isLeader: boolean;
  readonly isTitular: boolean;
  readonly startDate: string | null;

  constructor(params: CrewMemberResponse) {
    Object.assign(this, params);
  }
}

export class CrewSpecialtyResponse {
  readonly workTypeId: number;
  readonly workTypeName: string;
  readonly priorityLevel: number;

  constructor(params: CrewSpecialtyResponse) {
    Object.assign(this, params);
  }
}

export class CrewZoneResponse {
  readonly crewZoneId: string;
  readonly zoneId: number | null;
  readonly zoneName: string | null;
  readonly hydrometricSectorId: number | null;
  readonly sectorName: string | null;
  readonly isPrimary: boolean;

  constructor(params: CrewZoneResponse) {
    Object.assign(this, params);
  }
}

export class CrewResourceResponse {
  readonly resourceId: string;
  readonly crewId: string;
  readonly resourceType: CrewResourceType;
  readonly assetCode: string | null;
  readonly name: string;
  readonly description: string | null;
  readonly quantity: number;
  readonly operationalStatus: CrewResourceOperationalStatus;
  readonly assignedAt: string;
  readonly active: boolean;

  constructor(params: CrewResourceResponse) {
    Object.assign(this, params);
  }
}

export class CrewUnavailabilityResponse {
  readonly unavailabilityId: string;
  readonly crewId: string;
  readonly unavailabilityType: CrewUnavailabilityType;
  readonly startAt: string;
  readonly endAt: string;
  readonly reason: string;
  readonly blocksDispatch: boolean;
  readonly createdAt: string;

  constructor(params: CrewUnavailabilityResponse) {
    Object.assign(this, params);
  }
}

export class CrewSummaryResponse {
  readonly crewId: string;
  readonly code: string;
  readonly name: string;
  readonly description: string | null;
  readonly crewTypeCode: CrewTypeCode;
  readonly crewTypeName: string;
  readonly departmentId: number;
  readonly departmentName: string;
  readonly statusCode: CrewStatusCode;
  readonly statusName: string;
  readonly allowsAssignment: boolean;
  readonly statusColor: string;
  readonly shiftCode: CrewShiftCode;
  readonly shiftName: string;
  readonly leaderId: string | null;
  readonly leaderName: string | null;
  readonly supervisorId: string | null;
  readonly supervisorName: string | null;
  readonly maxWorkOrdersCapacity: number;
  readonly minMembers: number;
  readonly maxMembers: number;
  readonly isTemporary: boolean;
  readonly validFrom: string;
  readonly validUntil: string | null;
  readonly vehiclePlate: string | null;
  readonly vehicleDescription: string | null;
  readonly radioFrequency: string | null;
  readonly contactPhone: string | null;
  readonly colorHex: string;
  readonly latitude: number | null;
  readonly longitude: number | null;
  readonly lastGpsUpdate: string | null;
  readonly active: boolean;
  readonly totalMembers: number;
  readonly members: readonly CrewMemberResponse[];
  readonly specialties: readonly CrewSpecialtyResponse[];
  readonly zones: readonly CrewZoneResponse[];
  readonly activeWorkOrders: number;
  readonly availableCapacity: number;
  readonly occupancyPercentage: number;
  readonly createdAt: string;
  readonly updatedAt: string;

  constructor(params: CrewSummaryResponse) {
    Object.assign(this, params);
  }
}

export class CrewDetailResponse {
  readonly crew: CrewSummaryResponse;
  readonly resources: readonly CrewResourceResponse[];
  readonly upcomingUnavailabilities: readonly CrewUnavailabilityResponse[];
  readonly activeAssignments: readonly CrewActiveAssignmentResponse[];

  constructor(params: CrewDetailResponse) {
    Object.assign(this, params);
  }
}

export class CrewCatalogItemResponse {
  readonly code: string;
  readonly name: string;
  readonly description: string | null;
  readonly colorHex?: string | null;
  readonly allowsAssignment?: boolean;
  readonly startTime?: string | null;
  readonly endTime?: string | null;
  readonly isOnCall?: boolean;

  constructor(params: CrewCatalogItemResponse) {
    Object.assign(this, params);
  }
}

export class CrewRoleCatalogItemResponse {
  readonly roleId: number;
  readonly name: string;
  readonly description: string | null;

  constructor(params: CrewRoleCatalogItemResponse) {
    Object.assign(this, params);
  }
}

export class CrewCatalogsResponse {
  readonly statuses: readonly CrewCatalogItemResponse[];
  readonly types: readonly CrewCatalogItemResponse[];
  readonly shifts: readonly CrewCatalogItemResponse[];
  readonly assignmentStatuses: readonly CrewCatalogItemResponse[];
  readonly reassignmentReasons: readonly CrewCatalogItemResponse[];
  readonly workerRoles: readonly CrewRoleCatalogItemResponse[];

  constructor(params: CrewCatalogsResponse) {
    Object.assign(this, params);
  }
}

export class CrewKpiResponse {
  readonly crewId: string;
  readonly code: string;
  readonly name: string;
  readonly departmentName: string;
  readonly statusCode: CrewStatusCode;
  readonly maxWorkOrdersCapacity: number;
  readonly activeWorkOrders: number;
  readonly overdueActiveWorkOrders: number;
  readonly completedLast30Days: number;
  readonly reassignedLast30Days: number;
  readonly avgExecutionHoursLast30Days: number | null;
  readonly slaCompliancePctLast30Days: number | null;

  constructor(params: CrewKpiResponse) {
    Object.assign(this, params);
  }
}

export class CrewActiveAssignmentResponse {
  readonly assignmentId: string;
  readonly workOrderId: string;
  readonly workOrderCode: string;
  readonly workOrderStatus: string;
  readonly workOrderStatusName: string;
  readonly workTypeName: string;
  readonly priorityLevel: string;
  readonly slaHours: number;
  readonly cadastralKey: string | null;
  readonly address: string;
  readonly crewId: string;
  readonly crewCode: string;
  readonly crewName: string;
  readonly crewTypeCode: CrewTypeCode;
  readonly assignmentStatus: CrewAssignmentStatusCode;
  readonly isPrimaryCrew: boolean;
  readonly assignedAt: string;
  readonly scheduledStartAt: string | null;
  readonly scheduledEndAt: string | null;
  readonly acceptedAt: string | null;
  readonly enRouteAt: string | null;
  readonly arrivedAt: string | null;
  readonly leaderName: string | null;
  readonly assignedMembersCount: number;
  readonly membersSnapshot: readonly CrewMemberResponse[];
  readonly latitude: number | null;
  readonly longitude: number | null;

  constructor(params: CrewActiveAssignmentResponse) {
    Object.assign(this, params);
  }
}

export class CrewSuggestionResponse {
  readonly crewId: string;
  readonly code: string;
  readonly name: string;
  readonly statusCode: CrewStatusCode;
  readonly leaderName: string;
  readonly totalMembers: number;
  readonly activeWorkOrders: number;
  readonly maxWorkOrdersCapacity: number;
  readonly distanceMeters: number | null;
  readonly matchesDepartment: boolean;
  readonly matchesSpecialty: boolean;
  readonly dispatchScore: number;

  constructor(params: CrewSuggestionResponse) {
    Object.assign(this, params);
  }
}

export class CrewScheduleConflictResponse {
  readonly conflictType: 'OT_PROGRAMADA' | 'NOVEDAD_BLOQUEO';
  readonly referenceId: string;
  readonly referenceLabel: string;
  readonly startAt: string;
  readonly endAt: string;

  constructor(params: CrewScheduleConflictResponse) {
    Object.assign(this, params);
  }
}

export class CrewDispatchResultResponse {
  readonly assignmentId: string;
  readonly workOrderId: string;
  readonly crewId: string;
  readonly isPrimaryCrew: boolean;
  readonly action: 'ASSIGNED' | 'UNASSIGNED' | 'STATUS_UPDATED';
  readonly processedAt: string;

  constructor(params: CrewDispatchResultResponse) {
    Object.assign(this, params);
  }
}

export class SyncPendingOrdersResultResponse {
  readonly crewId: string;
  readonly updatedWorkOrdersCount: number;
  readonly syncedAt: string;

  constructor(params: SyncPendingOrdersResultResponse) {
    Object.assign(this, params);
  }
}

export class UnifiedOrderAssignmentResponse {
  readonly workOrderId: string;
  readonly workOrderCode: string;
  readonly workOrderStatus: string;
  readonly assignedCrewId: string | null;
  readonly crewCode: string | null;
  readonly crewName: string | null;
  readonly responsibleUserId: string | null;
  readonly responsibleName: string | null;
  readonly totalPersonnel: number;
  readonly crewPersonnelCount: number;
  readonly reinforcementPersonnelCount: number;
  readonly individualPersonnelCount: number;
  readonly assignmentMode: AssignmentMode;
  readonly supportCrewsCount: number;
  readonly assignedAt: string | null;
  readonly acceptedAt: string | null;
  readonly enRouteAt: string | null;
  readonly arrivedAt: string | null;
  readonly finishedAt: string | null;
  readonly acceptanceMinutes: number | null;
  readonly travelMinutes: number | null;
  readonly onSiteHours: number | null;
  readonly estimatedManHours: number | null;

  constructor(params: UnifiedOrderAssignmentResponse) {
    Object.assign(this, params);
  }
}
