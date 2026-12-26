import { RpcException } from '@nestjs/microservices';
import { CrewService } from './crew.service';
import type { InterfaceCrewRepository } from '../../domain/contracts/crew.interface.repository';
import { AssignCrewToOrderRequest } from '../../domain/schemas/dto/request/dispatch-crew.request';
import {
  CrewDispatchResultResponse,
  CrewScheduleConflictResponse,
} from '../../domain/schemas/dto/response/crew.response';

function createMockRepository(): jest.Mocked<InterfaceCrewRepository> {
  return {
    getCatalogs: jest.fn(),
    createCrew: jest.fn(),
    findAllCrews: jest.fn(),
    findCrewById: jest.fn(),
    updateCrew: jest.fn(),
    updateCrewStatus: jest.fn(),
    updateCrewLocation: jest.fn(),
    deleteCrew: jest.fn(),
    addCrewMember: jest.fn(),
    removeCrewMember: jest.fn(),
    syncCrewSpecialties: jest.fn(),
    syncCrewZones: jest.fn(),
    addCrewResource: jest.fn(),
    removeCrewResource: jest.fn(),
    createCrewUnavailability: jest.fn(),
    suggestCrewsForOrder: jest.fn(),
    checkScheduleConflicts: jest.fn(),
    assignCrewToOrder: jest.fn(),
    unassignCrewFromOrder: jest.fn(),
    updateCrewAssignmentStatus: jest.fn(),
    syncPendingOrdersMembers: jest.fn(),
    getCrewsKpis: jest.fn(),
    getActiveAssignments: jest.fn(),
    getUnifiedOrderAssignment: jest.fn(),
  };
}

describe('CrewService', () => {
  let service: CrewService;
  let repository: jest.Mocked<InterfaceCrewRepository>;

  beforeEach(() => {
    repository = createMockRepository();
    service = new CrewService(repository);
  });

  it('blocks dispatch with 409 CONFLICT when enforceScheduleConflictCheck is enabled and conflict exists', async () => {
    const assignSpy = jest.spyOn(repository, 'assignCrewToOrder');
    repository.checkScheduleConflicts.mockResolvedValue([
      new CrewScheduleConflictResponse({
        conflictType: 'OT_PROGRAMADA',
        referenceId: 'ot-999',
        referenceLabel: 'OT-2026-0000010 - Av. Principal',
        startAt: '2026-12-26T08:00:00Z',
        endAt: '2026-12-26T10:00:00Z',
      }),
    ]);

    const request = new AssignCrewToOrderRequest({
      workOrderId: 'ot-1',
      crewId: 'crew-1',
      assignedByUserId: 'user-1',
      scheduledStartAt: '2026-12-26T09:00:00Z',
      scheduledEndAt: '2026-12-26T11:00:00Z',
      enforceScheduleConflictCheck: true,
    });

    await expect(service.assignCrewToOrder(request)).rejects.toThrow(
      RpcException,
    );
    expect(assignSpy).not.toHaveBeenCalled();
  });

  it('dispatches crew cleanly when no schedule conflict exists', async () => {
    const assignSpy = jest.spyOn(repository, 'assignCrewToOrder');
    repository.checkScheduleConflicts.mockResolvedValue([]);
    const expected = new CrewDispatchResultResponse({
      assignmentId: 'asig-1',
      workOrderId: 'ot-1',
      crewId: 'crew-1',
      isPrimaryCrew: true,
      action: 'ASSIGNED',
      processedAt: '2026-12-26T09:00:00Z',
    });
    assignSpy.mockResolvedValue(expected);

    const result = await service.assignCrewToOrder(
      new AssignCrewToOrderRequest({
        workOrderId: 'ot-1',
        crewId: 'crew-1',
        assignedByUserId: 'user-1',
        scheduledStartAt: '2026-12-26T09:00:00Z',
        scheduledEndAt: '2026-12-26T11:00:00Z',
        enforceScheduleConflictCheck: true,
      }),
    );

    expect(result).toEqual(expected);
    expect(assignSpy).toHaveBeenCalledTimes(1);
  });

  it('throws NOT_FOUND when findCrewById returns null', async () => {
    repository.findCrewById.mockResolvedValue(null);
    await expect(service.findCrewById('missing-id')).rejects.toThrow(
      RpcException,
    );
  });
});
