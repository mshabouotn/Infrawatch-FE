import { UPositionDTO } from "./UPosition.model";


export interface ServeurDTO {
  id: number;
  nomServeur: string;
  fournisseur: string;
  dimensionU: number;
  dateInstallation: string; // Angular reçoit souvent ISO string
  datePowerOn?: string;
  datePowerOff?: string;
  alimentation: 'AC' | 'DC';
  typeAlimentation: 'SIMPLE' | 'DOUBLE';
  consommationKW?: number;
  snFournisseur?: string;
  snAudit?: string;
  serviceId?: number;
  uPositions: UPositionDTO[];
  rackId?: number;
   // localisation
  dataCenterId?:    number | null;
  nomDataCenter?:   string;
  salleId?:         number | null;
  nomSalle?:        string;
  rangeeId?:        number | null;
  nomRangee?:       string;
  nomRack?:         string;

}
