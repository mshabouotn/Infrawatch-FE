import { ServeurDTO } from "./serveur.model";


export interface Service {
  id?: number;
  nomService?: string;
  couleur?: string;

  // relation
  serveurs?: ServeurDTO[];
}
