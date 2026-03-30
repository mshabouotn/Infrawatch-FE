import { Component, Input } from '@angular/core';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';

@Component({
  selector: 'app-export-excel',
  template: `
    <button class="excel-export-btn" (click)="export()">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
        <path d="M21.17 3.25Q21.5 3.25 21.76 3.5 22 3.74 22 4.08V19.92Q22 20.26 21.76 20.5 21.5 20.75 21.17 20.75H7.83Q7.5 20.75 7.24 20.5 7 20.26 7 19.92V17H2.83Q2.5 17 2.24 16.76 2 16.5 2 16.17V7.83Q2 7.5 2.24 7.24 2.5 7 2.83 7H7V4.08Q7 3.74 7.24 3.5 7.5 3.25 7.83 3.25M7 13.06L8.18 15.28H9.97L8 12.06 9.93 8.97H8.22L7.13 10.9 7.09 10.96 7.06 11.03Q6.8 10.5 6.5 9.96 6.25 9.43 5.97 8.97H4.16L6.05 12.06 4 15.28H5.78M13.88 19.5V17H8.25V19.5M13.88 15.75V12.63H11V15.75M13.88 11.38V8.25H11V11.38M13.88 7V4.5H8.25V7M20.75 19.5V17H15.13V19.5M20.75 15.75V12.63H15.13V15.75M20.75 11.38V8.25H15.13V11.38M20.75 7V4.5H15.13V7Z"/>
      </svg>
      Exporter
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

  // ─── Helpers ────────────────────────────────────────────────────────────────

  private isEmpty(value: any): boolean {
    return value === null || value === undefined || String(value).trim() === '';
  }

  private fallback(value: any): string {
    return this.isEmpty(value) ? 'Non renseigné' : String(value);
  }

  /** Résout n'importe quelle valeur en string exportable */
  private resolveValue(key: string, value: any): string {

    // ── Tableaux ──────────────────────────────────────────────────────────────

    if (Array.isArray(value)) {

      if (value.length === 0) return 'Non renseigné';

      // responsables : UserMini[]  → "maram, ali"
      if (key === 'responsables' || key === 'responsablesIds') {
        return value
          .map((r: any) => {
            if (typeof r === 'object') return r.username || r.nom || r.name || r.id || JSON.stringify(r);
            return String(r);
          })
          .join(', ');
      }

      // racks : Rack[]  → "A, B" (noms des racks)
      if (key === 'racks') {
        return value
          .map((r: any) => r.nomRack || r.nom || r.numeroRack || r.id || '?')
          .join(', ');
      }

      // uPositions / upositions : UPositionDTO[]  → "U1(LIBRE), U2(OCCUPE)"
      if (key === 'uPositions' || key === 'upositions') {
        return value
          .map((u: any) => `U${u.numeroU}(${u.etat ?? '?'})`)
          .join(', ');
      }

      // rangees : Rangee[]  → noms des rangées
      if (key === 'rangees') {
        return value
          .map((r: any) => r.nom || r.id || '?')
          .join(', ');
      }

      // serveurs : ServeurDTO[]
      if (key === 'serveurs') {
        return value
          .map((s: any) => s.nomServeur || s.id || '?')
          .join(', ');
      }

      // documents : string[]
      if (key === 'documents') {
        return value.join(', ');
      }

      // Tableau générique
      return value
        .map((item: any) => typeof item === 'object' ? JSON.stringify(item) : String(item))
        .join(', ');
    }

    // ── Objets (relations imbriquées simples) ─────────────────────────────────
    if (value !== null && typeof value === 'object') {
      // Essaie d'extraire un label lisible
      return value.nom || value.nomService || value.nomRack ||
             value.username || value.name || value.id || JSON.stringify(value);
    }

    // ── Valeur primitive ──────────────────────────────────────────────────────
    return this.fallback(value);
  }

  // ─── Colonnes à exclure de l'export (IDs techniques internes, couleurs…) ───
  private readonly EXCLUDED_KEYS = new Set([
    'couleurService',   // couleur hex → inutile en Excel
    'planDC',
    'responsablesIds',
    'uPositions',       // doublon de documents[0]
  ]);

  private sanitizeRow(row: any): any {
    const sanitized: any = {};
    for (const key of Object.keys(row)) {
      if (this.EXCLUDED_KEYS.has(key)) continue;
      sanitized[key] = this.resolveValue(key, row[key]);
    }
    return sanitized;
  }

  // ─── Export ─────────────────────────────────────────────────────────────────

  export() {
    if (!this.data || this.data.length === 0) {
      alert('Aucune donnée à exporter !');
      return;
    }

    const sanitizedData = this.data.map(row => this.sanitizeRow(row));

    const worksheet: XLSX.WorkSheet = XLSX.utils.json_to_sheet(sanitizedData);
    const workbook: XLSX.WorkBook = {
      Sheets: { 'Feuille1': worksheet },
      SheetNames: ['Feuille1']
    };

    const excelBuffer: any = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([excelBuffer], { type: 'application/octet-stream' });
    saveAs(blob, this.fileName + '.xlsx');
  }
}
