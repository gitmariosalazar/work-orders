import {
  CREW_SHIFT_CODES,
  CREW_STATUS_CODES,
} from '../../domain/enums/crew.enums';
import {
  CreateCrewRequest,
  CrewInitialMemberDto,
  CrewResourceInputDto,
  CrewSpecialtyInputDto,
  CrewZoneInputDto,
} from '../../domain/schemas/dto/request/create-crew.request';
import { CrewModel } from '../../domain/schemas/models/crew.model';

/**
 * Application Mapper (SRP):
 * Normalizes and converts incoming CreateCrewRequest DTOs into pure CrewModel domain aggregates.
 */
export class CrewMapper {
  static fromCreateRequestToModel(request: CreateCrewRequest): CrewModel {
    const members: CrewInitialMemberDto[] = (request.members ?? []).map(
      (member) =>
        new CrewInitialMemberDto({
          workerId: member.workerId.trim(),
          roleId: member.roleId,
          isLeader: Boolean(member.isLeader),
          isTitular: member.isTitular ?? true,
        }),
    );

    const specialties: CrewSpecialtyInputDto[] = (
      request.specialties ?? []
    ).map(
      (spec) =>
        new CrewSpecialtyInputDto({
          workTypeId: spec.workTypeId,
          priorityLevel: spec.priorityLevel ?? 1,
        }),
    );

    const zones: CrewZoneInputDto[] = (request.zones ?? []).map(
      (zone) =>
        new CrewZoneInputDto({
          zoneId: zone.zoneId ?? null,
          hydrometricSectorId: zone.hydrometricSectorId ?? null,
          isPrimary: Boolean(zone.isPrimary),
        }),
    );

    const resources: CrewResourceInputDto[] = (request.resources ?? []).map(
      (res) =>
        new CrewResourceInputDto({
          resourceType: res.resourceType,
          assetCode: res.assetCode?.trim() || null,
          name: res.name.trim(),
          description: res.description?.trim() || null,
          quantity: res.quantity ?? 1,
          operationalStatus: res.operationalStatus ?? 'OPERATIVO',
        }),
    );

    return new CrewModel({
      code: request.code?.trim().toUpperCase() || null,
      name: request.name.trim(),
      description: request.description?.trim() || null,
      crewTypeCode: request.crewTypeCode,
      departmentId: request.departmentId,
      statusCode: request.statusCode ?? CREW_STATUS_CODES.DISPONIBLE,
      shiftCode: request.shiftCode ?? CREW_SHIFT_CODES.DIURNO,
      supervisorId: request.supervisorId?.trim() || null,
      maxWorkOrdersCapacity: request.maxWorkOrdersCapacity ?? 5,
      minMembers: request.minMembers ?? 1,
      maxMembers: request.maxMembers ?? 8,
      isTemporary: Boolean(request.isTemporary),
      validFrom: request.validFrom ? new Date(request.validFrom) : new Date(),
      validUntil: request.validUntil ? new Date(request.validUntil) : null,
      vehiclePlate: request.vehiclePlate?.trim().toUpperCase() || null,
      vehicleDescription: request.vehicleDescription?.trim() || null,
      radioFrequency: request.radioFrequency?.trim() || null,
      contactPhone: request.contactPhone?.trim() || null,
      colorHex: request.colorHex?.trim() || '#0ea5e9',
      latitude: request.latitude ?? null,
      longitude: request.longitude ?? null,
      metadata: request.metadata ?? {},
      members,
      specialties,
      zones,
      resources,
      createdByUserId: request.createdByUserId.trim(),
    });
  }
}
