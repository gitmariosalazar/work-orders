import {
  CrewResourceOperationalStatus,
  CrewResourceType,
  CrewUnavailabilityType,
} from '../../../enums/crew.enums';
import { CrewSpecialtyInputDto, CrewZoneInputDto } from './create-crew.request';

export class AddCrewMemberRequest {
  readonly crewId: string;
  readonly workerId: string;
  readonly roleId: number;
  readonly isLeader?: boolean;
  readonly isTitular?: boolean;
  readonly assignedByUserId: string;

  constructor(params: AddCrewMemberRequest) {
    Object.assign(this, params);
  }
}

export class RemoveCrewMemberRequest {
  readonly crewId: string;
  readonly workerId: string;
  readonly exitReason?: string | null;
  readonly removedByUserId: string;

  constructor(params: RemoveCrewMemberRequest) {
    Object.assign(this, params);
  }
}

export class SyncCrewSpecialtiesRequest {
  readonly crewId: string;
  readonly specialties: readonly CrewSpecialtyInputDto[];
  readonly updatedByUserId: string;

  constructor(params: SyncCrewSpecialtiesRequest) {
    Object.assign(this, params);
  }
}

export class SyncCrewZonesRequest {
  readonly crewId: string;
  readonly zones: readonly CrewZoneInputDto[];
  readonly updatedByUserId: string;

  constructor(params: SyncCrewZonesRequest) {
    Object.assign(this, params);
  }
}

export class AddCrewResourceRequest {
  readonly crewId: string;
  readonly resourceType: CrewResourceType;
  readonly assetCode?: string | null;
  readonly name: string;
  readonly description?: string | null;
  readonly quantity?: number;
  readonly operationalStatus?: CrewResourceOperationalStatus;
  readonly createdByUserId: string;

  constructor(params: AddCrewResourceRequest) {
    Object.assign(this, params);
  }
}

export class RemoveCrewResourceRequest {
  readonly crewId: string;
  readonly resourceId: string;
  readonly removedByUserId: string;

  constructor(params: RemoveCrewResourceRequest) {
    Object.assign(this, params);
  }
}

export class CreateCrewUnavailabilityRequest {
  readonly crewId: string;
  readonly unavailabilityType: CrewUnavailabilityType;
  readonly startAt: string;
  readonly endAt: string;
  readonly reason: string;
  readonly blocksDispatch?: boolean;
  readonly createdByUserId: string;

  constructor(params: CreateCrewUnavailabilityRequest) {
    Object.assign(this, params);
  }
}
