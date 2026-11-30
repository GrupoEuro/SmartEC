import { Component, inject, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterModule, Router } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { HelpContentService, HelpTopic } from '../services/help-content.service';
import { VisualWorkflowComponent } from '../components/visual-workflow/visual-workflow.component';
import { HelpHeaderComponent } from '../components/help-header/help-header.component';
import { FeedbackWidgetComponent } from '../components/feedback-widget/feedback-widget.component';
import { SafeHtmlPipe } from '../../../shared/pipes/safe-html.pipe';
import { switchMap, of } from 'rxjs';
import { TourService } from '../../../core/services/tour.service';

@Component({
  selector: 'app-topic-detail',
  standalone: true,
  imports: [CommonModule, RouterModule, VisualWorkflowComponent, HelpHeaderComponent, FeedbackWidgetComponent, SafeHtmlPipe],
  template: `
    <div class="topic-page-container">
      <app-help-header></app-help-header>

      <div class="topic-detail-container">
        <div class="content-wrapper">
          
          <div *ngIf="topic()" class="topic-body">
            
            <!-- Breadcrumbs / Top Navigation Bar -->
            <div class="top-bar">
               <a routerLink="/help" class="back-link">
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                  </svg>
                  <span>Volver al Centro de Ayuda</span>
               </a>

               <div class="meta-badges">
                  <span *ngIf="topic()!.estimatedReadTime" class="read-pill">
                     ⏱️ {{ topic()!.estimatedReadTime }}
                  </span>
                  <button *ngIf="topic()!.tourId" class="btn-tour" (click)="startTour(topic()!.tourId!)">
                      <span class="icon">🚀</span>
                      <span>Iniciar Recorrido Interactivo</span>
                  </button>
               </div>
            </div>

            <!-- Topic Header -->
            <header class="topic-header">
              <div class="header-badges">
                 <span class="category-pill">{{ topic()!.moduleNumber || topic()!.categoryLabel }}</span>
                 <span *ngIf="topic()!.moduleNumber" class="area-pill">{{ topic()!.categoryLabel }}</span>
              </div>
              <h1>{{ topic()!.title }}</h1>
              <p class="lead-description">{{ topic()!.description }}</p>
            </header>

            <!-- Visual Workflow Section -->
            <div *ngIf="topic()!.workflowDefinition" class="section-wrapper workflow-section">
              <div class="section-header">
                <span class="section-icon">
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
                    <path d="M9 2a1 1 0 000 2h2a1 1 0 100-2H9z" />
                    <path fill-rule="evenodd" d="M4 5a2 2 0 012-2 3 3 0 003 3h2a3 3 0 003-3 2 2 0 012 2v11a2 2 0 01-2 2H6a2 2 0 01-2-2V5zm3 4a1 1 0 000 2h.01a1 1 0 100-2H7zm3 0a1 1 0 000 2h3a1 1 0 100-2h-3zm-3 4a1 1 0 100 2h.01a1 1 0 100-2H7zm3 0a1 1 0 100 2h3a1 1 0 100-2h-3z" clip-rule="evenodd" />
                  </svg>
                </span>
                <div>
                   <h2 class="section-title">Diagrama de Proceso Operativo</h2>
                   <p class="section-subtitle">Flujo visual secuencial de estados y decisiones.</p>
                </div>
              </div>
              
              <div class="workflow-frame">
                 <app-visual-workflow [definition]="topic()!.workflowDefinition!"></app-visual-workflow>
              </div>
            </div>

            <!-- Documentation Content -->
            <article class="prose-content" (click)="onContentClick($event)">
              <div [innerHTML]="topic()!.content | safeHtml"></div>
            </article>

            <!-- Tags Footer -->
            <div *ngIf="topic()!.tags?.length" class="tags-row">
               <span class="tags-label">Etiquetas operativas:</span>
               <span *ngFor="let tag of topic()!.tags" class="tag-chip">#{{ tag }}</span>
            </div>

            <!-- Sequential Navigation (Anterior / Siguiente) -->
            <nav *ngIf="adjacentTopics().prev || adjacentTopics().next" class="topic-navigation">
              <a *ngIf="adjacentTopics().prev as prev" [routerLink]="['/help/topic', prev.id]" class="nav-card prev-card">
                <span class="nav-dir">
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
                  </svg>
                  Procedimiento Anterior
                </span>
                <span class="nav-title">{{ prev.moduleNumber ? prev.moduleNumber + ': ' : '' }}{{ prev.title }}</span>
              </a>
              <div *ngIf="!adjacentTopics().prev" class="nav-spacer"></div>

              <a *ngIf="adjacentTopics().next as next" [routerLink]="['/help/topic', next.id]" class="nav-card next-card">
                <span class="nav-dir">
                  Procedimiento Siguiente
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
                  </svg>
                </span>
                <span class="nav-title">{{ next.moduleNumber ? next.moduleNumber + ': ' : '' }}{{ next.title }}</span>
              </a>
            </nav>

            <!-- Feedback Widget in Spanish -->
            <app-feedback-widget (feedback)="onFeedback($event)"></app-feedback-widget>

          </div>

          <!-- Not Found State -->
          <div *ngIf="!topic()" class="not-found">
            <div class="emoji-circle">🤔</div>
            <h3>Procedimiento No Encontrado</h3>
            <p>La guía operativa que estás buscando no existe o fue reubicada.</p>
            <a routerLink="/help" class="btn-primary">Volver al Centro de Ayuda</a>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    :host {
      display: block;
      background-color: #0b1120;
      background-image: radial-gradient(circle at 50% 0%, rgba(30, 58, 138, 0.2) 0%, rgba(11, 17, 32, 1) 75%);
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      min-height: 100vh;
      color: #e2e8f0;
    }

    .topic-page-container {
      width: 100%;
    }

    .topic-detail-container {
      width: 100%;
      min-height: 100vh;
      padding: 2rem 1.5rem 5rem 1.5rem;
    }

    .content-wrapper {
      max-width: 980px;
      margin: 0 auto;
    }

    .top-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 2rem;
      flex-wrap: wrap;
      gap: 1rem;
    }

    .back-link {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      color: #38bdf8;
      text-decoration: none;
      font-size: 0.85rem;
      font-weight: 600;
      transition: all 0.2s;
      padding: 0.4rem 0.8rem;
      border-radius: 8px;
      background: rgba(56, 189, 248, 0.08);
      border: 1px solid rgba(56, 189, 248, 0.2);
    }

    .back-link:hover {
      background: rgba(56, 189, 248, 0.15);
      color: #7dd3fc;
      transform: translateX(-2px);
    }

    .meta-badges {
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }

    .read-pill {
      font-size: 0.75rem;
      color: #94a3b8;
      background: rgba(255, 255, 255, 0.05);
      padding: 0.3rem 0.7rem;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.08);
    }

    .btn-tour {
      display: flex;
      align-items: center;
      gap: 0.45rem;
      background: linear-gradient(135deg, rgba(37, 99, 235, 0.2) 0%, rgba(99, 102, 241, 0.3) 100%);
      border: 1px solid rgba(99, 102, 241, 0.4);
      color: #a5b4fc;
      padding: 0.4rem 0.9rem;
      border-radius: 999px;
      font-size: 0.8rem;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.2s;
    }

    .btn-tour:hover {
      background: linear-gradient(135deg, rgba(37, 99, 235, 0.4) 0%, rgba(99, 102, 241, 0.5) 100%);
      color: #ffffff;
      box-shadow: 0 0 15px rgba(99, 102, 241, 0.3);
    }

    /* Topic Header */
    .topic-header {
      margin-bottom: 2.5rem;
      padding-bottom: 2rem;
      border-bottom: 1px solid rgba(148, 163, 184, 0.12);
    }

    .header-badges {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      margin-bottom: 1rem;
    }

    .category-pill {
      font-size: 0.72rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      padding: 0.25rem 0.7rem;
      border-radius: 6px;
      background: rgba(56, 189, 248, 0.15);
      color: #38bdf8;
      border: 1px solid rgba(56, 189, 248, 0.3);
    }

    .area-pill {
      font-size: 0.72rem;
      font-weight: 600;
      color: #94a3b8;
      background: rgba(255, 255, 255, 0.05);
      padding: 0.25rem 0.65rem;
      border-radius: 6px;
      border: 1px solid rgba(255, 255, 255, 0.08);
    }

    .topic-header h1 {
      font-size: 2.25rem;
      font-weight: 800;
      color: #f8fafc;
      margin: 0 0 0.85rem 0;
      line-height: 1.25;
      letter-spacing: -0.02em;
    }

    .lead-description {
      font-size: 1.15rem;
      color: #94a3b8;
      line-height: 1.6;
      margin: 0;
    }

    /* Section Wrapper */
    .section-wrapper {
      background: rgba(15, 23, 42, 0.6);
      border: 1px solid rgba(148, 163, 184, 0.15);
      border-radius: 16px;
      padding: 1.5rem;
      margin-bottom: 2.5rem;
      backdrop-filter: blur(12px);
    }

    .section-header {
      display: flex;
      align-items: flex-start;
      gap: 0.75rem;
      margin-bottom: 1.25rem;
    }

    .section-icon {
      color: #38bdf8;
      background: rgba(56, 189, 248, 0.12);
      border-radius: 8px;
      padding: 0.4rem;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .section-title {
      font-size: 1.15rem;
      font-weight: 700;
      color: #f1f5f9;
      margin: 0;
    }

    .section-subtitle {
      font-size: 0.82rem;
      color: #64748b;
      margin: 0.2rem 0 0 0;
    }

    .workflow-frame {
      border-radius: 10px;
      overflow: hidden;
    }

    /* Prose Content Styling (Markdown / HTML) */
    .prose-content {
      color: #cbd5e1;
      font-size: 1rem;
      line-height: 1.7;
    }

    ::ng-deep .prose-content h2 {
      font-size: 1.4rem;
      font-weight: 700;
      color: #f1f5f9;
      margin: 2.25rem 0 1rem 0;
      padding-bottom: 0.5rem;
      border-bottom: 1px solid rgba(148, 163, 184, 0.12);
    }

    ::ng-deep .prose-content h3 {
      font-size: 1.15rem;
      font-weight: 700;
      color: #e2e8f0;
      margin: 1.5rem 0 0.75rem 0;
    }

    ::ng-deep .prose-content p {
      margin-bottom: 1.25rem;
    }

    ::ng-deep .prose-content code {
      background: rgba(255, 255, 255, 0.08);
      color: #38bdf8;
      padding: 0.2rem 0.4rem;
      border-radius: 4px;
      font-size: 0.88em;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    }

    ::ng-deep .prose-content .glass-alert {
      padding: 1.1rem 1.25rem;
      border-radius: 12px;
      margin: 1.5rem 0;
      border: 1px solid transparent;
      font-size: 0.92rem;
      line-height: 1.55;
    }

    ::ng-deep .prose-content .glass-alert.info {
      background: rgba(37, 99, 235, 0.12);
      border-color: rgba(56, 189, 248, 0.3);
      color: #bae6fd;
    }

    ::ng-deep .prose-content .glass-alert.warning {
      background: rgba(245, 158, 11, 0.12);
      border-color: rgba(245, 158, 11, 0.35);
      color: #fef3c7;
    }

    ::ng-deep .prose-content .manual-table {
      width: 100%;
      border-collapse: separate;
      border-spacing: 0;
      margin: 1.5rem 0;
      border: 1px solid rgba(148, 163, 184, 0.15);
      border-radius: 12px;
      overflow: hidden;
      font-size: 0.875rem;
    }

    ::ng-deep .prose-content .manual-table th {
      background: rgba(30, 41, 59, 0.8);
      color: #f1f5f9;
      font-weight: 700;
      text-align: left;
      padding: 0.85rem 1rem;
      border-bottom: 1px solid rgba(148, 163, 184, 0.15);
    }

    ::ng-deep .prose-content .manual-table td {
      padding: 0.85rem 1rem;
      border-bottom: 1px solid rgba(148, 163, 184, 0.08);
      color: #cbd5e1;
    }

    ::ng-deep .prose-content .manual-table tr:last-child td {
      border-bottom: none;
    }

    ::ng-deep .prose-content .step-list {
      padding-left: 1.25rem;
      margin: 1.25rem 0;
    }

    ::ng-deep .prose-content .step-list li {
      margin-bottom: 0.75rem;
      padding-left: 0.35rem;
    }

    ::ng-deep .prose-content .bullet-list {
      padding-left: 1.25rem;
      margin: 1.25rem 0;
    }

    ::ng-deep .prose-content .bullet-list li {
      margin-bottom: 0.5rem;
    }

    ::ng-deep .prose-content .module-index-grid,
    ::ng-deep .prose-content .metric-definition-grid,
    ::ng-deep .prose-content .payment-methods-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
      gap: 1rem;
      margin: 1.5rem 0;
    }

    ::ng-deep .prose-content .index-card,
    ::ng-deep .prose-content .metric-box,
    ::ng-deep .prose-content .payment-box {
      background: rgba(30, 41, 59, 0.45);
      border: 1px solid rgba(148, 163, 184, 0.12);
      border-radius: 12px;
      padding: 1.25rem;
    }

    ::ng-deep .prose-content .metric-box.highlight {
      border-color: rgba(56, 189, 248, 0.4);
      background: rgba(56, 189, 248, 0.08);
    }

    ::ng-deep .prose-content .metric-box h4,
    ::ng-deep .prose-content .payment-box h4,
    ::ng-deep .prose-content .index-card h3 {
      font-size: 1rem;
      font-weight: 700;
      color: #38bdf8;
      margin: 0 0 0.5rem 0;
    }

    /* Modern Screenshot / Visual Mockup Frame */
    ::ng-deep .prose-content .screenshot-frame {
      margin: 1.75rem 0;
      border-radius: 14px;
      overflow: hidden;
      border: 1px solid rgba(148, 163, 184, 0.2);
      background: rgba(15, 23, 42, 0.9);
      box-shadow: 0 16px 36px -10px rgba(0, 0, 0, 0.6);
    }

    ::ng-deep .prose-content .screenshot-bar {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 10px 14px;
      background: rgba(30, 41, 59, 0.85);
      border-bottom: 1px solid rgba(148, 163, 184, 0.15);
    }

    ::ng-deep .prose-content .screenshot-dot {
      width: 10px;
      height: 10px;
      border-radius: 50%;
    }

    ::ng-deep .prose-content .screenshot-dot.red { background: #ef4444; }
    ::ng-deep .prose-content .screenshot-dot.yellow { background: #f59e0b; }
    ::ng-deep .prose-content .screenshot-dot.green { background: #10b981; }

    ::ng-deep .prose-content .screenshot-title {
      margin-left: 8px;
      font-size: 0.76rem;
      color: #94a3b8;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    }

    ::ng-deep .prose-content .screenshot-img {
      width: 100%;
      height: auto;
      display: block;
      border: none;
    }

    ::ng-deep .prose-content .screenshot-caption {
      padding: 8px 14px;
      font-size: 0.8rem;
      color: #94a3b8;
      background: rgba(15, 23, 42, 0.95);
      border-top: 1px solid rgba(148, 163, 184, 0.1);
      text-align: center;
    }

    ::ng-deep .prose-content .screenshot-caption strong {
      color: #38bdf8;
    }

    .tags-row {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin-top: 2.5rem;
      padding-top: 1.5rem;
      border-top: 1px solid rgba(148, 163, 184, 0.1);
    }

    .tags-label {
      font-size: 0.78rem;
      color: #64748b;
      font-weight: 600;
    }

    .tag-chip {
      font-size: 0.75rem;
      color: #94a3b8;
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid rgba(255, 255, 255, 0.08);
      padding: 0.2rem 0.6rem;
      border-radius: 6px;
    }

    /* Topic Sequential Navigation */
    .topic-navigation {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1.25rem;
      margin-top: 3rem;
      padding-top: 2rem;
      border-top: 1px solid rgba(148, 163, 184, 0.12);
    }

    @media (max-width: 640px) {
      .topic-navigation {
        grid-template-columns: 1fr;
      }
    }

    .nav-card {
      display: flex;
      flex-direction: column;
      gap: 0.45rem;
      padding: 1.25rem 1.4rem;
      background: rgba(30, 41, 59, 0.5);
      border: 1px solid rgba(148, 163, 184, 0.15);
      border-radius: 14px;
      text-decoration: none;
      transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
    }

    .nav-card:hover {
      background: rgba(56, 189, 248, 0.1);
      border-color: rgba(56, 189, 248, 0.4);
      transform: translateY(-2px);
      box-shadow: 0 10px 28px -8px rgba(0, 0, 0, 0.5);
    }

    .prev-card {
      align-items: flex-start;
      text-align: left;
    }

    .next-card {
      align-items: flex-end;
      text-align: right;
    }

    .nav-spacer {
      display: block;
    }

    .nav-dir {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      font-size: 0.74rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.07em;
      color: #38bdf8;
    }

    .nav-title {
      font-size: 0.95rem;
      font-weight: 600;
      color: #f1f5f9;
      line-height: 1.4;
    }

    /* Index Card & Interactive Navigation Styles for Manual Maestro */
    ::ng-deep .prose-content .module-nav-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(290px, 1fr));
      gap: 0.85rem;
      margin-top: 1rem;
    }

    ::ng-deep .prose-content .module-nav-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      padding: 0.9rem 1.1rem;
      background: rgba(15, 23, 42, 0.7);
      border: 1px solid rgba(148, 163, 184, 0.15);
      border-radius: 12px;
      text-decoration: none;
      color: inherit;
      transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
      cursor: pointer;
    }

    ::ng-deep .prose-content .module-nav-item:hover {
      background: rgba(56, 189, 248, 0.12);
      border-color: rgba(56, 189, 248, 0.4);
      transform: translateX(4px);
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.3);
    }

    ::ng-deep .prose-content .mod-pill {
      font-size: 0.72rem;
      font-weight: 700;
      color: #38bdf8;
      background: rgba(56, 189, 248, 0.15);
      border: 1px solid rgba(56, 189, 248, 0.3);
      padding: 0.2rem 0.55rem;
      border-radius: 6px;
      white-space: nowrap;
    }

    ::ng-deep .prose-content .mod-info {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 0.2rem;
    }

    ::ng-deep .prose-content .mod-title {
      font-size: 0.9rem;
      font-weight: 600;
      color: #f1f5f9;
      line-height: 1.35;
    }

    ::ng-deep .prose-content .mod-desc {
      font-size: 0.78rem;
      color: #94a3b8;
      line-height: 1.4;
    }

    ::ng-deep .prose-content .mod-arrow {
      font-size: 1.1rem;
      color: #38bdf8;
      transition: transform 0.2s;
    }

    ::ng-deep .prose-content .module-nav-item:hover .mod-arrow {
      transform: translateX(3px);
    }

    /* Not Found */
    .not-found {
      text-align: center;
      padding: 5rem 1rem;
      background: rgba(15, 23, 42, 0.5);
      border: 1px dashed rgba(148, 163, 184, 0.2);
      border-radius: 16px;
    }

    .emoji-circle {
      font-size: 3rem;
      margin-bottom: 1rem;
    }

    .not-found h3 {
      font-size: 1.5rem;
      color: #f8fafc;
      margin-bottom: 0.5rem;
    }

    .not-found p {
      color: #94a3b8;
      margin-bottom: 1.5rem;
    }

    .btn-primary {
      display: inline-block;
      background: #2563eb;
      color: #fff;
      padding: 0.65rem 1.5rem;
      border-radius: 8px;
      font-weight: 600;
      text-decoration: none;
      transition: background 0.2s;
    }

    .btn-primary:hover {
      background: #1d4ed8;
    }
  `]
})
export class TopicDetailComponent {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private helpService = inject(HelpContentService);
  private tourService = inject(TourService);

  topic = toSignal<HelpTopic | undefined>(
    this.route.paramMap.pipe(
      switchMap(params => {
        const id = params.get('id');
        return id ? this.helpService.getTopicById(id) : [undefined];
      })
    )
  );

  adjacentTopics = toSignal(
    this.route.paramMap.pipe(
      switchMap(params => {
        const id = params.get('id');
        return id ? this.helpService.getAdjacentTopics(id) : of<{ prev?: HelpTopic; next?: HelpTopic }>({});
      })
    ),
    { initialValue: {} as { prev?: HelpTopic; next?: HelpTopic } }
  );

  startTour(tourId: string) {
    this.tourService.startTour(tourId);
  }

  onFeedback(isHelpful: boolean) {
    console.info(`[Feedback] Topic ${this.topic()?.id} helpful: ${isHelpful}`);
  }

  onContentClick(event: MouseEvent) {
    const target = event.target as HTMLElement;
    const anchor = target.closest('a');
    if (anchor) {
      const href = anchor.getAttribute('href');
      if (href && href.startsWith('/help')) {
        event.preventDefault();
        this.router.navigateByUrl(href);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  }
}
