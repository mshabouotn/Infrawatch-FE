

export interface UPositionDTO {
  id: number;
  numeroU: number;
  etat: 'LIBRE' | 'OCCUPE' | 'RESERVE';
  serveurId: number;
  rackId: number;


  nomServeur?:    string | null;
  couleurService?:string | null;
  nomService?: string | null;

}
