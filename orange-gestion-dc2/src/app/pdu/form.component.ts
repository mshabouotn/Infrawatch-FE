import { Component, OnInit, signal, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router, ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { PduService } from './pdu.service';
import { DatacenterService } from '../datacenter/services/datacenter.service';
import { SalleService } from '../datacenter/services/salle.service';
import { RangeeService } from '../datacenter/services/rangee.service';
import { RackService } from '../datacenter/services/rack.service';
import { DataCenter } from '../datacenter/models/datacenter.model';
import { Salle } from '../datacenter/models/salle.model';
import { Rangee } from '../datacenter/models/rangee.model';
import { Rack, AlimentationRack } from '../datacenter/models/rack.model';
import { PDU } from './pdu.model';


@Component({
  selector: 'app-pdu-form',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './form.component.html',
  styleUrls: ['./form.component.scss'],
})
export class PduFormComponent implements OnInit {

  private readonly pduSvc    = inject(PduService);
  private readonly dcSvc     = inject(DatacenterService);
  private readonly salleSvc  = inject(SalleService);
  private readonly rangeeSvc = inject(RangeeService);
  private readonly rackSvc   = inject(RackService);
  private readonly router    = inject(Router);
  private readonly route     = inject(ActivatedRoute);

  isEditMode = signal(false);
  pduId      = signal<number | null>(null);
  loading    = signal(true);
  saving     = signal(false);

  datacenters = signal<DataCenter[]>([]);
  salles      = signal<Salle[]>([]);
  rangees     = signal<Rangee[]>([]);
  racks       = signal<Rack[]>([]);

  selectedDcId     = signal<string>('');
  selectedSalleId  = signal<string>('');
  selectedRangeeId = signal<string>('');

  model = signal<PDU>({
    typeCourant: undefined,
    phasage: undefined,
    dij_a: '',
    amperage_a: undefined,
    dij_b: '',
    amperage_b: undefined,
    rackIdInput: undefined,
  });

  filteredSalles = computed(() => {
    const dcId = this.selectedDcId();
    const base = this.salles().filter(s => s.typeSalle === 'SALLE_SERVEUR');
    return dcId ? base.filter(s => String(s.dataCenterId) === dcId) : [];
  });

  filteredRangees = computed(() => {
    const salleId = this.selectedSalleId();
    return salleId ? this.rangees().filter(r => String(r.salleId) === salleId) : [];
  });

  filteredRacks = computed(() => {
    const rangeeId = this.selectedRangeeId();
    return rangeeId ? this.racks().filter(r => String(r.rangeeId) === rangeeId) : [];
  });

  // Rack actuellement sélectionné dans le formulaire
  selectedRack = computed<Rack | undefined>(() => {
    const rackId = this.model().rackIdInput;
    return rackId ? this.racks().find(r => r.id === rackId) : undefined;
  });

  // Options de "Type de courant" filtrées selon l'alimentation du rack sélectionné
  typeCourantOptions = computed<{ value: 'AC' | 'DC'; label: string }[]>(() => {
    const alim = this.selectedRack()?.alimentation;
    if (alim === 'AC') return [{ value: 'AC', label: 'AC' }];
    if (alim === 'DC') return [{ value: 'DC', label: 'DC' }];
    if (alim === 'AC_DC') return [{ value: 'AC', label: 'AC' }, { value: 'DC', label: 'DC' }];
    return [];
  });

  showNotification = signal(false);
  notificationMessage = signal('');
  notificationType = signal<'success' | 'error'>('success');

  ngOnInit(): void {
    forkJoin({
      datacenters: this.dcSvc.findAll(),
      salles: this.salleSvc.findAll(),
      rangees: this.rangeeSvc.findAll(),
      racks: this.rackSvc.findAll(),
    }).subscribe({
      next: ({ datacenters, salles, rangees, racks }) => {
        this.datacenters.set(datacenters);
        this.salles.set(salles);
        this.rangees.set(rangees);
        this.racks.set(racks);
        this.loadPduIfEdit();
      },
      error: () => {
        this.notify('Erreur lors du chargement des données', 'error');
        this.loading.set(false);
      }
    });
  }

  private loadPduIfEdit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (!idParam) {
      this.loading.set(false);
      return;
    }

    this.isEditMode.set(true);
    const id = Number(idParam);
    this.pduId.set(id);

    this.pduSvc.findById(id).subscribe({
      next: (pdu) => {
        this.model.set({ ...pdu, rackIdInput: pdu.rackId });
        this.prefillCascadeFromRack(pdu.rackId);
        this.loading.set(false);
      },
      error: () => {
        this.notify('Erreur lors du chargement du PDU', 'error');
        this.loading.set(false);
      }
    });
  }

  private prefillCascadeFromRack(rackId?: number): void {
    if (!rackId) return;
    const rack = this.racks().find(r => r.id === rackId);
    if (!rack) return;

    const salle = this.salles().find(s => s.id === rack.salleId);
    if (salle) {
      this.selectedDcId.set(String(salle.dataCenterId));
      this.selectedSalleId.set(String(salle.id));
    }
    if (rack.rangeeId) {
      this.selectedRangeeId.set(String(rack.rangeeId));
    }
  }

  onDcChange(val: string): void {
    this.selectedDcId.set(val);
    this.selectedSalleId.set('');
    this.selectedRangeeId.set('');
    this.updateField('rackIdInput', undefined);
    this.updateField('typeCourant', undefined);
  }

  onSalleChange(val: string): void {
    this.selectedSalleId.set(val);
    this.selectedRangeeId.set('');
    this.updateField('rackIdInput', undefined);
    this.updateField('typeCourant', undefined);
  }

  onRangeeChange(val: string): void {
    this.selectedRangeeId.set(val);
    this.updateField('rackIdInput', undefined);
    this.updateField('typeCourant', undefined);
  }

  onRackChange(val: string): void {
    this.updateNumberField('rackIdInput', val);

    const rackId = val === '' ? undefined : Number(val);
    const rack = rackId ? this.racks().find(r => r.id === rackId) : undefined;
    const alim = rack?.alimentation;

    if (alim === 'AC') {
      this.updateField('typeCourant', 'AC');
    } else if (alim === 'DC') {
      this.updateField('typeCourant', 'DC');
    } else if (alim === 'AC_DC') {
      // on garde la valeur actuelle si elle est valide (AC ou DC), sinon on vide
      const current = this.model().typeCourant;
      if (current !== 'AC' && current !== 'DC') {
        this.updateField('typeCourant', undefined);
      }
    } else {
      this.updateField('typeCourant', undefined);
    }
  }

  alimentationLabel(alim?: AlimentationRack): string {
    switch (alim) {
      case 'AC': return 'AC';
      case 'DC': return 'DC';
      case 'AC_DC': return 'AC + DC';
      default: return '';
    }
  }

  updateField<K extends keyof PDU>(field: K, value: any): void {
    this.model.update(m => ({ ...m, [field]: value === '' ? undefined : value }));
  }

  updateNumberField<K extends keyof PDU>(field: K, value: any): void {
    this.model.update(m => ({ ...m, [field]: value === '' ? undefined : Number(value) } as PDU));
  }

  isFormValid(): boolean {
    const m = this.model();
    return !!m.rackIdInput
      && !!m.typeCourant
      && !!m.phasage
      && !!m.dij_a
      && m.amperage_a != null
      && !!m.dij_b
      && m.amperage_b != null;
  }

  save(): void {
    if (!this.isFormValid()) {
      this.notify('Veuillez remplir tous les champs obligatoires', 'error');
      return;
    }

    this.saving.set(true);
    const m = this.model();

    if (this.isEditMode() && this.pduId() != null) {
      this.pduSvc.update(this.pduId()!, m).subscribe({
        next: () => {
          this.notify('PDU mis à jour avec succès', 'success');
          this.saving.set(false);
          this.router.navigate(['/pdus']);
        },
        error: () => {
          this.notify('Erreur lors de la mise à jour', 'error');
          this.saving.set(false);
        }
      });
   } else {
      this.pduSvc.create(m).subscribe({
        next: () => {
          this.notify('PDU créé avec succès', 'success');
          this.saving.set(false);
          this.resetFormKeepingLocation();
        },
        error: () => {
          this.notify('Erreur lors de la création', 'error');
          this.saving.set(false);
        }
      });
    }
  }

  private resetFormKeepingLocation(): void {
    const currentRackId = this.model().rackIdInput;
    this.model.set({
      typeCourant: undefined,
      phasage: undefined,
      dij_a: '',
      amperage_a: undefined,
      dij_b: '',
      amperage_b: undefined,
      rackIdInput: currentRackId,
    });
  }

  cancel(): void {
    this.router.navigate(['/pdus']);
  }

  hideNotification(): void { this.showNotification.set(false); }

  private notify(msg: string, type: 'success' | 'error'): void {
    this.notificationMessage.set(msg);
    this.notificationType.set(type);
    this.showNotification.set(true);
    setTimeout(() => this.showNotification.set(false), 4000);
  }
}
