import { Menu, Portal } from "@chakra-ui/react";
import { DotsThreeVertical } from "@phosphor-icons/react";
import { IconButton } from "./ProductPatterns.js";

export interface OverflowAction {
  label: string;
  onSelect?: () => void;
  href?: string;
  download?: boolean;
  external?: boolean;
  disabled?: boolean;
  danger?: boolean;
}

/** Shared collection actions, with Chakra's keyboard navigation and focus return. */
export function OverflowMenu({
  label,
  actions,
}: {
  label: string;
  actions: OverflowAction[];
}) {
  return (
    <Menu.Root positioning={{ placement: "bottom-end" }}>
      <Menu.Trigger asChild>
        <IconButton type="button" variant="ghost" label={label} size="sm">
          <DotsThreeVertical size={20} aria-hidden="true" />
        </IconButton>
      </Menu.Trigger>
      <Portal>
        <Menu.Positioner>
          <Menu.Content>
            {actions.map((action) => (
              <Menu.Item
                key={action.label}
                value={action.label}
                disabled={action.disabled}
                onClick={action.onSelect}
                color={action.danger ? "status.danger.fg" : undefined}
                asChild={!!action.href}
              >
                {action.href ? (
                  <a
                    href={action.href}
                    download={action.download || undefined}
                    target={action.external ? "_blank" : undefined}
                    rel={action.external ? "noopener noreferrer" : undefined}
                  >
                    {action.label}
                  </a>
                ) : (
                  action.label
                )}
              </Menu.Item>
            ))}
          </Menu.Content>
        </Menu.Positioner>
      </Portal>
    </Menu.Root>
  );
}
