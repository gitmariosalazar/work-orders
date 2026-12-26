import {
  CrewResourceOperationalStatus,
  CrewResourceType,
  CrewShiftCode,
  CrewStatusCode,
  CrewTypeCode,
} from '../../../enums/crew.enums';

export class CrewInitialMemberDto {
  readonly workerId: string;
  readonly roleId: number;
  readonly isLeader: boolean;
  readonly isTitular: boolean;

  constructor(params: {
    workerId: string;
    roleId: number;
    isLeader?: boolean;
    isTitular?: boolean;
  }) {
    this.workerId = params.workerId;
    this.roleId = params.roleId;
    this.isLeader = params.isLeader ?? false;
    this.isTitular = params.isTitular ?? true;
  }
}

export class CrewSpecialtyInputDto {
  readonly workTypeId: number;
  readonly priorityLevel: number;

  constructor(params: { workTypeId: number; priorityLevel?: number }) {
    this.workTypeId = params.workTypeId;
    this.priorityLevel = params.priorityLevel ?? 1;
  }
}

export class CrewZoneInputDto {
  readonly zoneId?: number | null;
  readonly hydrometricSectorId?: number | null;
  readonly isPrimary: boolean;

  constructor(params: {
    zoneId?: number | null;
    hydrometricSectorId?: number | null;
    isPrimary?: boolean;
  }) {
    this.zoneId = params.zoneId ?? null;
    this.hydrometricSectorId = params.hydrometricSectorId ?? null;
    this.isPrimary = params.isPrimary ?? false;
  }
}

export class CrewResourceInputDto {
  readonly resourceType: CrewResourceType;
  readonly assetCode?: string | null;
  readonly name: string;
  readonly description?: string | null;
  readonly quantity: number;
  readonly operationalStatus: CrewResourceOperationalStatus;

  constructor(params: {
    resourceType: CrewResourceType;
    assetCode?: string | null;
    name: string;
    description?: string | null;
    quantity?: number;
    operationalStatus?: CrewResourceOperationalStatus;
  }) {
    this.resourceType = params.resourceType;
    this.assetCode = params.assetCode ?? null;
    this.name = params.name;
    this.description = params.description ?? null;
    this.quantity = params.quantity ?? 1;
    this.operationalStatus = params.operationalStatus ?? 'OPERATIVO';
  }
}

export class CreateCrewRequest {
  readonly code?: string | null;
  readonly name: string;
  readonly description?: string | null;
  readonly crewTypeCode: CrewTypeCode;
  readonly departmentId: number;
  readonly statusCode?: CrewStatusCode;
  readonly shiftCode?: CrewShiftCode;
  readonly supervisorId?: string | null;
  readonly maxWorkOrdersCapacity?: number;
  readonly minMembers?: number;
  readonly maxMembers?: number;
  readonly isTemporary?: boolean;
  readonly validFrom?: string | null;
  readonly validUntil?: string | null;
  readonly vehiclePlate?: string | null;
  readonly vehicleDescription?: string | null;
  readonly radioFrequency?: string | null;
  readonly contactPhone?: string | null;
  readonly colorHex?: string | null;
  readonly latitude?: number | null;
  readonly longitude?: number | null;
  readonly metadata?: Record<string, unknown>;
  readonly members?: readonly CrewInitialMemberDto[];
  readonly specialties?: readonly CrewSpecialtyInputDto[];
  readonly zones?: readonly CrewZoneInputDto[];
  readonly resources?: readonly CrewResourceInputDto[];
  readonly createdByUserId: string;

  constructor(params: CreateCrewRequest) {
    Object.assign(this, params);
  }
}
