import { PDU } from "../../pdu/pdu.model";
import { UPositionDTO } from "./UPosition.model";


export interface ServeurDTO {
  id: number;
  nomServeur: string;
  fournisseur: string;
  dimensionU: number;
  dateInstallation: string;
  datePowerOn?: string;
  datePowerOff?: string;
  alimentation: 'AC' | 'DC';
  typeAlimentation: 'SIMPLE' | 'DOUBLE';
  typeEquipement: 'RESERVE'| 'SERVEUR'| 'SWITCH'| 'PASSAGE_CABLE'| 'FIREWALL'| 'ROUTEUR'| 'STOCKAGE'| 'PDU_ALIMENTATION'| 'BRASSAGE'| 'FAN';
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


   // ── PDU  ────────────────────────────────
  pduIds?: number[];
  pdusDetails?: PDU[];
}
