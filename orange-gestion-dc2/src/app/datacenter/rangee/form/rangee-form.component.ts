import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { Location } from '@angular/common';
import { forkJoin, catchError, of } from 'rxjs';

import { RangeeService }     from '../../services/rangee.service';
import { DatacenterService } from '../../services/datacenter.service';
import { SalleService }      from '../../services/salle.service';

import { Rangee }     from '../../models/rangee.model';
import { DataCenter } from '../../models/datacenter.model';
import { Salle }      from '../../models/salle.model';
import { PermissionService } from '../../PermissionService';
import { AuthService } from '../../../auth/services/auth.service';

@Component({
  selector: 'app-rangee-form',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './rangee-form.component.html',
  styleUrl: './rangee-form.component.scss'
})
export class RangeeFormComponent implements OnInit {

  private rangeeService = inject(RangeeService);
  private dcService     = inject(DatacenterService);
  private salleService  = inject(SalleService);
  private router        = inject(Router);
  private route         = inject(ActivatedRoute);
  private location      = inject(Location);

  isEditMode = signal(false);
  rangeeId   = signal<number | null>(null);

  loading       = signal(true);
  submitLoading = signal(false);
  deleteLoading = signal(false);

  showNotification    = signal(false);
  notificationMessage = signal('');
  notificationType    = signal<'success' | 'error'>('success');
  showDeleteModal     = signal(false);

  private notificationTimeout: ReturnType<typeof setTimeout> | null = null;

  datacenters    = signal<DataCenter[]>([]);
  salles         = signal<Salle[]>([]);
  filteredSalles = signal<Salle[]>([]);

  rangee = signal<Rangee>({
    nom:          '',
    nombreRack:   undefined,
    salleId:      undefined,
    dataCenterId: undefined,
  });

  selectedDcId = signal<number | null>(null);

  private checkAccess(salleId: number): void {
  if (this.perm.isAdmin()) return;
  const salle = this.salles().find(s => s.id === salleId);
  if (!salle || !this.perm.canManageSalle(salle)) {
    this.showErrorMessage('Accès refusé : vous n\'êtes pas responsable de cette salle.');
    setTimeout(() => this.router.navigate(['/rangee']), 2000);
  }
}

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');

    forkJoin({
      datacenters: this.dcService.findAll().pipe(
        catchError(err => { console.error('❌ DC error:', err); return of([] as DataCenter[]); })
      ),
      salles: this.salleService.findAll().pipe(
        catchError(err => { console.error('❌ Salles error:', err); return of([] as Salle[]); })
      ),
    }).subscribe({
      next: ({ datacenters, salles }) => {
        this.datacenters.set(datacenters);
        this.salles.set(salles);
        const sallesAutorisees = this.perm.filterSalles(salles);
        this.salles.set(sallesAutorisees);

        if (id) {
          this.rangeeId.set(+id);
          this.isEditMode.set(true);
          this.loadRangee(+id);
        } else {
          const salleId = this.route.snapshot.queryParamMap.get('salleId');
          const dcId    = this.route.snapshot.queryParamMap.get('dcId');
          this.resetForm(
            salleId ? +salleId : undefined,
            dcId    ? +dcId    : undefined
          );
          this.loading.set(false);
        }
      },
      error: err => {
        console.error('❌ forkJoin fatal:', err);
        this.showErrorMessage('Erreur lors du chargement des données');
        this.loading.set(false);
      }
    });
  }

  private loadRangee(id: number): void {
    this.rangeeService.findById(id).subscribe({
      next: (data) => {
        this.rangee.set(data);
        if (data.salleId) this.checkAccess(data.salleId);
        const dcId = this.salles().find(s => s.id === data.salleId)?.dataCenterId
                  ?? data.dataCenterId ?? null;
        const resolvedDcId = dcId ? +dcId : null;
        this.selectedDcId.set(resolvedDcId);
        this.updateFilteredSalles(resolvedDcId);
        this.loading.set(false);
      },
      error: () => {
        this.showErrorMessage('Erreur lors du chargement de la rangée');
        this.loading.set(false);
        this.router.navigate(['/rangee']);
      }
    });
  }

  private resetForm(salleId?: number, dcId?: number): void {
    let resolvedDcId = dcId ?? null;
    if (salleId && !resolvedDcId) {
      const found = this.salles().find(s => s.id === salleId)?.dataCenterId;
      resolvedDcId = found ? +found : null;
    }
    this.selectedDcId.set(resolvedDcId);
    this.updateFilteredSalles(resolvedDcId);
    this.rangee.set({
      nom:          '',
      nombreRack:   undefined,
      salleId:      salleId,
      dataCenterId: resolvedDcId ?? undefined,
    });
  }

  onDcChange(dcId: number | null): void {
    this.selectedDcId.set(dcId);
    this.updateFilteredSalles(dcId);
    this.rangee.update(r => ({ ...r, salleId: undefined, dataCenterId: dcId ?? undefined }));
  }

  onSalleChange(salleId: number | null): void {
    this.rangee.update(r => ({ ...r, salleId: salleId ?? undefined }));
  }

  private updateFilteredSalles(dcId: number | null): void {
    if (!dcId) {
      this.filteredSalles.set([]);
      return;
    }
    this.filteredSalles.set(
      this.salles().filter(s =>
        String(s.dataCenterId) === String(dcId) &&
        s.typeSalle === 'SALLE_SERVEUR'
      )
    );
  }

  updateField(field: keyof Rangee, value: any): void {
    this.rangee.update(r => ({ ...r, [field]: value }));
  }

  isFormValid(): boolean {
    const r = this.rangee();
    return !!r.nom?.trim() && !!r.salleId;
  }

  getDcName(id: number | undefined): string {
    if (!id) return 'Non défini';
    const dc = this.datacenters().find(d => d.id === id);
    return dc ? `${dc.nomDC}${dc.codeSite ? ' (' + dc.codeSite + ')' : ''}` : `DC #${id}`;
  }

  getSalleName(id: number | undefined): string {
    if (!id) return 'Non défini';
    return this.salles().find(s => s.id === id)?.nomSalle ?? `Salle #${id}`;
  }

  onSubmit(): void {
    const data = this.rangee();

    if (!data.nom?.trim()) {
      this.showErrorMessage('Veuillez saisir le nom de la rangée');
      return;
    }
    if (!data.salleId) {
      this.showErrorMessage('Veuillez sélectionner une salle');
      return;
    }

    this.submitLoading.set(true);

    const payload: Rangee = {
      id:         this.rangeeId() ?? undefined,
      nom:        data.nom.trim(),
      nombreRack: data.nombreRack,
      salleId:    data.salleId,
    };

    const req = this.isEditMode() && this.rangeeId()
      ? this.rangeeService.update(this.rangeeId()!, payload)
      : this.rangeeService.create(payload);

    req.subscribe({
      next:  (result) => this.handleSuccess(result),
      error: (err)    => this.handleError(err),
    });
  }

private handleSuccess(updatedRangee?: Rangee): void {
  this.submitLoading.set(false);
  const nom = updatedRangee?.nom ?? this.rangee().nom;

  if (this.isEditMode()) {
    this.showSuccessMessage(`Rangée "${nom}" modifiée avec succès`);
    setTimeout(() => {
      window.location.href = window.location.origin + '/rangee';
    }, 1500);
  } else {
    this.showSuccessMessage(`Rangée "${nom}" créée avec succès`);
    this.resetFormKeepLocation();
  }
}

private resetFormKeepLocation(): void {
  const dcId   = this.selectedDcId();
  const salleId = this.rangee().salleId;
  const salles  = this.filteredSalles();

  // Réinitialiser uniquement les champs d'identification
  this.rangee.set({
    nom:          '',
    nombreRack:   undefined,
    salleId:      salleId,
    dataCenterId: dcId ?? undefined,
  });

  // Restaurer la localisation
  this.selectedDcId.set(dcId);
  this.filteredSalles.set(salles);
}

  private handleError(err: any): void {
    this.submitLoading.set(false);
    this.showErrorMessage(err?.error?.message || 'Erreur lors de l\'enregistrement');
  }

  confirmDelete(): void { this.showDeleteModal.set(true); }
  cancelDelete(): void  { this.showDeleteModal.set(false); }

  confirmDeleteAction(): void {
  if (!this.rangeeId()) return;
  this.showDeleteModal.set(false);
  this.deleteLoading.set(true);

  this.rangeeService.delete(this.rangeeId()!).subscribe({
    next: () => {
      this.deleteLoading.set(false);
      this.showSuccessMessage(`Rangée "${this.rangee().nom}" supprimée avec succès`);
      setTimeout(() => {
        window.location.href = '/rangee?t=' + Date.now();
      }, 1500);
    },
    error: (err) => {
      this.deleteLoading.set(false);
      this.showErrorMessage(err?.error?.message || 'Erreur lors de la suppression');
    }
  });
}

  cancel(): void { this.location.back(); }

  showSuccessMessage(msg: string): void {
    this.notificationMessage.set(msg);
    this.notificationType.set('success');
    this.showNotification.set(true);
    this.autoHide();
  }

  showErrorMessage(msg: string): void {
    this.notificationMessage.set(msg);
    this.notificationType.set('error');
    this.showNotification.set(true);
    this.autoHide();
  }

  hideNotification(): void {
    this.showNotification.set(false);
    if (this.notificationTimeout) clearTimeout(this.notificationTimeout);
  }

  private autoHide(): void {
    if (this.notificationTimeout) clearTimeout(this.notificationTimeout);
    this.notificationTimeout = setTimeout(() => this.hideNotification(), 5000);
  }

  private perm        = inject(PermissionService);
private authService = inject(AuthService);




}
