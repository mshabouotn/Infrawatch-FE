import { Pipe, PipeTransform } from '@angular/core';
import { DataCenter } from '../../models/datacenter.model';
import { Salle }      from '../../models/salle.model';

@Pipe({ name: 'getDcNom', standalone: true, pure: true })
export class GetDcNomPipe implements PipeTransform {
  transform(datacenters: DataCenter[], id?: number): string {
    if (!id) return '';
    return datacenters.find(dc => dc.id === id)?.nomDC ?? '';
  }
}

@Pipe({ name: 'getSalleNom', standalone: true, pure: true })
export class GetSalleNomPipe implements PipeTransform {
  transform(salles: Salle[], id?: number): string {
    if (!id) return '';
    return salles.find(s => s.id === id)?.nomSalle ?? '';
  }
}
