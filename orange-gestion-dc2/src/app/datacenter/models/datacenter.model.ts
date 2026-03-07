export interface DataCenter {
  id?: number;                        // facultatif, généré par le backend
  nomDC: string;                       // obligatoire
  codeSite?: string;                   // optionnel
  adressePostale?: string;             // optionnel
  localisationGPS?: string;            // optionnel
  capaciteTransformateur?: string;     // optionnel
  capaciteGroupeElectrogene?: string; // optionnel
  capaciteCiternes?: string;           // optionnel
  nombreSalleServeur?: number;         // optionnel
  dimensionTerrain?: string;           // optionnel
  dimensionBati?: string;              // optionnel
  documents?: string[];                // plusieurs fichiers (planDC inclus)
  planDC?: string;                     // premier document de la liste (alias pratique)
  dateMiseEnService?: string;          // optionnel, format ISO
  totalSalles?: number;                // calculé côté backend
}

