export type MessageRole = 'user' | 'assistant' | 'system';
export type ChatMode = 'GENERAL' | 'PLACEMENT' | 'PREDICTION' | 'DIAGNOSTIC';

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  timestamp: Date;
  isStreaming?: boolean;
  placementResult?: PlacementResponse;
}

export interface PlacementRequest {
  nomServeur: string;
  dimensionU: number;
  alimentation: 'AC' | 'DC';
  typeAlimentation: 'SIMPLE' | 'DOUBLE';
  consommationKW: number;
  nomService?: string;
  nomDCPreference?: string | null;
  nomSallePreference?: string | null;
  nomRangeePreference?: string | null;
  nomRackPreference?: string | null;

  // ── Dimensions physiques du rack souhaité (en mètres) ──
  largeurRackM?: number | null;
  profondeurRackM?: number | null;
  hauteurRackM?: number | null;
}

export interface PlacementResponse {
  niveau: string;
  nomDC: string;
  nomSalle: string;
  nomRangee: string;
  nomRack: string;
  numeroRack: number;
  rackId: number;
  positionsU: number[];
  alimentation: string;
  consommationRackActuelleKW: number;
  raisonPrincipale: string;
  alternatives: PlacementAlternative[];
}

export interface PlacementAlternative {
  nomRack: string;
  nomRangee: string;
  nomSalle: string;
  positionsU: number[];
  raison: string;
}

export interface ChatRequest {
  question: string;
  mode: ChatMode;
}
