import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

interface Step {
  id: number;
  title: string;
  description: string;
}

interface ProgressStepsProps {
  steps: Step[];
  currentStep: number;
  completedSteps: number[];
}

export function ProgressSteps({ steps, currentStep, completedSteps }: ProgressStepsProps) {
  return (
    <div className="w-full">
      <div className="flex items-center justify-between">
        {steps.map((step, index) => (
          <div key={step.id} className="flex items-center flex-1">
            <div className="flex flex-col items-center flex-1">
              <div
                className={cn(
                  "h-12 w-12 rounded-full border-2 flex items-center justify-center font-semibold transition-all duration-300",
                  completedSteps.includes(step.id)
                    ? "bg-primary border-primary text-primary-foreground shadow-glow"
                    : currentStep === step.id
                    ? "bg-primary/10 border-primary text-primary"
                    : "bg-background border-border text-muted-foreground"
                )}
              >
                {completedSteps.includes(step.id) ? (
                  <Check className="h-6 w-6" />
                ) : (
                  <span>{step.id}</span>
                )}
              </div>
              <div className="mt-3 text-center">
                <p
                  className={cn(
                    "font-medium text-sm",
                    currentStep === step.id || completedSteps.includes(step.id)
                      ? "text-foreground"
                      : "text-muted-foreground"
                  )}
                >
                  {step.title}
                </p>
                <p className="text-xs text-muted-foreground mt-1">{step.description}</p>
              </div>
            </div>
            {index < steps.length - 1 && (
              <div
                className={cn(
                  "h-0.5 flex-1 mx-4 mt-[-40px] transition-all duration-300",
                  completedSteps.includes(step.id)
                    ? "bg-primary"
                    : "bg-border"
                )}
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
