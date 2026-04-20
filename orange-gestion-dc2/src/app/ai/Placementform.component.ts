import { Component, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PlacementRequest } from './Chat.models';


@Component({
  selector: 'app-placement-form',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="form-overlay" (click)="onCancel()">
      <div class="form-panel" (click)="$event.stopPropagation()">
        <div class="form-header">
          <div class="form-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="3"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14M4.93 4.93a10 10 0 0 0 0 14.14"/>
            </svg>
          </div>
          <div>
            <div class="form-title">Nouveau serveur à placer</div>
            <div class="form-subtitle">Remplissez les caractéristiques du serveur</div>
          </div>
          <button class="close-btn" (click)="onCancel()">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        <div class="form-body">
          <!-- Row 1 -->
          <div class="form-row">
            <div class="field">
              <label>Nom du serveur <span class="req">*</span></label>
              <input type="text" [(ngModel)]="req.nomServeur" placeholder="ex: SRV-PROD-001" />
            </div>
            <div class="field field-sm">
              <label>Taille (U) <span class="req">*</span></label>
              <input type="number" [(ngModel)]="req.dimensionU" min="1" max="42" placeholder="1" />
            </div>
          </div>

          <!-- Row 2 -->
          <div class="form-row">
            <div class="field">
              <label>Service / Application</label>
              <input type="text" [(ngModel)]="req.nomService" placeholder="ex: VoIP, DNS, ERP..." />
            </div>
            <div class="field field-sm">
              <label>Consommation (kW) <span class="req">*</span></label>
              <input type="number" [(ngModel)]="req.consommationKW" min="0" step="0.1" placeholder="0.5" />
            </div>
          </div>

          <!-- Row 3 -->
          <div class="form-row">
            <div class="field">
              <label>Alimentation <span class="req">*</span></label>
              <div class="radio-group">
                <label class="radio-opt" [class.active]="req.alimentation === 'AC'">
                  <input type="radio" [(ngModel)]="req.alimentation" value="AC" /> AC
                </label>
                <label class="radio-opt" [class.active]="req.alimentation === 'DC'">
                  <input type="radio" [(ngModel)]="req.alimentation" value="DC" /> DC
                </label>
              </div>
            </div>
            <div class="field">
              <label>Type alimentation <span class="req">*</span></label>
              <div class="radio-group">
                <label class="radio-opt" [class.active]="req.typeAlimentation === 'SIMPLE'">
                  <input type="radio" [(ngModel)]="req.typeAlimentation" value="SIMPLE" /> Simple
                </label>
                <label class="radio-opt" [class.active]="req.typeAlimentation === 'DOUBLE'">
                  <input type="radio" [(ngModel)]="req.typeAlimentation" value="DOUBLE" /> Double
                </label>
              </div>
            </div>
          </div>

          <!-- Dimensions physiques du rack (optionnelles) -->
          <div class="pref-section">
            <div class="pref-label">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <rect x="2" y="3" width="20" height="14" rx="2"/>
                <line x1="8" y1="21" x2="16" y2="21"/>
                <line x1="12" y1="17" x2="12" y2="21"/>
              </svg>
              Dimensions physiques du rack souhaité (optionnelles, en mètres)
            </div>
            <div class="form-row">
              <div class="field">
                <label>Largeur (m)</label>
                <input
                  type="number"
                  [(ngModel)]="req.largeurRackM"
                  min="0"
                  step="0.01"
                  placeholder="ex: 0.60"
                />
              </div>
              <div class="field">
                <label>Profondeur (m)</label>
                <input
                  type="number"
                  [(ngModel)]="req.profondeurRackM"
                  min="0"
                  step="0.01"
                  placeholder="ex: 0.80"
                />
              </div>
              <div class="field">
                <label>Hauteur (m)</label>
                <input
                  type="number"
                  [(ngModel)]="req.hauteurRackM"
                  min="0"
                  step="0.01"
                  placeholder="ex: 1.00"
                />
              </div>
            </div>
          </div>

          <!-- Préférences de localisation (optionnelles) -->
          <div class="pref-section">
            <div class="pref-label">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
                <circle cx="12" cy="10" r="3"/>
              </svg>
              Préférences de localisation (optionnelles)
            </div>
            <div class="form-row">
              <div class="field">
                <label>Nom Data Center</label>
                <input type="text" [(ngModel)]="req.nomDCPreference" placeholder="ex: DC-Tunis-1" />
              </div>
              <div class="field">
                <label>Nom Salle</label>
                <input type="text" [(ngModel)]="req.nomSallePreference" placeholder="ex: Salle-A" />
              </div>
            </div>
            <div class="form-row">
              <div class="field">
                <label>Nom Rangée</label>
                <input type="text" [(ngModel)]="req.nomRangeePreference" placeholder="ex: Rangée-3" />
              </div>
              <div class="field">
                <label>Nom Rack</label>
                <input type="text" [(ngModel)]="req.nomRackPreference" placeholder="ex: RACK-14" />
              </div>
            </div>
          </div>
        </div>

        <div class="form-footer">
          <button class="btn-cancel" (click)="onCancel()">Annuler</button>
          <button class="btn-submit" (click)="onSubmit()" [disabled]="!isValid()">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <path d="M22 2L11 13"/><polygon points="22,2 15,22 11,13 2,9"/>
            </svg>
            Analyser avec l'IA
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .form-overlay {
      position: fixed; inset: 0; z-index: 1000;
      background: rgba(0,0,0,0.45);
      display: flex; align-items: center; justify-content: center;
      padding: 20px;
      animation: fadeIn 0.15s ease;
    }
    @keyframes fadeIn { from { opacity:0 } to { opacity:1 } }
    .form-panel {
      background: var(--bg-surface);
      border: 1px solid var(--border);
      border-radius: 16px;
      width: 100%; max-width: 580px;
      max-height: 90vh;
      overflow-y: auto;
      box-shadow: 0 24px 48px rgba(0,0,0,0.18);
      animation: slideUp 0.2s ease;
    }
    @keyframes slideUp { from { transform:translateY(12px); opacity:0 } to { transform:translateY(0); opacity:1 } }
    .form-header {
      display: flex; align-items: center; gap: 12px;
      padding: 18px 20px; border-bottom: 1px solid var(--border);
      position: sticky; top: 0;
      background: var(--bg-surface);
      z-index: 1;
    }
    .form-icon {
      width: 36px; height: 36px; border-radius: 9px;
      background: rgba(0,163,102,0.1); color: #00a366;
      display: flex; align-items: center; justify-content: center; flex-shrink: 0;
    }
    .form-title { font-weight: 700; font-size: 15px; color: var(--text-primary); }
    .form-subtitle { font-size: 12px; color: var(--text-muted); }
    .close-btn {
      margin-left: auto; background: none; border: none; cursor: pointer;
      color: var(--text-muted); padding: 4px; border-radius: 6px;
      display: flex; align-items: center;
    }
    .close-btn:hover { background: var(--bg-hover); }
    .form-body { padding: 20px; display: flex; flex-direction: column; gap: 14px; }
    .form-row { display: flex; gap: 12px; }
    .field { flex: 1; display: flex; flex-direction: column; gap: 6px; }
    .field-sm { flex: 0 0 110px; }
    label { font-size: 12px; font-weight: 600; color: var(--text-secondary); letter-spacing: 0.2px; }
    .req { color: #e05; }
    input[type="text"], input[type="number"] {
      border: 1px solid var(--border);
      border-radius: 8px; padding: 8px 12px;
      font-size: 13px; background: var(--bg-card); color: var(--text-primary);
      outline: none; transition: border-color 0.15s;
      width: 100%; box-sizing: border-box;
    }
    input:focus { border-color: #00a366; }
    .radio-group { display: flex; gap: 8px; flex-wrap: wrap; }
    .radio-opt {
      display: flex; align-items: center; gap: 6px;
      padding: 7px 12px; border: 1px solid var(--border);
      border-radius: 8px; cursor: pointer; font-size: 12px; font-weight: 500;
      color: var(--text-secondary); background: var(--bg-card);
      transition: all 0.12s;
    }
    .radio-opt.active { border-color: #00a366; background: rgba(0,163,102,0.08); color: #00a366; }
    .radio-opt input[type="radio"] { display: none; }
    .pref-section {
      border: 1px dashed var(--border);
      border-radius: 10px; padding: 14px;
      background: var(--bg-hover);
      display: flex; flex-direction: column; gap: 10px;
    }
    .pref-label {
      display: flex; align-items: center; gap: 6px;
      font-size: 11px; font-weight: 600; color: var(--text-muted);
      text-transform: uppercase; letter-spacing: 0.5px;
    }
    .form-footer {
      display: flex; align-items: center; justify-content: flex-end; gap: 10px;
      padding: 14px 20px; border-top: 1px solid var(--border);
      position: sticky; bottom: 0;
      background: var(--bg-surface);
    }
    .btn-cancel {
      padding: 8px 16px; border: 1px solid var(--border); border-radius: 8px;
      background: none; color: var(--text-secondary); font-size: 13px; cursor: pointer;
    }
    .btn-cancel:hover { background: var(--bg-hover); }
    .btn-submit {
      display: flex; align-items: center; gap: 8px;
      padding: 9px 20px; border: none; border-radius: 8px;
      background: #00a366; color: #fff; font-size: 13px; font-weight: 600; cursor: pointer;
      transition: background 0.15s;
    }
    .btn-submit:hover { background: #008f57; }
    .btn-submit:disabled { background: var(--border); color: var(--text-muted); cursor: not-allowed; }
  `]
})
export class PlacementFormComponent {
  @Output() submitted = new EventEmitter<PlacementRequest>();
  @Output() cancelled = new EventEmitter<void>();

  req: PlacementRequest = {
    nomServeur: '',
    dimensionU: 1,
    alimentation: 'AC',
    typeAlimentation: 'SIMPLE',
    consommationKW: 0.5,
    nomService: '',
    nomDCPreference: null,
    nomSallePreference: null,
    nomRangeePreference: null,
    nomRackPreference: null,
    largeurRackM: null,
    profondeurRackM: null,
    hauteurRackM: null,
  };

  isValid(): boolean {
    return !!(this.req.nomServeur?.trim() && this.req.dimensionU > 0 && this.req.consommationKW >= 0);
  }

  onSubmit() {
    if (this.isValid()) this.submitted.emit(this.req);
  }

  onCancel() {
    this.cancelled.emit();
  }
}
