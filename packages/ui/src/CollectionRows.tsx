import type { ReactNode } from "react";
import { ActionButton } from "./ActionButton.js";
import { CaretRight } from "@phosphor-icons/react";

export function WorkspaceRow({
  number,
  title,
  description,
  meta,
  badge,
  disabled,
  actions,
  onOpen,
}: {
  number: string;
  title: string;
  description: string;
  meta: ReactNode;
  badge?: ReactNode;
  disabled?: boolean;
  actions?: ReactNode;
  onOpen: () => void;
}) {
  return (
    <div className="project-list__row">
      <button
        type="button"
        className="project-list__open"
        disabled={disabled}
        onClick={onOpen}
      >
        <span className="project-list__number">{number}</span>
        <span>
          <strong>
            {title}
            {badge}
          </strong>
          <small>{description}</small>
        </span>
        <em>{meta}</em>
        <CaretRight size={18} className="project-list__arrow" />
      </button>
      {actions ? <div className="project-list__actions">{actions}</div> : null}
    </div>
  );
}

export function DataSourceRow({
  label,
  kind,
  delivery,
  usage,
  leading,
  badge,
  onOpen,
  actions,
}: {
  label: string;
  kind: string;
  delivery: ReactNode;
  usage: ReactNode;
  leading?: ReactNode;
  badge?: ReactNode;
  onOpen: () => void;
  actions?: ReactNode;
}) {
  return (
    <div className="data-list__entry">
      <button
        type="button"
        className="data-list__name"
        aria-label={`${label}, ${kind}`}
        onClick={onOpen}
      >
        {leading}
        <strong>{label}</strong>
        {badge}
      </button>
      <span className="data-list__type">{kind}</span>
      <span className="data-list__delivery">{delivery}</span>
      <span className="data-list__usage">{usage}</span>
      <div className="data-list__actions">
        <ActionButton
          type="button"
          variant="ghost"
          onClick={onOpen}
          aria-label={`View ${label}`}
        >
          View
        </ActionButton>
        {actions}
      </div>
    </div>
  );
}
