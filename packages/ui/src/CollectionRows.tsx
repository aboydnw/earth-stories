import type { ReactNode } from "react";
import { ActionButton } from "./ActionButton.js";

export function WorkspaceRow({
  title,
  description,
  meta,
  badge,
  disabled,
  actions,
  onOpen,
  openLabel = "Open",
}: {
  title: string;
  description: string;
  meta: ReactNode;
  badge?: ReactNode;
  disabled?: boolean;
  actions?: ReactNode;
  onOpen: () => void;
  openLabel?: string;
}) {
  return (
    <div className="project-list__row">
      <div className="project-list__details">
        <div className="project-list__title">
          <ActionButton
            type="button"
            variant="ghost"
            disabled={disabled}
            onClick={onOpen}
            justifyContent="flex-start"
            whiteSpace="normal"
            height="auto"
            minWidth={0}
            maxWidth="100%"
            textAlign="left"
            fontSize="lg"
          >
            {title}
          </ActionButton>
          {badge}
        </div>
        <small>{description}</small>
        <span className="project-list__meta">{meta}</span>
      </div>
      <div className="project-list__actions">
        <ActionButton
          type="button"
          variant="ghost"
          disabled={disabled}
          onClick={onOpen}
          aria-label={`${openLabel} ${title}`}
        >
          {openLabel}
        </ActionButton>
        <div className="project-list__menu">{actions}</div>
      </div>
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
