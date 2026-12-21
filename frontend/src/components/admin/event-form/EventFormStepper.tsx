import { Check } from 'lucide-react';

export interface EventFormStepDef {
  id: number;
  title: string;
  subtitle: string;
}

export const EVENT_FORM_STEPS: ReadonlyArray<EventFormStepDef> = [
  { id: 1, title: 'Event & Venue', subtitle: 'Name, category, address' },
  { id: 2, title: 'Dates & Schedule', subtitle: 'Sessions and duration' },
  { id: 3, title: 'Tickets & Seating', subtitle: 'Mode, tiers, pricing' },
  { id: 4, title: 'Details & Confirm', subtitle: 'Media, notes, review' },
];

interface EventFormStepperProps {
  currentStep: number;
  onSelectStep: (step: number) => void;
}

export function EventFormStepper({ currentStep, onSelectStep }: EventFormStepperProps) {
  return (
    <ol
      aria-label="Event creation steps"
      className="grid grid-cols-2 gap-2 border-b border-border pb-4 sm:grid-cols-4"
    >
      {EVENT_FORM_STEPS.map((step) => {
        const isCurrent = step.id === currentStep;
        const isCompleted = step.id < currentStep;
        const canJump = step.id <= currentStep;
        return (
          <li key={step.id}>
            <button
              type="button"
              disabled={!canJump}
              onClick={() => canJump && onSelectStep(step.id)}
              aria-current={isCurrent ? 'step' : undefined}
              className={`flex w-full items-center gap-2.5 rounded-lg border px-3 py-2 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-55 ${
                isCurrent
                  ? 'border-primary bg-primary text-primary-foreground shadow-xs'
                  : isCompleted
                    ? 'border-border bg-card text-foreground hover:bg-muted'
                    : 'border-border bg-card text-muted-foreground'
              }`}
            >
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-semibold ${
                  isCurrent
                    ? 'bg-primary-foreground text-primary'
                    : isCompleted
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'bg-muted text-muted-foreground'
                }`}
              >
                {isCompleted ? <Check className="h-3.5 w-3.5" strokeWidth={2} /> : step.id}
              </span>
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-xs font-semibold">{step.title}</span>
                <span className="hidden truncate text-[10px] opacity-75 sm:block">
                  {step.subtitle}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
