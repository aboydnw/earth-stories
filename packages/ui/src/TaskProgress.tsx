// Stage-list interaction adapted from CNG Sandbox ProgressTracker (MIT).
// See docs/provenance/cng-sandbox-MIT.txt and desktop THIRD_PARTY_NOTICES.
import type { ReactNode } from "react";
import { Check, X } from "@phosphor-icons/react";
import { BrandSpinner } from "./BrandSpinner.js";

export interface TaskProgressStep {
  id: string;
  label: string;
  state: "waiting" | "active" | "complete" | "failed";
  detail?: ReactNode;
  progress?: { value: number; total: number; label: string };
}

/** Non-interactive steps: unlike WorkflowGuide, these are not navigation. */
export function TaskProgress({
  title,
  label,
  steps,
}: {
  title: string;
  label: string;
  steps: TaskProgressStep[];
}) {
  const current = steps.find(
    (step) => step.state === "active" || step.state === "failed",
  );
  return (
    <section className="es-task-progress" aria-label={label}>
      <strong>{title}</strong>
      <span className="es-task-progress__announcement" role="status">
        {current
          ? `${current.label}: ${current.state === "failed" ? "needs attention" : "in progress"}`
          : steps.length > 0 && steps.every((step) => step.state === "complete")
            ? "Ready to use"
            : "Waiting to start"}
      </span>
      <ol aria-label="Progress stages">
        {steps.map((step) => (
          <li
            key={step.id}
            data-state={step.state}
            aria-current={step === current ? "step" : undefined}
          >
            <span className="es-task-progress__marker" aria-hidden="true">
              {step.state === "active" ? (
                <BrandSpinner size="xs" decorative />
              ) : step.state === "complete" ? (
                <Check size={14} weight="bold" />
              ) : step.state === "failed" ? (
                <X size={14} weight="bold" />
              ) : null}
            </span>
            <div className="es-task-progress__content">
              <span className="es-task-progress__label">{step.label}</span>
              {step.detail ? (
                <div className="es-task-progress__detail">{step.detail}</div>
              ) : null}
              {step.progress ? (
                <progress
                  className="es-task-progress__bar"
                  aria-label={step.progress.label}
                  max={Math.max(1, step.progress.total)}
                  value={Math.min(
                    Math.max(0, step.progress.value),
                    step.progress.total,
                  )}
                />
              ) : null}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
