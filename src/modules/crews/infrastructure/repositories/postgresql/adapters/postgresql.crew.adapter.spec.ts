import { PostgresqlCrewAdapter } from './postgresql.crew.adapter';
import type {
  CrewSuggestionSqlRow,
  UnifiedOrderAssignmentSqlRow,
} from '../../../interfaces/sql/crew.sql.response';

describe('PostgresqlCrewAdapter', () => {
  it('safely coerces PostgreSQL NUMERIC strings into real numbers', () => {
    const row: CrewSuggestionSqlRow = {
      id_cuadrilla: 'cua-1',
      codigo_cuadrilla: 'CUA-0001',
      nombre: 'Cuadrilla Emergencias',
      codigo_estado: 'DISPONIBLE',
      lider_nombre: 'Juan Pérez',
      total_integrantes: '4',
      ot_activas: '1',
      capacidad_maxima_ot: '5',
      distancia_metros: '420.75',
      coincide_depto: true,
      coincide_especialidad: true,
      puntaje_despacho: '94.79',
    };

    const result = PostgresqlCrewAdapter.toSuggestionResponse(row);
    expect(result.totalMembers).toBe(4);
    expect(result.activeWorkOrders).toBe(1);
    expect(result.distanceMeters).toBeCloseTo(420.75);
    expect(result.dispatchScore).toBeCloseTo(94.79);
  });

  it('maps unified individual/crew/mixed assignment metrics accurately', () => {
    const row: UnifiedOrderAssignmentSqlRow = {
      id_orden_trabajo: 'ot-1',
      codigo_orden: 'OT-2026-0000101',
      estado: 'EN_PROCESO',
      id_cuadrilla_asignada: 'cua-1',
      codigo_cuadrilla: 'CUA-0001',
      cuadrilla_nombre: 'Cuadrilla Redes 1',
      id_responsable: 'usr-1',
      responsable_nombre: 'Carlos Ruiz',
      total_personal: '4',
      personal_de_cuadrilla: '3',
      personal_refuerzo: '1',
      personal_individual: '0',
      modo_asignacion: 'MIXTA',
      total_cuadrillas_apoyo: '0',
      fecha_asignacion: '2026-12-26T08:00:00Z',
      fecha_aceptacion: '2026-12-26T08:10:00Z',
      fecha_en_camino: '2026-12-26T08:15:00Z',
      fecha_llegada_sitio: '2026-12-26T08:35:00Z',
      fecha_fin_asignacion: '2026-12-26T10:35:00Z',
      minutos_aceptacion: '10.0',
      minutos_traslado: '20.0',
      horas_en_sitio: '2.00',
      horas_hombre_estimadas: '8.00',
    };

    const result = PostgresqlCrewAdapter.toUnifiedOrderAssignmentResponse(row);
    expect(result.assignmentMode).toBe('MIXTA');
    expect(result.crewPersonnelCount).toBe(3);
    expect(result.reinforcementPersonnelCount).toBe(1);
    expect(result.estimatedManHours).toBe(8);
  });
});
