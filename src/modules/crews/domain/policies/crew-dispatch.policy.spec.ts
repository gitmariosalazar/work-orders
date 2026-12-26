import { CrewDispatchPolicy } from './crew-dispatch.policy';
import {
  CreateCrewRequest,
  CrewInitialMemberDto,
  CrewSpecialtyInputDto,
  CrewZoneInputDto,
} from '../schemas/dto/request/create-crew.request';
import { CREW_TYPE_CODES } from '../enums/crew.enums';

describe('CrewDispatchPolicy', () => {
  it('validates a well-formed CreateCrewRequest', () => {
    const request = new CreateCrewRequest({
      name: 'Cuadrilla Emergencias Norte',
      crewTypeCode: CREW_TYPE_CODES.EMERGENCIA,
      departmentId: 1,
      maxWorkOrdersCapacity: 6,
      minMembers: 2,
      maxMembers: 5,
      colorHex: '#ef4444',
      latitude: 0.3517,
      longitude: -78.1223,
      members: [
        new CrewInitialMemberDto({
          workerId: '11111111-1111-1111-1111-111111111111',
          roleId: 1,
          isLeader: true,
        }),
        new CrewInitialMemberDto({
          workerId: '22222222-2222-2222-2222-222222222222',
          roleId: 2,
          isLeader: false,
        }),
      ],
      specialties: [
        new CrewSpecialtyInputDto({ workTypeId: 4, priorityLevel: 1 }),
      ],
      zones: [new CrewZoneInputDto({ zoneId: 2, isPrimary: true })],
      createdByUserId: '99999999-9999-9999-9999-999999999999',
    });

    const result = CrewDispatchPolicy.validateCreateCrew(request);
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('rejects multiple leaders and duplicate workers in initial roster', () => {
    const request = new CreateCrewRequest({
      name: 'Cuadrilla Inválida',
      crewTypeCode: CREW_TYPE_CODES.INSTALACION,
      departmentId: 1,
      members: [
        new CrewInitialMemberDto({
          workerId: '11111111-1111-1111-1111-111111111111',
          roleId: 1,
          isLeader: true,
        }),
        new CrewInitialMemberDto({
          workerId: '11111111-1111-1111-1111-111111111111',
          roleId: 2,
          isLeader: true,
        }),
      ],
      createdByUserId: '99999999-9999-9999-9999-999999999999',
    });

    const result = CrewDispatchPolicy.validateCreateCrew(request);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes('un líder activo'))).toBe(true);
    expect(result.errors.some((e) => e.includes('duplicado'))).toBe(true);
  });

  it('enforces valid assignment status state transitions', () => {
    expect(
      CrewDispatchPolicy.canTransitionAssignmentStatus('ASIGNADA', 'ACEPTADA'),
    ).toBe(true);
    expect(
      CrewDispatchPolicy.canTransitionAssignmentStatus('ACEPTADA', 'EN_CAMINO'),
    ).toBe(true);
    expect(
      CrewDispatchPolicy.canTransitionAssignmentStatus(
        'EN_SITIO',
        'COMPLETADA',
      ),
    ).toBe(true);
    expect(
      CrewDispatchPolicy.canTransitionAssignmentStatus(
        'COMPLETADA',
        'EN_SITIO',
      ),
    ).toBe(false);
    expect(
      CrewDispatchPolicy.canTransitionAssignmentStatus('CANCELADA', 'ACEPTADA'),
    ).toBe(false);
  });

  it('validates coordinates and date ranges strictly', () => {
    expect(CrewDispatchPolicy.validateCoordinates(95, -78).valid).toBe(false);
    expect(
      CrewDispatchPolicy.validateDateRange(
        '2026-12-26T10:00:00Z',
        '2026-12-26T09:00:00Z',
        'agenda',
      ).valid,
    ).toBe(false);
  });
});
