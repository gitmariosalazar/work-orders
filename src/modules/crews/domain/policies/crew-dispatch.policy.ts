import {
  CREW_ASSIGNMENT_STATUS_CODES,
  CREW_RESOURCE_OPERATIONAL_STATUSES,
  CREW_RESOURCE_TYPES,
  CREW_SHIFT_CODES,
  CREW_STATUS_CODES,
  CREW_TYPE_CODES,
  CREW_UNAVAILABILITY_TYPES,
  REASSIGNMENT_REASON_CODES,
  type CrewAssignmentStatusCode,
  type CrewStatusCode,
} from '../enums/crew.enums';
import type { CreateCrewRequest } from '../schemas/dto/request/create-crew.request';
import type { UpdateCrewRequest } from '../schemas/dto/request/update-crew.request';
import type {
  AddCrewMemberRequest,
  AddCrewResourceRequest,
  CreateCrewUnavailabilityRequest,
} from '../schemas/dto/request/manage-crew-member.request';

export interface PolicyValidationResult {
  readonly valid: boolean;
  readonly errors: readonly string[];
}

const VALID_CREW_STATUSES: ReadonlySet<string> = new Set(
  Object.values(CREW_STATUS_CODES),
);
const VALID_CREW_TYPES: ReadonlySet<string> = new Set(
  Object.values(CREW_TYPE_CODES),
);
const VALID_CREW_SHIFTS: ReadonlySet<string> = new Set(
  Object.values(CREW_SHIFT_CODES),
);
const VALID_ASSIGNMENT_STATUSES: ReadonlySet<string> = new Set(
  Object.values(CREW_ASSIGNMENT_STATUS_CODES),
);
const VALID_REASSIGNMENT_REASONS: ReadonlySet<string> = new Set(
  Object.values(REASSIGNMENT_REASON_CODES),
);
const VALID_UNAVAILABILITY_TYPES: ReadonlySet<string> = new Set(
  Object.values(CREW_UNAVAILABILITY_TYPES),
);
const VALID_RESOURCE_TYPES: ReadonlySet<string> = new Set(
  Object.values(CREW_RESOURCE_TYPES),
);
const VALID_RESOURCE_STATUSES: ReadonlySet<string> = new Set(
  Object.values(CREW_RESOURCE_OPERATIONAL_STATUSES),
);

const HEX_COLOR_REGEX = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

const ALLOWED_ASSIGNMENT_STATUS_TRANSITIONS: Readonly<
  Record<CrewAssignmentStatusCode, readonly CrewAssignmentStatusCode[]>
> = Object.freeze({
  ASIGNADA: [
    'ACEPTADA',
    'EN_CAMINO',
    'EN_SITIO',
    'PAUSADA',
    'REASIGNADA',
    'CANCELADA',
  ],
  ACEPTADA: ['EN_CAMINO', 'EN_SITIO', 'PAUSADA', 'REASIGNADA', 'CANCELADA'],
  EN_CAMINO: ['EN_SITIO', 'PAUSADA', 'REASIGNADA', 'CANCELADA'],
  EN_SITIO: ['PAUSADA', 'COMPLETADA', 'REASIGNADA', 'CANCELADA'],
  PAUSADA: ['EN_CAMINO', 'EN_SITIO', 'COMPLETADA', 'REASIGNADA', 'CANCELADA'],
  COMPLETADA: [],
  REASIGNADA: [],
  CANCELADA: [],
});

/**
 * Pure Domain Policy (SRP + OCP):
 * Enforces all crew invariants without any NestJS, database, or transport dependency.
 */
export class CrewDispatchPolicy {
  static validateCreateCrew(
    request: CreateCrewRequest,
  ): PolicyValidationResult {
    const errors: string[] = [];

    if (!request) {
      return { valid: false, errors: ['El payload de creación es requerido.'] };
    }

    if (!request.name || request.name.trim().length < 2) {
      errors.push(
        'El nombre de la cuadrilla debe tener al menos 2 caracteres.',
      );
    }

    if (!Number.isInteger(request.departmentId) || request.departmentId <= 0) {
      errors.push(
        'El departamento (departmentId) debe ser un entero positivo.',
      );
    }

    if (!request.createdByUserId || request.createdByUserId.trim() === '') {
      errors.push('createdByUserId es requerido.');
    }

    if (!VALID_CREW_TYPES.has(request.crewTypeCode)) {
      errors.push(
        `Tipo de cuadrilla inválido: ${String(request.crewTypeCode)}.`,
      );
    }

    if (request.statusCode && !VALID_CREW_STATUSES.has(request.statusCode)) {
      errors.push(
        `Estado de cuadrilla inválido: ${String(request.statusCode)}.`,
      );
    }

    if (request.shiftCode && !VALID_CREW_SHIFTS.has(request.shiftCode)) {
      errors.push(`Turno de cuadrilla inválido: ${String(request.shiftCode)}.`);
    }

    const capacity = request.maxWorkOrdersCapacity ?? 5;
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 50) {
      errors.push('maxWorkOrdersCapacity debe ser un entero entre 1 y 50.');
    }

    const minMembers = request.minMembers ?? 1;
    const maxMembers = request.maxMembers ?? 8;
    if (!Number.isInteger(minMembers) || minMembers < 1) {
      errors.push('minMembers debe ser un entero mayor o igual a 1.');
    }
    if (!Number.isInteger(maxMembers) || maxMembers < minMembers) {
      errors.push('maxMembers debe ser mayor o igual a minMembers.');
    }

    if (request.colorHex && !HEX_COLOR_REGEX.test(request.colorHex.trim())) {
      errors.push(
        'colorHex debe tener formato hexadecimal válido (ej. #0ea5e9).',
      );
    }

    if (request.validFrom && request.validUntil) {
      const rangeValidation = this.validateDateRange(
        request.validFrom,
        request.validUntil,
        'vigencia de la cuadrilla',
      );
      errors.push(...rangeValidation.errors);
    }

    if (request.latitude != null || request.longitude != null) {
      if (request.latitude == null || request.longitude == null) {
        errors.push(
          'Debe enviar tanto latitude como longitude para ubicación GPS.',
        );
      } else {
        const coordValidation = this.validateCoordinates(
          request.latitude,
          request.longitude,
        );
        errors.push(...coordValidation.errors);
      }
    }

    if (request.members && request.members.length > 0) {
      if (request.members.length > maxMembers) {
        errors.push(
          `La cantidad de integrantes (${request.members.length}) excede maxMembers (${maxMembers}).`,
        );
      }

      const leaderCount = request.members.filter((m) => m.isLeader).length;
      if (leaderCount > 1) {
        errors.push('Una cuadrilla solo puede tener un líder activo.');
      }

      const seenWorkers = new Set<string>();
      for (const member of request.members) {
        if (!member.workerId || member.workerId.trim() === '') {
          errors.push('Cada integrante debe especificar workerId.');
          continue;
        }
        if (seenWorkers.has(member.workerId)) {
          errors.push(
            `Trabajador duplicado en la lista inicial: ${member.workerId}.`,
          );
        }
        seenWorkers.add(member.workerId);

        if (!Number.isInteger(member.roleId) || member.roleId <= 0) {
          errors.push(`roleId inválido para el trabajador ${member.workerId}.`);
        }
      }
    }

    if (request.specialties) {
      for (const spec of request.specialties) {
        if (!Number.isInteger(spec.workTypeId) || spec.workTypeId <= 0) {
          errors.push(
            'Cada especialidad debe tener un workTypeId entero positivo.',
          );
        }
        const priority = spec.priorityLevel ?? 1;
        if (!Number.isInteger(priority) || priority < 1 || priority > 5) {
          errors.push('priorityLevel de especialidad debe estar entre 1 y 5.');
        }
      }
    }

    if (request.zones) {
      for (const zone of request.zones) {
        if (zone.zoneId == null && zone.hydrometricSectorId == null) {
          errors.push(
            'Cada cobertura geográfica debe especificar zoneId o hydrometricSectorId.',
          );
        }
      }
    }

    if (request.resources) {
      for (const resource of request.resources) {
        if (!VALID_RESOURCE_TYPES.has(resource.resourceType)) {
          errors.push(
            `Tipo de recurso inválido: ${String(resource.resourceType)}.`,
          );
        }
        if (!resource.name || resource.name.trim() === '') {
          errors.push('Cada recurso debe especificar un nombre.');
        }
        const qty = resource.quantity ?? 1;
        if (typeof qty !== 'number' || Number.isNaN(qty) || qty <= 0) {
          errors.push('La cantidad del recurso debe ser mayor a cero.');
        }
        if (
          resource.operationalStatus &&
          !VALID_RESOURCE_STATUSES.has(resource.operationalStatus)
        ) {
          errors.push(
            `Estado operativo de recurso inválido: ${String(resource.operationalStatus)}.`,
          );
        }
      }
    }

    return { valid: errors.length === 0, errors };
  }

  static validateUpdateCrew(
    request: UpdateCrewRequest,
  ): PolicyValidationResult {
    const errors: string[] = [];

    if (!request?.crewId?.trim()) {
      errors.push('crewId es requerido.');
    }
    if (!request?.updatedByUserId?.trim()) {
      errors.push('updatedByUserId es requerido.');
    }
    if (request.name !== undefined && request.name.trim().length < 2) {
      errors.push(
        'El nombre de la cuadrilla debe tener al menos 2 caracteres.',
      );
    }
    if (
      request.departmentId !== undefined &&
      (!Number.isInteger(request.departmentId) || request.departmentId <= 0)
    ) {
      errors.push('departmentId debe ser un entero positivo.');
    }
    if (
      request.crewTypeCode !== undefined &&
      !VALID_CREW_TYPES.has(request.crewTypeCode)
    ) {
      errors.push(
        `Tipo de cuadrilla inválido: ${String(request.crewTypeCode)}.`,
      );
    }
    if (
      request.shiftCode !== undefined &&
      !VALID_CREW_SHIFTS.has(request.shiftCode)
    ) {
      errors.push(`Turno de cuadrilla inválido: ${String(request.shiftCode)}.`);
    }
    if (
      request.maxWorkOrdersCapacity !== undefined &&
      (!Number.isInteger(request.maxWorkOrdersCapacity) ||
        request.maxWorkOrdersCapacity < 1 ||
        request.maxWorkOrdersCapacity > 50)
    ) {
      errors.push('maxWorkOrdersCapacity debe ser un entero entre 1 y 50.');
    }
    if (
      request.minMembers !== undefined &&
      (!Number.isInteger(request.minMembers) || request.minMembers < 1)
    ) {
      errors.push('minMembers debe ser un entero mayor o igual a 1.');
    }
    if (
      request.minMembers !== undefined &&
      request.maxMembers !== undefined &&
      request.maxMembers < request.minMembers
    ) {
      errors.push('maxMembers debe ser mayor o igual a minMembers.');
    }
    if (
      request.colorHex !== undefined &&
      request.colorHex !== null &&
      !HEX_COLOR_REGEX.test(request.colorHex.trim())
    ) {
      errors.push('colorHex debe tener formato hexadecimal válido.');
    }
    if (request.validFrom && request.validUntil) {
      errors.push(
        ...this.validateDateRange(
          request.validFrom,
          request.validUntil,
          'vigencia de la cuadrilla',
        ).errors,
      );
    }

    return { valid: errors.length === 0, errors };
  }

  static validateAddMember(
    request: AddCrewMemberRequest,
  ): PolicyValidationResult {
    const errors: string[] = [];

    if (!request?.crewId?.trim()) errors.push('crewId es requerido.');
    if (!request?.workerId?.trim()) errors.push('workerId es requerido.');
    if (!request?.assignedByUserId?.trim()) {
      errors.push('assignedByUserId es requerido.');
    }
    if (!Number.isInteger(request?.roleId) || request.roleId <= 0) {
      errors.push('roleId debe ser un entero positivo.');
    }

    return { valid: errors.length === 0, errors };
  }

  static validateAddResource(
    request: AddCrewResourceRequest,
  ): PolicyValidationResult {
    const errors: string[] = [];

    if (!request?.crewId?.trim()) errors.push('crewId es requerido.');
    if (!request?.createdByUserId?.trim()) {
      errors.push('createdByUserId es requerido.');
    }
    if (!VALID_RESOURCE_TYPES.has(request?.resourceType)) {
      errors.push(
        `Tipo de recurso inválido: ${String(request?.resourceType)}.`,
      );
    }
    if (!request?.name?.trim()) {
      errors.push('El nombre del recurso es requerido.');
    }
    const qty = request?.quantity ?? 1;
    if (typeof qty !== 'number' || Number.isNaN(qty) || qty <= 0) {
      errors.push('La cantidad del recurso debe ser mayor a cero.');
    }
    if (
      request?.operationalStatus &&
      !VALID_RESOURCE_STATUSES.has(request.operationalStatus)
    ) {
      errors.push(
        `Estado operativo inválido: ${String(request.operationalStatus)}.`,
      );
    }

    return { valid: errors.length === 0, errors };
  }

  static validateUnavailability(
    request: CreateCrewUnavailabilityRequest,
  ): PolicyValidationResult {
    const errors: string[] = [];

    if (!request?.crewId?.trim()) errors.push('crewId es requerido.');
    if (!request?.createdByUserId?.trim()) {
      errors.push('createdByUserId es requerido.');
    }
    if (!VALID_UNAVAILABILITY_TYPES.has(request?.unavailabilityType)) {
      errors.push(
        `Tipo de novedad inválido: ${String(request?.unavailabilityType)}.`,
      );
    }
    if (!request?.reason?.trim()) {
      errors.push('El motivo de la novedad es requerido.');
    }

    errors.push(
      ...this.validateDateRange(
        request?.startAt,
        request?.endAt,
        'rango de novedad',
      ).errors,
    );

    return { valid: errors.length === 0, errors };
  }

  static validateCrewStatusCode(
    statusCode: unknown,
  ): statusCode is CrewStatusCode {
    return (
      typeof statusCode === 'string' && VALID_CREW_STATUSES.has(statusCode)
    );
  }

  static validateAssignmentStatusCode(
    statusCode: unknown,
  ): statusCode is CrewAssignmentStatusCode {
    return (
      typeof statusCode === 'string' &&
      VALID_ASSIGNMENT_STATUSES.has(statusCode)
    );
  }

  static validateReassignmentReasonCode(reasonCode: unknown): boolean {
    if (reasonCode === null || reasonCode === undefined || reasonCode === '') {
      return true;
    }
    return (
      typeof reasonCode === 'string' &&
      VALID_REASSIGNMENT_REASONS.has(reasonCode)
    );
  }

  static canTransitionAssignmentStatus(
    currentStatus: CrewAssignmentStatusCode,
    nextStatus: CrewAssignmentStatusCode,
  ): boolean {
    if (currentStatus === nextStatus) return true;
    const allowed = ALLOWED_ASSIGNMENT_STATUS_TRANSITIONS[currentStatus] ?? [];
    return allowed.includes(nextStatus);
  }

  static validateCoordinates(
    latitude: number,
    longitude: number,
  ): PolicyValidationResult {
    const errors: string[] = [];
    if (
      typeof latitude !== 'number' ||
      Number.isNaN(latitude) ||
      latitude < -90 ||
      latitude > 90
    ) {
      errors.push('latitude debe ser un número válido entre -90 y 90.');
    }
    if (
      typeof longitude !== 'number' ||
      Number.isNaN(longitude) ||
      longitude < -180 ||
      longitude > 180
    ) {
      errors.push('longitude debe ser un número válido entre -180 y 180.');
    }
    return { valid: errors.length === 0, errors };
  }

  static validateDateRange(
    startAt: string | null | undefined,
    endAt: string | null | undefined,
    label: string,
  ): PolicyValidationResult {
    const errors: string[] = [];
    if (!startAt || !endAt) {
      errors.push(`Las fechas de inicio y fin son requeridas para ${label}.`);
      return { valid: false, errors };
    }
    const start = new Date(startAt);
    const end = new Date(endAt);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      errors.push(`Formato de fecha inválido en ${label}.`);
      return { valid: false, errors };
    }
    if (end.getTime() <= start.getTime()) {
      errors.push(
        `La fecha fin debe ser posterior a la fecha inicio en ${label}.`,
      );
    }
    return { valid: errors.length === 0, errors };
  }
}
