import { Rangee } from "./rangee.model";

export interface UserMini {
  id: number;
  username: string;
}

export interface Salle {
  id?: number;
  nomSalle: string;
  dataCenterId?: number;
  nomDataCenter?: string;
  typeSalle?: string;
  nombreRangee?: number;
  dimensionLongueur?: number;
  dimensionLargeur?: number;
  dimensionHauteur?: number;
  dimensionFauxPlafondHauteur?: number;
  dimensionFauxPlancherHauteur?: number;
  etatSalle?: string;
  photoSalle?: string;
  responsables?: UserMini[];
  responsablesIds?: number[];
  rangees?: Rangee[];

  removePhoto?: boolean;
}

export const TYPE_SALLE_OPTIONS = [
  { value: 'SALLE_SERVEUR', label: 'Salle Serveur' },
  { value: 'SALLE_BATTERIE', label: 'Salle Batterie' },
  { value: 'SALLE_ONDULEUR_AC_DC', label: 'Salle Onduleur AC/DC' },
  { value: 'SALLE_INTERCO', label: 'Salle Interco' },
  { value: 'SALLE_EXTINCTION', label: 'Salle Extinction' },
  { value: 'SALLE_CLIMATISATION', label: 'Salle Climatisation' },
  { value: 'SALLE_ENERGIE', label: 'Salle Énergie' }
];
