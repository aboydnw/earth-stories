import { describe, expect, it } from "vitest";
import { system } from "./theme";
import { productTokens } from "./tokens";

describe("product semantic theme", () => {
  it("registers nested surface, text, and border tokens alongside their defaults", () => {
    // A parent `value` silently hides its children in Chakra's token dictionary.
    for (const [token, value] of [
      ["colors.bg.raised", productTokens.colors.raised],
      ["colors.bg.subtle", productTokens.colors.subtle],
      ["colors.fg.muted", "var(--chakra-colors-brand-text-secondary)"],
      ["colors.border.emphasized", productTokens.colors.borderEmphasized],
    ]) {
      expect(system.tokens.getByName(token)?.value).toBe(value);
    }
    expect(system.tokens.getByName("colors.bg")?.value).toBe(
      "var(--chakra-colors-brand-bg-subtle)",
    );
    expect(system.tokens.getByName("colors.fg")?.value).toBe(
      "var(--chakra-colors-brand-brown)",
    );
    expect(system.tokens.getByName("colors.border")?.value).toBe(
      "var(--chakra-colors-brand-border)",
    );
  });
});
