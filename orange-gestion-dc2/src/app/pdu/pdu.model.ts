export type AlimentationServeur = 'AC' | 'DC';
export type Phasage = 'MONOPHASE' | 'TRIPHASE';

export interface PDU {
  id?: number;
  typeCourant?: AlimentationServeur;
  phasage?: Phasage;
  dij_a?: string;
  amperage_a?: number;
  dij_b?: string;
  amperage_b?: number;
  puissance?: number;
  rackIdInput?: number;
  // Dénormalisés depuis le backend
  rackId?: number;
  nomRack?: string;
  numeroRack?: number;
}

export interface PDUConfig {
  id?: number;
  facteurSensibilite?: number;
  acVoltage?: number;
  dcVoltage?: number;
  seuilMajeur?: number;
  seuilCritique?: number;
}

export interface EvaluationChargeDTO {
  puissanceServeursExistants?: number;
  puissanceNouveauServeur?: number;
  puissanceTotale?: number;
  puissancePdu?: number;
  pourcentage?: number;
  statut?: 'NORMAL' | 'MAJEUR' | 'CRITIQUE';
}
