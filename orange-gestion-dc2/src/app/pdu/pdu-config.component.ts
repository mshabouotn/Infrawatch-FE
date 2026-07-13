import { Component, OnInit, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { PduService } from './pdu.service';
import { PDUConfig } from './pdu.model';

@Component({
  selector: 'app-pdu-config',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './pdu-config.component.html',
  styleUrls: ['./pdu-config.component.scss'],
})
export class PduConfigComponent implements OnInit {

  private readonly pduSvc = inject(PduService);
  private readonly router = inject(Router);

  config = signal<PDUConfig>({});
  loading = signal(true);
  saving = signal(false);
  resetting = signal(false);

  showNotification = signal(false);
  notificationMessage = signal('');
  notificationType = signal<'success' | 'error'>('success');

  ngOnInit(): void {
    this.loadConfig();
  }

  private loadConfig(): void {
    this.loading.set(true);
    this.pduSvc.getConfig().subscribe({
      next: (cfg) => {
        this.config.set(cfg);
        this.loading.set(false);
      },
      error: () => {
        this.notify('Erreur lors du chargement de la configuration', 'error');
        this.loading.set(false);
      }
    });
  }

  updateField<K extends keyof PDUConfig>(field: K, value: any): void {
    this.config.update(c => ({ ...c, [field]: value === '' ? undefined : Number(value) }));
  }

  save(): void {
    this.saving.set(true);
    this.pduSvc.updateConfig(this.config()).subscribe({
      next: (cfg) => {
        this.config.set(cfg);
        this.notify('Configuration enregistrée', 'success');
        this.saving.set(false);
      },
      error: () => {
        this.notify('Erreur lors de l\'enregistrement', 'error');
        this.saving.set(false);
      }
    });
  }

  reset(): void {
    if (!confirm('Réinitialiser la configuration aux valeurs par défaut ?')) return;
    this.resetting.set(true);
    this.pduSvc.resetConfig().subscribe({
      next: (cfg) => {
        this.config.set(cfg);
        this.notify('Configuration réinitialisée', 'success');
        this.resetting.set(false);
      },
      error: () => {
        this.notify('Erreur lors de la réinitialisation', 'error');
        this.resetting.set(false);
      }
    });
  }

  goBack(): void {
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
