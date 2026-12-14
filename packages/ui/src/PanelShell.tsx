import type { PropsWithChildren, ReactNode } from "react";
import { Button, Dialog, Portal } from "@chakra-ui/react";
import { X } from "@phosphor-icons/react";

export function PanelShell({
  open,
  title,
  eyebrow,
  onOpenChange,
  children,
  footer,
  closeOnInteractOutside = true,
}: PropsWithChildren<{
  open: boolean;
  title: string;
  eyebrow?: string;
  onOpenChange: (open: boolean) => void;
  footer?: ReactNode;
  closeOnInteractOutside?: boolean;
}>) {
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(details) => onOpenChange(details.open)}
      placement="center"
      closeOnInteractOutside={closeOnInteractOutside}
      scrollBehavior="inside"
    >
      <Portal>
        <Dialog.Backdrop bg="overlay" />
        <Dialog.Positioner>
          {/* Use the generated product CSS token: bg.raised resolved transparent
              in the portalled dialog. Both derive from tokens.ts; keep the
              browser opacity assertion when changing this surface. */}
          <Dialog.Content
            bg="var(--es-bg-raised)"
            borderRadius="panel"
            shadow="lg"
            maxW="720px"
            maxH="calc(100dvh - 32px)"
            width="calc(100% - 32px)"
          >
            <Dialog.Header paddingEnd="14">
              <div>
                {eyebrow ? <small>{eyebrow}</small> : null}
                <Dialog.Title overflowWrap="anywhere">{title}</Dialog.Title>
              </div>
              <Dialog.CloseTrigger asChild>
                <Button variant="ghost" aria-label="Close panel">
                  <X />
                </Button>
              </Dialog.CloseTrigger>
            </Dialog.Header>
            <Dialog.Body>{children}</Dialog.Body>
            {footer ? <Dialog.Footer>{footer}</Dialog.Footer> : null}
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}
