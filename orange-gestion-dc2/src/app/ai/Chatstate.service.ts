import { Injectable, signal, computed } from '@angular/core';
import { ChatMessage, ChatMode, PlacementRequest, PlacementResponse } from './Chat.models';
import { ChatApiService } from './Chatapi.service';

@Injectable({ providedIn: 'root' })
export class ChatStateService {

  readonly messages = signal<ChatMessage[]>([]);
  readonly loading = signal(false);
  readonly mode = signal<ChatMode>('GENERAL');
  readonly showPlacementForm = signal(false);

  constructor(private api: ChatApiService) {
    this.addWelcomeMessage();
  }

  private addWelcomeMessage() {
    this.addMessage({
      id: 'welcome',
      role: 'assistant',
      content: `Bonjour ! Je suis **DCIA** — Data Center Intelligence Assistant d'Orange Tunisie.

Je peux vous aider à :
- Répondre à vos questions sur l'infrastructure data center
- **Recommander un emplacement optimal** pour un nouveau serveur
- Analyser des tendances et faire des prédictions
- Diagnostiquer des problèmes de capacité

Comment puis-je vous aider ?`,
      timestamp: new Date()
    });
  }

  addMessage(msg: ChatMessage) {
    this.messages.update(msgs => [...msgs, msg]);
  }

  private updateLastAssistantMessage(partial: Partial<ChatMessage>) {
    this.messages.update(msgs => {
      const copy = [...msgs];
      const lastIdx = copy.map(m => m.role).lastIndexOf('assistant');
      if (lastIdx >= 0) copy[lastIdx] = { ...copy[lastIdx], ...partial };
      return copy;
    });
  }

  setMode(mode: ChatMode) {
    this.mode.set(mode);
  }

  togglePlacementForm(show: boolean) {
    this.showPlacementForm.set(show);
  }

  sendUserMessage(text: string) {
    if (!text.trim() || this.loading()) return;

    const lower = text.toLowerCase();
    if (lower.includes('placer') || lower.includes('installer') || lower.includes('emplacement')) {
      this.mode.set('PLACEMENT');
    } else if (lower.includes('prédiction') || lower.includes('tendance') || lower.includes('prévoir')) {
      this.mode.set('PREDICTION');
    } else if (lower.includes('problème') || lower.includes('diagnostic') || lower.includes('erreur')) {
      this.mode.set('DIAGNOSTIC');
    }

    this.addMessage({ id: crypto.randomUUID(), role: 'user', content: text, timestamp: new Date() });
    this.addMessage({ id: crypto.randomUUID(), role: 'assistant', content: '', timestamp: new Date(), isStreaming: true });
    this.loading.set(true);

    this.api.sendChat({ question: text, mode: this.mode() }).subscribe({
      next: (res) => {
        this.updateLastAssistantMessage({ content: res.response, isStreaming: false });
        this.loading.set(false);
      },
      error: (err) => {
        this.updateLastAssistantMessage({ content: `Erreur : *${err.message}*`, isStreaming: false });
        this.loading.set(false);
      }
    });
  }

  submitPlacementRequest(req: PlacementRequest) {
    this.showPlacementForm.set(false);
    this.loading.set(true);

    const summary = `Recommandation d'emplacement pour **${req.nomServeur}** (${req.dimensionU}U, ${req.alimentation}, ${req.consommationKW} kW)`;
    this.addMessage({ id: crypto.randomUUID(), role: 'user', content: summary, timestamp: new Date() });
    this.addMessage({ id: crypto.randomUUID(), role: 'assistant', content: '', timestamp: new Date(), isStreaming: true });

    this.api.requestPlacement(req).subscribe({
      next: (result: PlacementResponse) => {
        const positions = result.positionsU?.map(u => `U${u}`).join(', ') ?? '-';
        const content = `✅ **Emplacement recommandé : ${result.nomRack}**

📍 **Localisation complète**
- **Data Center :** ${result.nomDC ?? '-'}
- **Salle :** ${result.nomSalle ?? '-'}
- **Rangée :** ${result.nomRangee ?? '-'}
- **Rack :** ${result.nomRack} (n°${result.numeroRack ?? '-'})
- **Positions U :** ${positions}
- **Alimentation :** ${result.alimentation ?? '-'}
- **Consommation rack :** ${result.consommationRackActuelleKW ?? '-'} kW

💡 ${result.raisonPrincipale}`;

        this.updateLastAssistantMessage({ content, isStreaming: false, placementResult: result });
        this.loading.set(false);
      },
      error: (err) => {
        this.updateLastAssistantMessage({ content: `Impossible de calculer un emplacement : *${err.message}*`, isStreaming: false });
        this.loading.set(false);
      }
    });
  }

  clearHistory() {
    this.messages.set([]);
    this.addWelcomeMessage();
  }
}
