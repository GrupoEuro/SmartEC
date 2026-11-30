import { Component, Input, computed, signal, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

export interface SimulationVariable {
  key: string;
  label: string;
  value: number;
  suffix?: string;
  step?: number;
  min?: number;
  max?: number;
}

export interface SimulationConfig {
  variables: SimulationVariable[];
  calculate: (values: Record<string, number>) => number;
  resultLabel: string;
  resultSuffix?: string;
  resultFormat?: 'number' | 'currency' | 'percent';
  interpretation?: (value: number) => { text: string, status: 'good' | 'warning' | 'bad' | 'neutral' };
}

@Component({
  selector: 'app-formula-simulator',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="simulator-container">
      <div class="header">
        <h3>⚡ Simulador Interactivo de Fórmulas</h3>
        <p>Ajusta las variables operativas para proyectar el resultado en tiempo real.</p>
      </div>

      <div class="simulator-body">
        <!-- Inputs Column -->
        <div class="inputs-section">
          <div *ngFor="let v of variables()" class="input-group">
            <label>{{ v.label }} <span class="var-key">({{ v.key }})</span></label>
            <div class="input-wrapper">
              <input 
                type="number" 
                [ngModel]="v.value" 
                (ngModelChange)="updateValue(v.key, $event)"
                [step]="v.step || 1"
                [min]="v.min || 0"
                [max]="v.max || null"
                class="sim-input"
              >
              <span *ngIf="v.suffix" class="suffix">{{ v.suffix }}</span>
            </div>
            <input 
              type="range" 
              [ngModel]="v.value" 
              (ngModelChange)="updateValue(v.key, $event)"
              [step]="v.step || 1" 
              [min]="v.min || 0" 
              [max]="v.max || (v.value * 2) || 100"
              class="range-slider"
            >
          </div>
        </div>

        <!-- Result Column -->
        <div class="result-section">
          <div class="result-card">
            <span class="result-label">{{ config?.resultLabel }}</span>
            <div class="result-value" [ngSwitch]="config?.resultFormat">
              <span *ngSwitchCase="'currency'">{{ result() | currency:'MXN':'symbol':'1.0-2' }}</span>
              <span *ngSwitchCase="'percent'">{{ result() | number:'1.1-2' }}<span class="result-suffix">%</span></span>
              <span *ngSwitchDefault>{{ result() | number:'1.1-2' }}<span class="result-suffix">{{ config?.resultSuffix }}</span></span>
            </div>
            
            <!-- Interpretation / Feedback -->
            <div *ngIf="interpretation() as interp" class="interpretation-badge" [ngClass]="interp.status">
                <span class="interp-icon" [ngSwitch]="interp.status">
                    <span *ngSwitchCase="'good'">✅</span>
                    <span *ngSwitchCase="'warning'">⚠️</span>
                    <span *ngSwitchCase="'bad'">🛑</span>
                    <span *ngSwitchDefault>ℹ️</span>
                </span>
                <span class="interp-text">{{ interp.text }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    :host {
      display: block;
    }

    .simulator-container {
      background: rgba(30, 41, 59, 0.45);
      border: 1px solid rgba(148, 163, 184, 0.15);
      border-radius: 12px;
      padding: 1.5rem;
      margin-top: 1rem;
      backdrop-filter: blur(8px);
    }

    .header {
      margin-bottom: 1.5rem;
      border-bottom: 1px solid rgba(148, 163, 184, 0.1);
      padding-bottom: 0.75rem;
    }

    .header h3 {
      font-size: 1.15rem;
      font-weight: 700;
      color: #38bdf8;
      margin: 0 0 0.25rem 0;
    }

    .header p {
      font-size: 0.85rem;
      color: #94a3b8;
      margin: 0;
    }

    .simulator-body {
      display: grid;
      grid-template-columns: 1fr;
      gap: 1.5rem;
    }

    @media (min-width: 768px) {
      .simulator-body {
        grid-template-columns: 1.4fr 1fr;
      }
    }

    .inputs-section {
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
    }

    .input-group label {
      display: block;
      font-size: 0.85rem;
      font-weight: 600;
      color: #cbd5e1;
      margin-bottom: 0.4rem;
    }

    .var-key {
      color: #64748b;
      font-family: monospace;
      font-size: 0.8em;
    }

    .input-wrapper {
      display: flex;
      align-items: center;
      background: rgba(15, 23, 42, 0.7);
      border: 1px solid rgba(148, 163, 184, 0.2);
      border-radius: 8px;
      padding: 0.4rem 0.75rem;
      margin-bottom: 0.5rem;
    }

    .input-wrapper:focus-within {
      border-color: #38bdf8;
    }

    .sim-input {
      background: transparent;
      border: none;
      color: #f8fafc;
      font-size: 1.1rem;
      font-weight: 600;
      width: 100%;
      outline: none;
    }

    .suffix {
      color: #94a3b8;
      font-size: 0.85rem;
      font-weight: 500;
      padding-left: 0.5rem;
    }

    .range-slider {
      width: 100%;
      accent-color: #38bdf8;
      height: 4px;
      cursor: pointer;
    }

    .result-section {
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .result-card {
      background: rgba(15, 23, 42, 0.8);
      border: 1px solid rgba(56, 189, 248, 0.25);
      border-radius: 12px;
      padding: 1.5rem;
      width: 100%;
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.3);
    }

    .result-label {
      font-size: 0.8rem;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #94a3b8;
      font-weight: 600;
      margin-bottom: 0.5rem;
    }

    .result-value {
      font-size: 2.25rem;
      font-weight: 800;
      color: #f8fafc;
      line-height: 1.1;
      margin-bottom: 1rem;
    }

    .result-suffix {
      font-size: 1.25rem;
      color: #38bdf8;
      margin-left: 0.25rem;
    }

    .interpretation-badge {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.4rem 0.85rem;
      border-radius: 999px;
      font-size: 0.8rem;
      font-weight: 600;
      text-align: left;
    }

    .interpretation-badge.good {
      background: rgba(34, 197, 94, 0.15);
      color: #4ade80;
      border: 1px solid rgba(34, 197, 94, 0.3);
    }

    .interpretation-badge.warning {
      background: rgba(245, 158, 11, 0.15);
      color: #fbbf24;
      border: 1px solid rgba(245, 158, 11, 0.3);
    }

    .interpretation-badge.bad {
      background: rgba(239, 68, 68, 0.15);
      color: #f87171;
      border: 1px solid rgba(239, 68, 68, 0.3);
    }

    .interpretation-badge.neutral {
      background: rgba(148, 163, 184, 0.15);
      color: #cbd5e1;
      border: 1px solid rgba(148, 163, 184, 0.3);
    }
  `]
})
export class FormulaSimulatorComponent {
  @Input() set config(value: SimulationConfig | undefined) {
    this._config.set(value);
    if (value) {
      this.variables.set(value.variables.map(v => ({ ...v })));
    }
  }

  get config(): SimulationConfig | undefined {
    return this._config();
  }

  private _config = signal<SimulationConfig | undefined>(undefined);

  variables = signal<SimulationVariable[]>([]);

  result = computed(() => {
    const cfg = this._config();
    if (!cfg) return 0;

    const valuesRecord: Record<string, number> = {};
    for (const v of this.variables()) {
      valuesRecord[v.key] = v.value;
    }

    return cfg.calculate(valuesRecord);
  });

  interpretation = computed(() => {
    const cfg = this._config();
    if (!cfg || !cfg.interpretation) return null;
    return cfg.interpretation(this.result());
  });

  updateValue(key: string, value: number) {
    this.variables.update(vars =>
      vars.map(v => v.key === key ? { ...v, value: Number(value) } : v)
    );
  }
}
