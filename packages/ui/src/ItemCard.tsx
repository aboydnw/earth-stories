import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { ArrowDown, ArrowUp } from "@phosphor-icons/react";
import { IconButton } from "./ProductPatterns.js";

/** Neutral collection item shared by chapter and layer lists. */
export function ItemCard({
  selected = false,
  className = "",
  ...props
}: ComponentPropsWithoutRef<"article"> & { selected?: boolean }) {
  return (
    <article
      {...props}
      className={`es-item-card ${className}`}
      data-selected={selected || undefined}
    />
  );
}

export function ItemActions({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="es-item-card__actions" role="group" aria-label={label}>
      {children}
    </div>
  );
}

/** Index is in visible, top-to-bottom list order. */
export function ReorderActions({
  label,
  index,
  count,
  onMove,
}: {
  label: string;
  index: number;
  count: number;
  onMove: (direction: -1 | 1) => void;
}) {
  return (
    <>
      <IconButton
        size="sm"
        variant="ghost"
        type="button"
        label={`Move ${label} up`}
        disabled={index === 0}
        onClick={() => onMove(-1)}
      >
        <ArrowUp size={16} />
      </IconButton>
      <IconButton
        size="sm"
        variant="ghost"
        type="button"
        label={`Move ${label} down`}
        disabled={index === count - 1}
        onClick={() => onMove(1)}
      >
        <ArrowDown size={16} />
      </IconButton>
    </>
  );
}
