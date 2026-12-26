/**
 * CreateWorkOrderFromIncidentCommand — Domain Command DTO (SRP + DIP)
 * Encapsula los datos del incidente y los campos complementarios solicitados
 * por Atención Ciudadana para imprimirse y visualizarse en la Orden de Trabajo.
 */
export interface WorkOrderIncidentAdditionalFields {
  readonly telefonos?: string | null;
  readonly parroquia?: string | null;
  readonly barrio?: string | null;
  readonly tipoCalle?: string | null;
  readonly callePrincipal?: string | null;
  readonly calleSecundaria?: string | null;
  readonly referencia?: string | null;
  readonly observacion?: string | null;
  readonly descripcionTrabajo?: string | null;
  readonly nombreCliente?: string | null;
  readonly cedulaCliente?: string | null;
  readonly sectorCuenta?: string | null;
}

export class CreateWorkOrderFromIncidentCommand
  implements WorkOrderIncidentAdditionalFields
{
  readonly incidentCode: string;
  readonly userIdCreator: string;
  readonly userIdAssignee?: string | null;
  readonly telefonos?: string | null;
  readonly parroquia?: string | null;
  readonly barrio?: string | null;
  readonly tipoCalle?: string | null;
  readonly callePrincipal?: string | null;
  readonly calleSecundaria?: string | null;
  readonly referencia?: string | null;
  readonly observacion?: string | null;
  readonly descripcionTrabajo?: string | null;
  readonly nombreCliente?: string | null;
  readonly cedulaCliente?: string | null;
  readonly sectorCuenta?: string | null;

  constructor(params: {
    incidentCode: string;
    userIdCreator: string;
    userIdAssignee?: string | null;
    telefonos?: string | null;
    parroquia?: string | null;
    barrio?: string | null;
    tipoCalle?: string | null;
    callePrincipal?: string | null;
    calleSecundaria?: string | null;
    referencia?: string | null;
    observacion?: string | null;
    descripcionTrabajo?: string | null;
    nombreCliente?: string | null;
    cedulaCliente?: string | null;
    sectorCuenta?: string | null;
  }) {
    this.incidentCode = params.incidentCode;
    this.userIdCreator = params.userIdCreator;
    this.userIdAssignee = params.userIdAssignee ?? null;
    this.telefonos = params.telefonos ?? null;
    this.parroquia = params.parroquia ?? null;
    this.barrio = params.barrio ?? null;
    this.tipoCalle = params.tipoCalle ?? null;
    this.callePrincipal = params.callePrincipal ?? null;
    this.calleSecundaria = params.calleSecundaria ?? null;
    this.referencia = params.referencia ?? null;
    this.observacion = params.observacion ?? null;
    this.descripcionTrabajo = params.descripcionTrabajo ?? null;
    this.nombreCliente = params.nombreCliente ?? null;
    this.cedulaCliente = params.cedulaCliente ?? null;
    this.sectorCuenta = params.sectorCuenta ?? null;
  }
}
