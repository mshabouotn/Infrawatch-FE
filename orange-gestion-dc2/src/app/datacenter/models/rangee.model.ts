import { Rack } from "./rack.model";

export interface Rangee {
  id?: number;
  nom?: string;
  nombreRack?: number;
  salleId?: number;
  nomSalle?: string;
  typeSalle?: string;
  dataCenterId?: number;
  nomDataCenter?: string;
  racks?: Rack[];
}



