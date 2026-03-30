

export interface UPositionDTO {
  id: number;
  numeroU: number;
  etat: 'LIBRE' | 'OCCUPE' | 'RESERVE';
  serveurId: number;
  rackId: number;

   // ✅ AJOUT : pour colorier les U dans le rack
  nomServeur?:    string | null;
  couleurService?:string | null;
  nomService?: string | null;

}
