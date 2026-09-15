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
  nombreAlimentations?: 1 | 2;
}

export interface RackEnergyFeed {
  pduId: number;
  libelle: string;
  typeCourant: AlimentationServeur;
  phasage?: Phasage;
  puissanceEstimeeW: number;
  capaciteW: number;
  pourcentage: number;
  consommationsManquantes: number;
  statut: 'NORMAL' | 'MAJEUR' | 'CRITIQUE' | 'NON_CONFIGURE' | 'INSUFFICIENT_DATA';
}

export interface RackEnergySummary {
  rackId: number;
  puissanceEstimeeW: number;
  nombreEquipements: number;
  nombreConsommationsEstimees: number;
  nombreConsommationsManquantes: number;
  qualiteDonnees: 'COMPLETE' | 'ESTIMATED' | 'INSUFFICIENT';
  nombreAlimentationsConfigurees: number;
  nombreAlimentationsAttendues: number;
  redondant: boolean;
  alimentations: RackEnergyFeed[];
}

export interface EvaluationChargeDTO {
  puissanceServeursExistants?: number;
  puissanceNouveauServeur?: number;
  puissanceTotale?: number;
  puissancePdu?: number;
  pourcentage?: number;
  statut?: 'NORMAL' | 'MAJEUR' | 'CRITIQUE' | 'NON_CONFIGURE';
}

export interface ScopeEnergy {
  usedW: number;
  availableW: number;
  qualiteDonnees: 'COMPLETE' | 'ESTIMATED' | 'INSUFFICIENT';
  nombreConsommationsManquantes: number;
  nombreConsommationsEstimees: number;
  nombreEquipements: number;
}
