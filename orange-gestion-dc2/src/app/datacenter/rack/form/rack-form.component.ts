import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { Location } from '@angular/common';

import { AuthService } from '../../../auth/services/auth.service';
import { RackService } from '../../services/rack.service';
import { RangeeService } from '../../services/rangee.service';
import { DatacenterService } from '../../services/datacenter.service';
import { SalleService } from '../../services/salle.service';

import { Rack, ALIMENTATION_RACK_OPTIONS, ETAT_RACK_OPTIONS } from '../../models/rack.model';
import { Rangee } from '../../models/rangee.model';
import { DataCenter } from '../../models/datacenter.model';
import { Salle } from '../../models/salle.model';
import { ServiceService } from '../../services/service.service';
import { Service } from '../../models/service.model';
import { PermissionService } from '../../PermissionService';

@Component({
  selector: 'app-rack-form',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './rack-form.component.html',
  styleUrl: './rack-form.component.scss'
})
export class RackFormComponent implements OnInit {
  private rackService = inject(RackService);
  private rangeeService = inject(RangeeService);
  private dcService = inject(DatacenterService);
  private salleService = inject(SalleService);
  private authService = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private location = inject(Location);
  private serviceService = inject(ServiceService);
  private perm = inject(PermissionService);

// Remplacer loadAllSalles() — UNE seule ligne change :
loadAllSalles(): void {
  this.salleService.findAll().subscribe({
    next: (data) => {
      const sallesServeur = data.filter(s => s.typeSalle === 'SALLE_SERVEUR');
      const autorisees = this.perm.filterSalles(sallesServeur); // ← seul changement
      this.allSalles.set(autorisees);
      this.filteredSalles.set(autorisees);
    }
  });
}

// Guard en mode édition — à ajouter au début de loadRack() :
private checkAccess(salleId: number): void {
  if (this.perm.isAdmin()) return;
  this.salleService.findById(salleId).subscribe(salle => {
    if (!this.perm.canManageSalle(salle)) {
      this.showErrorMessage('Accès refusé : vous n\'êtes pas responsable de cette salle.');
      setTimeout(() => this.router.navigate(['/racks']), 2000);
    }
  });
}


  isEditMode = signal(false);
  rackId = signal<number | null>(null);
  loading = signal(false);
  submitLoading = signal(false);
  deleteLoading = signal(false);
  services = signal<Service[]>([]);

  // Notification
  showNotification = signal(false);
  notificationMessage = signal('');
  notificationType = signal<'success' | 'error'>('success');
  showDeleteModal = signal(false);
  private notificationTimeout: any;

  // Reference data
  datacenters = signal<DataCenter[]>([]);
  allSalles = signal<Salle[]>([]);
  allRangees = signal<Rangee[]>([]);
  filteredSalles = signal<Salle[]>([]);
  filteredRangees = signal<Rangee[]>([]);

  // Cascade selections
  selectedDcId = signal<number | undefined>(undefined);
  selectedSalleId = signal<number | undefined>(undefined);

  // Validation numéro rack
  selectedRangee = signal<Rangee | undefined>(undefined);
  numeroRackMax = signal<number | undefined>(undefined);
  numeroRackError = signal<string>('');
  numerosRackPris = signal<number[]>([]);
  racksExistants = signal<Rack[]>([]);

  alimentationOptions = ALIMENTATION_RACK_OPTIONS;
  etatOptions = ETAT_RACK_OPTIONS; // Nouvelle constante

  rack = signal<Rack>({
    nomRack: '',
    nombreU: undefined,
    rangeeId: undefined,
    etat: 'LIBRE' // Valeur par défaut
  });

  ngOnInit(): void {
    if (this.authService.isAuthenticated()) {
      this.loadDatacenters();
      this.loadAllSalles();
      this.loadAllRangees();
      this.serviceService.findAll().subscribe({
  next: (data) => this.services.set(data)
});


      const id = this.route.snapshot.paramMap.get('id');
      if (id) {
        this.rackId.set(+id);
        this.isEditMode.set(true);
        this.loadRack(+id);
      } else {
        this.resetForm();
      }


    }
  }

  loadDatacenters(): void {
    this.dcService.findAll().subscribe({
      next: (data) => this.datacenters.set(data)
    });
  }



  loadAllRangees(): void {
    this.rangeeService.findAll().subscribe({
      next: (data) => this.allRangees.set(data)
    });
  }

  loadRack(id: number): void {
    this.loading.set(true);
    this.rackService.findById(id).subscribe({
      next: (data) => {
        if (data.salleId) this.checkAccess(data.salleId);
        this.rack.set(data);

        if (data.dataCenterId) {
          this.selectedDcId.set(data.dataCenterId);
          const sallesForDc = this.allSalles().filter(
            s => s.dataCenterId === data.dataCenterId && s.typeSalle === 'SALLE_SERVEUR'
          );
          this.filteredSalles.set(sallesForDc);
        }

        if (data.salleId) {
          this.selectedSalleId.set(data.salleId);
          this.rangeeService.findBySalle(data.salleId).subscribe({
            next: (rangees) => {
              this.filteredRangees.set(rangees);
              const rangee = rangees.find(r => r.id === data.rangeeId);
              this.selectedRangee.set(rangee);
              this.numeroRackMax.set(rangee?.nombreRack);

              if (data.rangeeId) {
                this.rackService.findByRangee(data.rangeeId).subscribe({
                  next: (racks) => {
                    this.racksExistants.set(racks);
                    const pris = racks
                      .filter(r => r.numeroRack !== undefined)
                      .filter(r => r.id !== this.rackId())
                      .map(r => r.numeroRack!);
                    this.numerosRackPris.set(pris);
                  }
                });
              }
            }
          });
        }

        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.showErrorMessage('Erreur lors du chargement du rack');
        this.router.navigate(['/racks']);
      }
    });
  }

  // Cascade DC change — utilisé aussi en mode édition
  onDcChange(dcId: string): void {
    const parsed = dcId ? +dcId : undefined;
    this.selectedDcId.set(parsed);
    this.selectedSalleId.set(undefined);
    this.updateField('rangeeId', undefined);
    this.filteredRangees.set([]);
    this.selectedRangee.set(undefined);
    this.numeroRackMax.set(undefined);
    this.numeroRackError.set('');
    this.numerosRackPris.set([]);
    this.racksExistants.set([]);

    if (parsed) {
      const sallesForDc = this.allSalles().filter(
        s => s.dataCenterId === parsed && s.typeSalle === 'SALLE_SERVEUR'
      );
      this.filteredSalles.set(sallesForDc);
    } else {
      this.filteredSalles.set(this.allSalles());
    }
  }

  // Cascade Salle change — utilisé aussi en mode édition
  onSalleChange(salleId: string): void {
    const parsed = salleId ? +salleId : undefined;
    this.selectedSalleId.set(parsed);
    this.updateField('rangeeId', undefined);
    this.selectedRangee.set(undefined);
    this.numeroRackMax.set(undefined);
    this.numeroRackError.set('');
    this.numerosRackPris.set([]);
    this.racksExistants.set([]);

    if (parsed) {
      this.rangeeService.findBySalle(parsed).subscribe({
        next: (data) => this.filteredRangees.set(data)
      });
    } else {
      this.filteredRangees.set([]);
    }
  }

  // Cascade Rangée change
  onRangeeChange(rangeeId: string): void {
    const parsed = rangeeId ? +rangeeId : undefined;
    this.updateField('rangeeId', parsed);
    this.numeroRackError.set('');
    this.numerosRackPris.set([]);
    this.racksExistants.set([]);

    if (parsed) {
      const rangee = this.filteredRangees().find(r => r.id === parsed);
      this.selectedRangee.set(rangee);
      this.numeroRackMax.set(rangee?.nombreRack);

      this.rackService.findByRangee(parsed).subscribe({
        next: (racks) => {
          this.racksExistants.set(racks);
          const pris = racks
            .filter(r => r.numeroRack !== undefined)
            .filter(r => r.id !== this.rackId())
            .map(r => r.numeroRack!);
          this.numerosRackPris.set(pris);

          const currentNumero = this.rack().numeroRack;
          if (currentNumero !== undefined) {
            this.validateNumeroRack(currentNumero);
          }
        }
      });
    } else {
      this.selectedRangee.set(undefined);
      this.numeroRackMax.set(undefined);
    }
  }

  onNumeroRackChange(value: string): void {
    const num = this.parseNullableNumber(value);
    this.updateField('numeroRack', num);
    if (num !== undefined) {
      this.validateNumeroRack(num);
    } else {
      this.numeroRackError.set('');
    }
  }

  private validateNumeroRack(num: number): void {
    const max = this.numeroRackMax();
    const pris = this.numerosRackPris();

    if (num < 1) {
      this.numeroRackError.set('Le numéro doit être supérieur à 0');
      return;
    }
    if (max !== undefined && num > max) {
      this.numeroRackError.set(
        `Le numéro ne peut pas dépasser ${max} (capacité de la rangée)`
      );
      return;
    }
    if (pris.includes(num)) {
      const rackOccupant = this.racksExistants().find(
        r => r.numeroRack === num && r.id !== this.rackId()
      );
      const identifiant = rackOccupant?.nomRack
        ? `"${rackOccupant.nomRack}"`
        : rackOccupant?.id
        ? `(ID: ${rackOccupant.id})`
        : '';
      this.numeroRackError.set(
        `⚠ Position ${num} déjà occupée par un autre rack ${identifiant}`
      );
      return;
    }
    this.numeroRackError.set('');
  }

  updateField(field: keyof Rack, value: any): void {
    this.rack.update(r => ({ ...r, [field]: value }));
  }

  parseNullableNumber(value: string): number | undefined {
    if (!value || value.trim() === '') return undefined;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  }

  isFormValid(): boolean {
    const data = this.rack();
    return !!data.nombreU && !this.numeroRackError() ;
  }

  onSubmit(): void {
    const data = this.rack();
    console.log('etat avant envoi:', data.etat);
    if (!data.rangeeId) {
      this.showErrorMessage('Veuillez sélectionner une Rangée');
      return;
    }
    if (this.numeroRackError()) {
      this.showErrorMessage(this.numeroRackError());
      return;
    }

    this.submitLoading.set(true);

    const rangeeIdNumber = this.parseNullableNumber(String(data.rangeeId));
    if (!rangeeIdNumber) {
      this.submitLoading.set(false);
      this.showErrorMessage('Veuillez sélectionner une Rangée');
      return;
    }

    const payload: Rack = {
      nomRack: data.nomRack,
      numeroRack: data.numeroRack,
      longueur: data.longueur,
      largeur: data.largeur,
      profondeur: data.profondeur,
      nombreU: data.nombreU,
      alimentation: data.alimentation,
      pdu1AC: data.pdu1AC,
      pdu2AC: data.pdu2AC,
      pdu1DC: data.pdu1DC,
      pdu2DC: data.pdu2DC,
      dateInstallation: data.dateInstallation,
      serviceIdInput: data.serviceId,
      fournisseur: data.fournisseur,
      etat: data.etat || 'LIBRE', // Nouveau champ avec valeur par défaut
      rangeeIdInput: rangeeIdNumber
    };

    const req = this.isEditMode() && this.rackId()
      ? this.rackService.update(this.rackId()!, payload)
      : this.rackService.create(payload);

    req.subscribe({
      next: () => {
  this.submitLoading.set(false);
  if (this.isEditMode()) {
    this.showSuccessMessage(`Rack "${data.nomRack || data.numeroRack}" modifié avec succès`);
    setTimeout(() => this.router.navigate(['/racks']), 1500);
  } else {
    this.showSuccessMessage(`Rack "${data.nomRack || data.numeroRack}" créé avec succès`);
    this.resetFormKeepLocation();
  }
},
      error: (err) => {
        this.submitLoading.set(false);
        this.showErrorMessage(
          err.error?.message || 'Erreur lors de l\'enregistrement'
        );
      }
    });
  }

  confirmDelete(): void { this.showDeleteModal.set(true); }
  cancelDelete(): void  { this.showDeleteModal.set(false); }

  confirmDeleteAction(): void {
    if (!this.rackId()) return;
    this.showDeleteModal.set(false);
    this.deleteLoading.set(true);

    this.rackService.delete(this.rackId()!).subscribe({
      next: () => {
        this.deleteLoading.set(false);
        this.showSuccessMessage('Rack supprimé avec succès');
        setTimeout(() => this.router.navigate(['/racks']), 1500);
      },
      error: (err) => {
        this.deleteLoading.set(false);
        this.showErrorMessage(
          err.error?.message || 'Erreur lors de la suppression'
        );
      }
    });
  }

  resetForm(): void {
    this.rack.set({
      nomRack: '',
      nombreU: undefined,
      rangeeId: undefined,
      etat: 'LIBRE' // Réinitialisation avec valeur par défaut
    });
    this.selectedDcId.set(undefined);
    this.selectedSalleId.set(undefined);
    this.selectedRangee.set(undefined);
    this.numeroRackMax.set(undefined);
    this.numeroRackError.set('');
    this.numerosRackPris.set([]);
    this.racksExistants.set([]);
    this.filteredRangees.set([]);
  }

  cancel(): void { this.location.back(); }

  showSuccessMessage(message: string): void {
    this.notificationMessage.set(message);
    this.notificationType.set('success');
    this.showNotification.set(true);
    this.autoHideNotification();
  }

  showErrorMessage(message: string): void {
    this.notificationMessage.set(message);
    this.notificationType.set('error');
    this.showNotification.set(true);
    this.autoHideNotification();
  }

  hideNotification(): void {
    this.showNotification.set(false);
    if (this.notificationTimeout) clearTimeout(this.notificationTimeout);
  }

  private autoHideNotification(): void {
    if (this.notificationTimeout) clearTimeout(this.notificationTimeout);
    this.notificationTimeout = setTimeout(() => this.hideNotification(), 5000);
  }


  private resetFormKeepLocation(): void {
  const dcId      = this.selectedDcId();
  const salleId   = this.selectedSalleId();
  const rangeeId  = this.rack().rangeeId;
  const rangee    = this.selectedRangee();
  const rangees   = this.filteredRangees();
  const salles    = this.filteredSalles();
  const max       = this.numeroRackMax();

  // Réinitialiser le formulaire rack
  this.rack.set({
    nomRack: '',
    nombreU: undefined,
    rangeeId: rangeeId,
    etat: 'LIBRE'
  });

  this.numeroRackError.set('');
  this.numerosRackPris.set([]);
  this.racksExistants.set([]);

  // Restaurer la localisation
  this.selectedDcId.set(dcId);
  this.selectedSalleId.set(salleId);
  this.selectedRangee.set(rangee);
  this.numeroRackMax.set(max);
  this.filteredSalles.set(salles);
  this.filteredRangees.set(rangees);

  // Recharger les numéros de rack pris dans la rangée
  if (rangeeId) {
    this.rackService.findByRangee(rangeeId).subscribe({
      next: (racks) => {
        this.racksExistants.set(racks);
        this.numerosRackPris.set(
          racks.filter(r => r.numeroRack !== undefined).map(r => r.numeroRack!)
        );
      }
    });
  }
}



}
