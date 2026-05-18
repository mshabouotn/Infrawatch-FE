import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ChatMessage } from './Chat.models';
import { PlacementResultComponent } from './Placementresult.component';

@Component({
  selector: 'app-message-bubble',
  standalone: true,
  imports: [CommonModule, PlacementResultComponent],
  template: `
    <div class="msg-row" [class.user-row]="msg.role === 'user'" [class.ai-row]="msg.role === 'assistant'">

      <!-- Avatar IA -->
      <div *ngIf="msg.role === 'assistant'" class="avatar ai-avatar">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="12" cy="12" r="3"/>
          <path d="M12 1v4M12 19v4M4.22 4.22l2.83 2.83M16.95 16.95l2.83 2.83M1 12h4M19 12h4M4.22 19.78l2.83-2.83M16.95 7.05l2.83-2.83"/>
        </svg>
      </div>

      <!-- Bubble -->
      <div class="bubble-wrap">
        <div class="bubble" [class.user-bubble]="msg.role === 'user'" [class.ai-bubble]="msg.role === 'assistant'">

          <!-- Typing indicator -->
          <div *ngIf="msg.isStreaming" class="typing-dots">
            <span></span><span></span><span></span>
          </div>

          <!-- Content -->
          <div *ngIf="!msg.isStreaming && msg.content" class="msg-content"
               [innerHTML]="formatContent(msg.content)">
          </div>

          <!-- Placement result card -->
          <app-placement-result *ngIf="msg.placementResult" [result]="msg.placementResult" />
        </div>

        <div class="msg-time">
  {{ msg.isStreaming ? 'En cours...' : (msg.timestamp | date:'HH:mm') }}
</div>
      </div>

      <!-- Avatar user -->
      <div *ngIf="msg.role === 'user'" class="avatar user-avatar">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
          <circle cx="12" cy="7" r="4"/>
        </svg>
      </div>
    </div>
  `,
  styles: [`
    .msg-row {
      display: flex; align-items: flex-end; gap: 8px;
      margin-bottom: 16px;
      animation: msgIn 0.18s ease;
    }
    @keyframes msgIn { from { opacity:0; transform:translateY(6px) } to { opacity:1; transform:none } }
    .user-row { flex-direction: row-reverse; }
    .avatar {
      width: 30px; height: 30px; border-radius: 50%; flex-shrink: 0;
      display: flex; align-items: center; justify-content: center;
    }
    .ai-avatar { background: rgba(0,163,102,0.12); color: #00a366; }
    .user-avatar { background: rgba(255,127,0,0.12); color: #ff7f00; }
    .bubble-wrap { max-width: 75%; display: flex; flex-direction: column; gap: 3px; }
    .user-row .bubble-wrap { align-items: flex-end; }
    .bubble {
      padding: 11px 15px; border-radius: 16px; font-size: 14px; line-height: 1.6;
    }
    .ai-bubble {
      background: var(--bg-card); border: 1px solid var(--border);
      color: var(--text-primary); border-bottom-left-radius: 4px;
    }
    .user-bubble {
      background: #ff7f00; color: #fff;
      border-bottom-right-radius: 4px;
    }
    .msg-time { font-size: 10px; color: var(--text-muted); padding: 0 4px; }
    .typing-dots { display: flex; gap: 4px; padding: 2px 0; }
    .typing-dots span {
      width: 7px; height: 7px; border-radius: 50%; background: var(--text-muted);
      animation: bounce 1.2s infinite;
    }
    .typing-dots span:nth-child(2) { animation-delay: 0.2s; }
    .typing-dots span:nth-child(3) { animation-delay: 0.4s; }
    @keyframes bounce { 0%,60%,100% { transform:translateY(0) } 30% { transform:translateY(-5px) } }
    .msg-content :deep(strong) { font-weight: 700; }
    .msg-content :deep(em) { font-style: italic; }
    .msg-content :deep(ul) { margin: 6px 0 6px 18px; }
    .msg-content :deep(li) { margin-bottom: 3px; }
    .msg-content :deep(code) {
      background: rgba(0,0,0,0.06); border-radius: 4px; padding: 1px 5px;
      font-family: monospace; font-size: 12px;
    }
  `]
})
export class MessageBubbleComponent {
  @Input() msg!: ChatMessage;



  formatContent(text: string): string {
    return text
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      .replace(/`(.*?)`/g, '<code>$1</code>')
      .replace(/^• (.+)$/gm, '<li>$1</li>')
      .replace(/(<li>.*<\/li>)/gs, '<ul>$1</ul>')
      .replace(/\n/g, '<br>');
  }
}
