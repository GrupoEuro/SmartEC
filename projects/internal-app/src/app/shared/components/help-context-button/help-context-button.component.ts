import { Component, Input, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';

@Component({
    selector: 'app-help-context-button',
    standalone: true,
    imports: [CommonModule],
    template: `
    <button (click)="navigateToHelp()" 
            class="help-btn" 
            [title]="tooltip || 'Ver Guía de Procedimientos'">
      <span class="icon">?</span>
      <span class="label" *ngIf="showLabel">Ayuda</span>
    </button>
  `,
    styles: [`
    .help-btn {
      display: flex;
      align-items: center;
      gap: 0.4rem;
      background: rgba(56, 189, 248, 0.1);
      border: 1px solid rgba(56, 189, 248, 0.3);
      color: #38bdf8;
      padding: 0.35rem 0.75rem;
      border-radius: 999px;
      cursor: pointer;
      transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
      font-weight: 600;
      font-size: 0.85rem;
    }

    .help-btn:hover {
      background: rgba(56, 189, 248, 0.2);
      border-color: rgba(56, 189, 248, 0.5);
      color: #7dd3fc;
      transform: translateY(-1px);
      box-shadow: 0 4px 12px rgba(56, 189, 248, 0.2);
    }

    .icon {
      font-weight: 800;
      font-size: 0.95rem;
    }
  `]
})
export class HelpContextButtonComponent {
    @Input() topicId!: string;
    @Input() tooltip?: string;
    @Input() showLabel = true;

    private router = inject(Router);

    navigateToHelp() {
        this.router.navigate(['/help/topic', this.topicId]);
    }
}
