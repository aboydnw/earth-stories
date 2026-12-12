import type { Ref } from "react";
import { Button, type ButtonProps } from "@chakra-ui/react";

export type ActionButtonProps = ButtonProps & {
  ref?: Ref<HTMLButtonElement>;
  /** Danger is a meaning, independent of emphasis: ghost entry, solid confirmation. */
  tone?: "neutral" | "danger";
};

export function ActionButton({
  tone = "neutral",
  type = "button",
  variant = "surface",
  ...props
}: ActionButtonProps) {
  return <Button type={type} variant={variant} data-tone={tone} {...props} />;
}
