import {
  CrewShiftCode,
  CrewStatusCode,
  CrewTypeCode,
} from '../../../enums/crew.enums';

export class UpdateCrewRequest {
  readonly crewId: string;
  readonly name?: string;
  readonly description?: string | null;
  readonly crewTypeCode?: CrewTypeCode;
  readonly departmentId?: number;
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
  readonly metadata?: Record<string, unknown>;
  readonly active?: boolean;
  readonly expectedVersion?: number;
  readonly updatedByUserId: string;

  constructor(params: UpdateCrewRequest) {
    Object.assign(this, params);
  }
}

export class UpdateCrewStatusRequest {
  readonly crewId: string;
  readonly statusCode: CrewStatusCode;
  readonly reason?: string | null;
  readonly updatedByUserId: string;

  constructor(params: UpdateCrewStatusRequest) {
    Object.assign(this, params);
  }
}

export class UpdateCrewLocationRequest {
  readonly crewId: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly updatedByUserId?: string;

  constructor(params: UpdateCrewLocationRequest) {
    Object.assign(this, params);
  }
}

export class FindCrewsFilterRequest {
  readonly search?: string;
  readonly departmentId?: number;
  readonly crewTypeCode?: CrewTypeCode;
  readonly statusCode?: CrewStatusCode;
  readonly shiftCode?: CrewShiftCode;
  readonly onlyAvailable?: boolean;
  readonly onlyActive?: boolean;
  readonly limit?: number;
  readonly offset?: number;

  constructor(params?: Partial<FindCrewsFilterRequest>) {
    if (params) {
      Object.assign(this, params);
    }
  }
}
