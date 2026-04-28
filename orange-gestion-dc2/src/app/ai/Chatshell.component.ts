import { Component, ViewChild, ElementRef, AfterViewChecked, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MessageBubbleComponent } from './Messagebubble.component';
import { PlacementFormComponent } from './Placementform.component';
import { ChatMode, PlacementRequest } from './Chat.models';
import { ChatStateService } from './Chatstate.service';

@Component({
  selector: 'app-chat-shell',
  standalone: true,
  imports: [CommonModule, FormsModule, MessageBubbleComponent, PlacementFormComponent],
  template: `
    <div class="shell">

      <!-- ── SIDEBAR ── -->
      <aside class="sidebar">
        <div class="brand">
          <div class="brand-logo">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="2" y="3" width="20" height="14" rx="2"/>
              <line x1="8" y1="21" x2="16" y2="21"/>
              <line x1="12" y1="17" x2="12" y2="21"/>
            </svg>
          </div>
          <div class="brand-text">
            <div class="brand-name">DCIA</div>
            <div class="brand-sub">Orange Tunisie</div>
          </div>
        </div>

        <div class="sidebar-section">
          <div class="section-label">Mode</div>
          <div class="mode-list">
            <button *ngFor="let m of modes" class="mode-btn"
                    [class.active]="currentMode() === m.key"
                    (click)="setMode(m.key)">
              <span class="mode-dot" [style.background]="m.color"></span>
              {{ m.label }}
            </button>
          </div>
        </div>

        <div class="sidebar-section">
          <div class="section-label">Actions rapides</div>
          <button class="quick-btn" (click)="openPlacement()">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
            </svg>
            Placer un serveur
          </button>
          <button class="quick-btn" (click)="sendQuick('Combien de U libres reste-t-il en moyenne dans les racks ?')">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
            </svg>
            Capacité restante
          </button>
          <button class="quick-btn" (click)="sendQuick('Quels racks ont le taux d occupation le plus élevé ?')">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M18 20V10M12 20V4M6 20v-6"/>
            </svg>
            Racks saturés
          </button>
          <button class="quick-btn" (click)="sendQuick('Fais une prédiction de saturation des racks pour les 6 prochains mois.')">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="10"/>
              <polyline points="12 6 12 12 16 14"/>
            </svg>
            Prédiction saturation
          </button>
        </div>

        <div class="sidebar-footer">
          <button class="clear-btn" (click)="clearHistory()">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/>
            </svg>
            Nouvelle conversation
          </button>
        </div>
      </aside>

      <!-- ── MAIN CHAT AREA ── -->
      <main class="chat-main">

        <div class="topbar">
          <div class="topbar-left">
            <div class="status-dot"></div>
            <span class="topbar-title">Assistant IA</span>
            <div class="mode-chip">{{ getModeLabel(currentMode()) }}</div>
          </div>
          <div class="topbar-right">
            <span class="model-tag">Ollama · Llama 3</span>
          </div>
        </div>

        <div class="messages-area" #scrollArea>
          <div class="messages-inner">
            <app-message-bubble
              *ngFor="let m of messages(); trackBy: trackMsg"
              [msg]="m" />
          </div>
        </div>

        <div class="input-area">
          <div class="input-box">
            <button class="attach-btn" title="Placer un serveur" (click)="openPlacement()">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <rect x="2" y="3" width="20" height="14" rx="2"/>
                <line x1="8" y1="21" x2="16" y2="21"/>
                <line x1="12" y1="17" x2="12" y2="21"/>
              </svg>
            </button>
            <textarea
              [(ngModel)]="inputText"
              (keydown.enter)="onEnter($event)"
              placeholder="Posez votre question sur le data center..."
              rows="1"
              class="chat-input"
              [disabled]="loading()">
            </textarea>
            <button class="send-btn" (click)="send()" [disabled]="!inputText.trim() || loading()">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                <path d="M22 2L11 13"/><polygon points="22,2 15,22 11,13 2,9"/>
              </svg>
            </button>
          </div>
          <div class="input-hint">Entrée pour envoyer · Maj+Entrée pour nouvelle ligne</div>
        </div>
      </main>
    </div>

    <app-placement-form *ngIf="showPlacementForm()"
      (submitted)="onPlacementSubmit($event)"
      (cancelled)="closePlacement()" />
  `,
  styles: [`
    :host {
      --orange: #ff7f00;
      --green: #00a366;
      --bg-main: #f6f6f4;
      --bg-surface: #ffffff;
      --bg-card: #f9f9f7;
      --bg-hover: #f0f0ee;
      --border: rgba(0,0,0,0.09);
      --text-primary: #111;
      --text-secondary: #444;
      --text-muted: #888;
      display: flex;
  flex: 1;
  min-height: 0;
  overflow: hidden;
    }
    @media (prefers-color-scheme: dark) {
      :host {
        --bg-main: #141414;
        --bg-surface: #1c1c1c;
        --bg-card: #222;
        --bg-hover: #2a2a2a;
        --border: rgba(255,255,255,0.09);
        --text-primary: #f0f0f0;
        --text-secondary: #aaa;
        --text-muted: #666;
      }
    }
    .shell {  display: flex;
  height: 100%;
  width: 100%; background: var(--bg-main); font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; }
    .sidebar { width: 240px; flex-shrink: 0; background: var(--bg-surface); border-right: 1px solid var(--border); display: flex; flex-direction: column; }
    .brand { display: flex; align-items: center; gap: 10px; padding: 20px 16px; border-bottom: 1px solid var(--border); }
    .brand-logo { width: 36px; height: 36px; border-radius: 10px; background: linear-gradient(135deg, #ff7f00, #ff9f40); color: #fff; display: flex; align-items: center; justify-content: center; }
    .brand-name { font-weight: 800; font-size: 15px; color: var(--text-primary); letter-spacing: -0.3px; }
    .brand-sub { font-size: 11px; color: var(--text-muted); }
    .sidebar-section { padding: 16px; border-bottom: 1px solid var(--border); }
    .section-label { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; color: var(--text-muted); margin-bottom: 8px; }
    .mode-list { display: flex; flex-direction: column; gap: 2px; }
    .mode-btn { display: flex; align-items: center; gap: 8px; padding: 7px 10px; border-radius: 8px; border: none; background: none; color: var(--text-secondary); font-size: 13px; cursor: pointer; text-align: left; transition: all 0.12s; }
    .mode-btn:hover { background: var(--bg-hover); }
    .mode-btn.active { background: var(--bg-hover); color: var(--text-primary); font-weight: 600; }
    .mode-dot { width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0; }
    .quick-btn { display: flex; align-items: center; gap: 8px; width: 100%; padding: 7px 10px; border-radius: 8px; border: none; background: none; color: var(--text-secondary); font-size: 12px; cursor: pointer; text-align: left; margin-bottom: 2px; transition: all 0.12s; }
    .quick-btn:hover { background: var(--bg-hover); color: var(--text-primary); }
    .sidebar-footer { margin-top: auto; padding: 14px 16px; border-top: 1px solid var(--border); }
    .clear-btn { display: flex; align-items: center; gap: 7px; background: none; border: 1px solid var(--border); border-radius: 8px; padding: 7px 12px; color: var(--text-muted); font-size: 12px; cursor: pointer; width: 100%; }
    .clear-btn:hover { background: var(--bg-hover); }
    .chat-main { flex: 1; display: flex; flex-direction: column; overflow: hidden; }
    .topbar { display: flex; align-items: center; justify-content: space-between; padding: 12px 20px; border-bottom: 1px solid var(--border); background: var(--bg-surface); }
    .topbar-left { display: flex; align-items: center; gap: 10px; }
    .status-dot { width: 8px; height: 8px; border-radius: 50%; background: #00a366; box-shadow: 0 0 0 2px rgba(0,163,102,0.2); }
    .topbar-title { font-weight: 700; font-size: 14px; color: var(--text-primary); }
    .mode-chip { font-size: 11px; font-weight: 600; padding: 2px 8px; border-radius: 20px; background: rgba(255,127,0,0.1); color: #ff7f00; }
    .model-tag { font-size: 11px; color: var(--text-muted); }
    .messages-area { flex: 1; overflow-y: auto; padding: 24px 20px; scroll-behavior: smooth; }
    .messages-inner { max-width: 780px; margin: 0 auto; }
    .input-area { padding: 16px 20px; border-top: 1px solid var(--border); background: var(--bg-surface); }
    .input-box { display: flex; align-items: flex-end; gap: 8px; background: var(--bg-card); border: 1px solid var(--border); border-radius: 14px; padding: 8px 10px; max-width: 780px; margin: 0 auto; transition: border-color 0.15s; }
    .input-box:focus-within { border-color: rgba(255,127,0,0.4); }
    .attach-btn, .send-btn { flex-shrink: 0; width: 32px; height: 32px; border-radius: 8px; border: none; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: all 0.12s; }
    .attach-btn { background: none; color: var(--text-muted); }
    .attach-btn:hover { background: var(--bg-hover); color: var(--text-secondary); }
    .send-btn { background: #ff7f00; color: #fff; }
    .send-btn:hover { background: #e07000; }
    .send-btn:disabled { background: var(--border); color: var(--text-muted); cursor: not-allowed; }
    .chat-input { flex: 1; border: none; background: none; outline: none; resize: none; font-size: 14px; color: var(--text-primary); line-height: 1.5; max-height: 120px; padding: 4px 0; font-family: inherit; }
    .chat-input::placeholder { color: var(--text-muted); }
    .input-hint { text-align: center; font-size: 11px; color: var(--text-muted); margin-top: 8px; }
  `]
})
export class ChatShellComponent implements AfterViewChecked {
  @ViewChild('scrollArea') scrollArea!: ElementRef;

  readonly state = inject(ChatStateService);

  readonly messages = this.state.messages;
  readonly loading = this.state.loading;
  readonly currentMode = this.state.mode;
  readonly showPlacementForm = this.state.showPlacementForm;

  inputText = '';

  modes = [
    { key: 'GENERAL' as ChatMode, label: 'Général', color: '#00a366' },
    { key: 'PLACEMENT' as ChatMode, label: 'Placement', color: '#ff7f00' },
    { key: 'PREDICTION' as ChatMode, label: 'Prédiction', color: '#0066cc' },
    { key: 'DIAGNOSTIC' as ChatMode, label: 'Diagnostic', color: '#cc3300' },
  ];

  ngAfterViewChecked() {
    try {
      const el = this.scrollArea.nativeElement;
      el.scrollTop = el.scrollHeight;
    } catch {}
  }

  trackMsg(_: number, m: any) { return m.id; }
  setMode(mode: ChatMode) { this.state.setMode(mode); }
  getModeLabel(mode: ChatMode) { return this.modes.find(m => m.key === mode)?.label ?? mode; }

  send() {
    if (!this.inputText.trim() || this.loading()) return;
    this.state.sendUserMessage(this.inputText.trim());
    this.inputText = '';
  }

  sendQuick(text: string) { this.state.sendUserMessage(text); }

  onEnter(event: Event) {
    if (!(event as KeyboardEvent).shiftKey) {
      event.preventDefault();
      this.send();
    }
  }

  openPlacement() { this.state.togglePlacementForm(true); }
  closePlacement() { this.state.togglePlacementForm(false); }
  onPlacementSubmit(req: PlacementRequest) { this.state.submitPlacementRequest(req); }
  clearHistory() { this.state.clearHistory(); }
}
