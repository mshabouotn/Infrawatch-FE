import { Component, Input } from '@angular/core';
import * as ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';

@Component({
  selector: 'app-export-excel',
  template: `
    <button class="excel-export-btn" (click)="export()">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
        <path d="M21.17 3.25Q21.5 3.25 21.76 3.5 22 3.74 22 4.08V19.92Q22 20.26 21.76 20.5 21.5 20.75 21.17 20.75H7.83Q7.5 20.75 7.24 20.5 7 20.26 7 19.92V17H2.83Q2.5 17 2.24 16.76 2 16.5 2 16.17V7.83Q2 7.5 2.24 7.24 2.5 7 2.83 7H7V4.08Q7 3.74 7.24 3.5 7.5 3.25 7.83 3.25M7 13.06L8.18 15.28H9.97L8 12.06 9.93 8.97H8.22L7.13 10.9 7.09 10.96 7.06 11.03Q6.8 10.5 6.5 9.96 6.25 9.43 5.97 8.97H4.16L6.05 12.06 4 15.28H5.78M13.88 19.5V17H8.25V19.5M13.88 15.75V12.63H11V15.75M13.88 11.38V8.25H11V11.38M13.88 7V4.5H8.25V7M20.75 19.5V17H15.13V19.5M20.75 15.75V12.63H15.13V15.75M20.75 11.38V8.25H15.13V11.38M20.75 7V4.5H15.13V7Z"/>
      </svg>
      Export
    </button>
  `,
  styles: [`
    .excel-export-btn {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 10px 15px;
      background: #ffffff;
      color: #217346;
      border: 1.5px solid #217346;
      border-radius: 8px;
      font-size: 0.85rem;
      font-weight: 80;
      font-family: Arial, Helvetica, sans-serif;
      cursor: pointer;
      letter-spacing: 0.02em;
      transition: all 0.18s ease;
      box-shadow: 0 2px 8px rgba(33, 115, 70, 0.10);
    }
    .excel-export-btn:hover {
      background: #217346;
      color: #ffffff;
      transform: translateY(-2px);
      box-shadow: 0 6px 18px rgba(33, 115, 70, 0.25);
    }
    .excel-export-btn:active {
      transform: translateY(0);
      box-shadow: 0 2px 6px rgba(33, 115, 70, 0.15);
    }
    .excel-export-btn svg {
      flex-shrink: 0;
      transition: transform 0.18s ease;
    }
    .excel-export-btn:hover svg {
      transform: scale(1.1);
    }
  `]
})
export class ExportExcelComponent {

  @Input() data: any[] = [];
  @Input() fileName: string = 'tableau';
  @Input() entityType: 'dataCenter' | 'salle' | 'rangee' | 'rack' | 'serveur' | '' = '';
  @Input() racks: any[] = [];

  // ─── Ordre des colonnes par entité ───────────────────────────────────────

  private readonly COLUMN_ORDER: Record<string, string[]> = {
    dataCenter: [
      'nomDC', 'codeSite', 'local',
      'capTransfoKW', 'capGEKVA', 'capCCF',
      'nbSS', 'dimTerrain', 'dimBat', 'dateMS', 'documents'
    ],
    salle: [
      'nomSalle', 'nomDataCenter', 'typeSalle', 'nombreRangee',
      'dimensionLongueur', 'dimensionLargeur', 'dimensionHauteur',
      'dimensionFauxPlafondHauteur', 'dimensionFauxPlancherHauteur',
      'etatSalle', 'responsables',
    ],
    rangee: ['nom', 'nomDataCenter', 'nomSalle', 'nombreRack'],
    rack: [
      'nomRack', 'nomDataCenter', 'nomSalle', 'nomRangee', 'numeroRack',
      'nomService', 'etat', 'longueur', 'largeur', 'profondeur', 'nombreU',
      'alimentation', 'pdu1AC', 'pdu2AC', 'pdu1DC', 'pdu2DC',
      'fournisseur', 'dateInstallation',
    ],
    serveur: [
      'nomServeur', 'nomDataCenter', 'nomSalle', 'nomRangee', 'nomRack',
      'numeroRack', 'nomService', 'typeEquipement', 'alimentation',
      'typeAlimentation', 'dimensionU', 'consommationKW', 'fournisseur',
      'snFournisseur', 'snAudit', 'dateInstallation', 'datePowerOn',
      'datePowerOff', 'uPositions',
    ],
  };

  // ─── Champs à exclure ────────────────────────────────────────────────────

  private readonly EXCLUDED_KEYS = new Set([
    'id', 'serviceId', 'serviceIdInput', 'dataCenterId', 'salleId',
    'rangeeId', 'rangeeIdInput', 'rackId', 'serveurId', 'rangeeIds', 'rackIds',
    'salle', 'rangee', 'service', 'rack', 'dataCenter',
    'couleurService', 'planDC', 'responsablesIds', 'racks', 'upositions',
  ]);

  // ─── Helpers ─────────────────────────────────────────────────────────────

  private isEmpty(value: any): boolean {
    if (value === null || value === undefined) return true;
    if (typeof value === 'number') return false;
    return String(value).trim() === '';
  }

  private fallback(value: any): string {
    return this.isEmpty(value) ? 'Non renseigné' : String(value);
  }

  private getNomService(row: any): string {
    if (!this.isEmpty(row['nomService'])) return String(row['nomService']);
    const upos = row['uPositions'] ?? row['upositions'];
    if (Array.isArray(upos) && upos.length > 0) {
      const found = upos.find((u: any) => !this.isEmpty(u.nomService));
      if (found) return String(found.nomService);
    }
    return 'Non renseigné';
  }

  private getNumeroRack(row: any): string {
    if (!this.isEmpty(row['numeroRack'])) return String(row['numeroRack']);
    if (this.racks.length > 0 && !this.isEmpty(row['rackId'])) {
      const rack = this.racks.find(r => r.id === row['rackId']);
      if (rack && !this.isEmpty(rack.numeroRack)) return String(rack.numeroRack);
    }
    return 'Non renseigné';
  }

  private resolveValue(key: string, value: any, row: any): string {
    if (key === 'nomService') return this.getNomService(row);
    if (key === 'numeroRack') return this.getNumeroRack(row);

    if (key === 'responsables') {
      if (!Array.isArray(value) || value.length === 0) return 'Non renseigné';
      return value.map((r: any) => typeof r === 'object'
        ? r.username || r.nom || r.name || r.id || JSON.stringify(r)
        : String(r)).join(', ');
    }

    if (key === 'uPositions') {
      if (!Array.isArray(value) || value.length === 0) return 'Non renseigné';
      return value.map((u: any) => `U${u.numeroU}(${u.etat ?? '?'})`).join(', ');
    }

    if (key === 'documents') {
      if (!Array.isArray(value) || value.length === 0) return 'Non renseigné';
      return value.join(', ');
    }

    if (Array.isArray(value)) {
      if (value.length === 0) return 'Non renseigné';
      return value.map((item: any) => typeof item === 'object' ? JSON.stringify(item) : String(item)).join(', ');
    }

    if (value !== null && typeof value === 'object') {
      return value.nom || value.nomService || value.nomRack || value.nomDC
        || value.username || value.name || value.id || JSON.stringify(value);
    }

    return this.fallback(value);
  }

  private reorderRow(row: any): any {
    const order = this.entityType ? this.COLUMN_ORDER[this.entityType] : null;
    const reordered: any = {};

    if (order) {
      for (const key of order) {
        if (this.EXCLUDED_KEYS.has(key)) continue;
        reordered[key] = this.resolveValue(key, row[key], row);
      }
    } else {
      for (const key of Object.keys(row)) {
        if (!this.EXCLUDED_KEYS.has(key)) {
          reordered[key] = this.resolveValue(key, row[key], row);
        }
      }
    }

    return reordered;
  }

  // ─── Export avec ExcelJS ──────────────────────────────────────────────────

  async export() {
    if (!this.data || this.data.length === 0) {
      alert('Aucune donnée à exporter !');
      return;
    }

    const sanitizedData = this.data.map(row => this.reorderRow(row));

    const headers: string[] = this.entityType
      ? this.COLUMN_ORDER[this.entityType].filter(key => !this.EXCLUDED_KEYS.has(key))
      : Object.keys(sanitizedData[0]);

    // ── Créer le workbook et la feuille ──────────────────────────────────
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Feuille1');

    // ── Définir les colonnes ──────────────────────────────────────────────
    worksheet.columns = headers.map(key => ({
      header: key,
      key: key,
      width: Math.min(40, Math.max(15, key.length + 4)),
    }));

    // ── Styliser la ligne d'en-tête ──────────────────────────────────────
    const headerRow = worksheet.getRow(1);
    headerRow.height = 30;
    headerRow.eachCell(cell => {
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11, name: 'Arial' };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F6B3E' } };
      cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      cell.border = {
        top:    { style: 'thin', color: { argb: 'FFFFFFFF' } },
        bottom: { style: 'thin', color: { argb: 'FFFFFFFF' } },
        left:   { style: 'thin', color: { argb: 'FFFFFFFF' } },
        right:  { style: 'thin', color: { argb: 'FFFFFFFF' } },
      };
    });

    // ── Ajouter les données et styliser chaque ligne ─────────────────────
    sanitizedData.forEach((rowData, index) => {
      const row = worksheet.addRow(rowData);
      const isEven = (index % 2 === 0);

      row.height = 20;
      row.eachCell({ includeEmpty: true }, cell => {
        const isEmpty = cell.value === 'Non renseigné';

        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: isEven ? 'FFE8F5EE' : 'FFFFFFFF' },
        };

        cell.font = isEmpty
          ? { name: 'Arial', size: 10, italic: true, color: { argb: 'FFAAAAAA' } }
          : { name: 'Arial', size: 10, color: { argb: 'FF1A1A2E' } };

        cell.alignment = { vertical: 'middle', wrapText: false };

        const borderColor = isEven ? 'FFC8E6C9' : 'FFE0E0E0';
        cell.border = {
          top:    { style: 'hair', color: { argb: borderColor } },
          bottom: { style: 'hair', color: { argb: borderColor } },
          left:   { style: 'hair', color: { argb: borderColor } },
          right:  { style: 'hair', color: { argb: borderColor } },
        };
      });
    });

    // ── Générer et télécharger le fichier ────────────────────────────────
    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/octet-stream' });
    saveAs(blob, this.fileName + '.xlsx');
  }
}
