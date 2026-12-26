import {
  CrewShiftCode,
  CrewStatusCode,
  CrewTypeCode,
} from '../../enums/crew.enums';
import {
  CrewInitialMemberDto,
  CrewResourceInputDto,
  CrewSpecialtyInputDto,
  CrewZoneInputDto,
} from '../dto/request/create-crew.request';

export interface CrewModelProps {
  readonly code: string | null;
  readonly name: string;
  readonly description: string | null;
  readonly crewTypeCode: CrewTypeCode;
  readonly departmentId: number;
  readonly statusCode: CrewStatusCode;
  readonly shiftCode: CrewShiftCode;
  readonly supervisorId: string | null;
  readonly maxWorkOrdersCapacity: number;
  readonly minMembers: number;
  readonly maxMembers: number;
  readonly isTemporary: boolean;
  readonly validFrom: Date;
  readonly validUntil: Date | null;
  readonly vehiclePlate: string | null;
  readonly vehicleDescription: string | null;
  readonly radioFrequency: string | null;
  readonly contactPhone: string | null;
  readonly colorHex: string;
  readonly latitude: number | null;
  readonly longitude: number | null;
  readonly metadata: Record<string, unknown>;
  readonly members: readonly CrewInitialMemberDto[];
  readonly specialties: readonly CrewSpecialtyInputDto[];
  readonly zones: readonly CrewZoneInputDto[];
  readonly resources: readonly CrewResourceInputDto[];
  readonly createdByUserId: string;
}

/**
 * Pure Domain Entity representing a Crew (Cuadrilla) creation aggregate.
 * Zero framework or infrastructure dependencies.
 */
export class CrewModel {
  private readonly props: CrewModelProps;

  constructor(props: CrewModelProps) {
    this.props = Object.freeze({ ...props });
  }

  getCode(): string | null {
    return this.props.code;
  }

  getName(): string {
    return this.props.name;
  }

  getDescription(): string | null {
    return this.props.description;
  }

  getCrewTypeCode(): CrewTypeCode {
    return this.props.crewTypeCode;
  }

  getDepartmentId(): number {
    return this.props.departmentId;
  }

  getStatusCode(): CrewStatusCode {
    return this.props.statusCode;
  }

  getShiftCode(): CrewShiftCode {
    return this.props.shiftCode;
  }

  getSupervisorId(): string | null {
    return this.props.supervisorId;
  }

  getMaxWorkOrdersCapacity(): number {
    return this.props.maxWorkOrdersCapacity;
  }

  getMinMembers(): number {
    return this.props.minMembers;
  }

  getMaxMembers(): number {
    return this.props.maxMembers;
  }

  isTemporaryCrew(): boolean {
    return this.props.isTemporary;
  }

  getValidFrom(): Date {
    return this.props.validFrom;
  }

  getValidUntil(): Date | null {
    return this.props.validUntil;
  }

  getVehiclePlate(): string | null {
    return this.props.vehiclePlate;
  }

  getVehicleDescription(): string | null {
    return this.props.vehicleDescription;
  }

  getRadioFrequency(): string | null {
    return this.props.radioFrequency;
  }

  getContactPhone(): string | null {
    return this.props.contactPhone;
  }

  getColorHex(): string {
    return this.props.colorHex;
  }

  getLatitude(): number | null {
    return this.props.latitude;
  }

  getLongitude(): number | null {
    return this.props.longitude;
  }

  getMetadata(): Record<string, unknown> {
    return this.props.metadata;
  }

  getMembers(): readonly CrewInitialMemberDto[] {
    return this.props.members;
  }

  getSpecialties(): readonly CrewSpecialtyInputDto[] {
    return this.props.specialties;
  }

  getZones(): readonly CrewZoneInputDto[] {
    return this.props.zones;
  }

  getResources(): readonly CrewResourceInputDto[] {
    return this.props.resources;
  }

  getCreatedByUserId(): string {
    return this.props.createdByUserId;
  }

  getLeaderWorkerId(): string | null {
    const leader = this.props.members.find((m) => m.isLeader);
    return leader ? leader.workerId : null;
  }
}
