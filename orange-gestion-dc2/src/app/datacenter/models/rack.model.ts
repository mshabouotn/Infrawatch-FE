import { UPositionDTO } from "./UPosition.model";

export type AlimentationRack = 'AC' | 'DC' | 'AC_DC';
export type EtatRack = 'LIBRE' | 'OCCUPE' | 'RESERVE';

export interface Rack {
  id?: number;
  numeroRack?: number;
  nomRack?: string;
  longueur?: number;
  largeur?: number;
  profondeur?: number;
  nombreU?: number;
  alimentation?: AlimentationRack;
  pdu1AC?: string;
  pdu2AC?: string;
  pdu1DC?: string;
  pdu2DC?: string;
  dateInstallation?: string;
  fournisseur?: string;
  rangeeId?: number;
  etat?: EtatRack; // Nouveau champ
  // Relations enrichies (depuis le backend)
  nomRangee?: string;
  nomSalle?: string;
  nomDataCenter?: string;
  salleId?: number;
  dataCenterId?: number;
  uPositions?: UPositionDTO[];
  rangeeIdInput?: number;
  nombreRack?: number;

   serviceId?: number;
  serviceIdInput?: number;
  nomService?: string;
 couleurService?:string | null;
}

export const ALIMENTATION_RACK_OPTIONS: { value: AlimentationRack; label: string }[] = [
  { value: 'AC', label: 'AC' },
  { value: 'DC', label: 'DC' },
  { value: 'AC_DC', label: 'AC + DC' }
];

export const ETAT_RACK_OPTIONS: { value: EtatRack; label: string }[] = [
  { value: 'LIBRE', label: 'Libre' },
  { value: 'OCCUPE', label: 'Occupé' },
  { value: 'RESERVE', label: 'Réservé' }
];
