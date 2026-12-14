import {
  createSystem,
  defaultConfig,
  defineConfig,
  defineRecipe,
} from "@chakra-ui/react";
import { dialogAnatomy } from "@chakra-ui/react/anatomy";
import { productCssVariables, productTokens } from "./tokens.js";

const transition = {
  transitionProperty:
    "background, border-color, color, box-shadow, transform, opacity",
  transitionDuration: "fast",
  transitionTimingFunction: "out",
};

const buttonRecipe = defineRecipe({
  base: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "2",
    borderRadius: "control",
    fontWeight: "semibold",
    cursor: "pointer",
    ...transition,
    borderWidth: "1px",
    borderStyle: "solid",
    borderColor: "transparent",
    height: "auto",
    whiteSpace: "normal",
    overflowWrap: "anywhere",
    maxWidth: "100%",
    flexShrink: 0,
    py: "2",
    lineHeight: "1.3",
    _active: { filter: "brightness(.96)" },
    "&[aria-pressed=true], &[aria-current]": {
      bg: "selection",
      color: "fg",
      borderColor: "border.emphasized",
      boxShadow: "inset 0 -2px currentColor",
    },
    "@media (prefers-reduced-motion: reduce)": {
      transition: "none",
      transform: "none",
    },
    _focusVisible: {
      outlineWidth: "2px",
      outlineStyle: "solid",
      outlineColor: "focus.ring",
      outlineOffset: "2px",
    },
    _disabled: { opacity: 0.48, cursor: "not-allowed", transform: "none" },
  },
  variants: {
    size: {
      sm: { h: "auto", minH: "9", px: "3.5", py: "1.5", textStyle: "sm" },
      md: { h: "auto", minH: "10", px: "4", textStyle: "sm" },
      lg: { h: "auto", minH: "11", px: "5", textStyle: "md" },
    },
    variant: {
      solid: {
        bg: "action.primary",
        color: "action.onPrimary",
        _hover: { bg: "action.primaryHover" },
        _expanded: { bg: "action.primaryHover" },
        "&[data-tone=danger]": {
          bg: "status.danger.fg",
          color: "action.onPrimary",
          _hover: { bg: "status.danger.hover" },
        },
      },
      surface: {
        bg: "bg.raised",
        color: "fg",
        borderColor: "border",
        shadow: "xs",
        "&[data-tone=danger]": {
          color: "status.danger.fg",
          borderColor: "status.danger.border",
          _hover: {
            bg: "status.danger.subtle",
            color: "status.danger.hover",
            borderColor: "status.danger.fg",
          },
          _expanded: {
            bg: "status.danger.subtle",
            color: "status.danger.hover",
            borderColor: "status.danger.fg",
          },
        },
        _hover: { bg: "bg.subtle", borderColor: "border.emphasized" },
        _expanded: { bg: "bg.subtle", borderColor: "border.emphasized" },
      },
      ghost: {
        bg: "transparent",
        color: "fg.muted",
        _hover: { bg: "bg.emphasized", color: "fg" },
        _expanded: { bg: "bg.emphasized", color: "fg" },
        "&[data-tone=danger]": {
          color: "status.danger.fg",
          _hover: { bg: "status.danger.subtle", color: "status.danger.hover" },
        },
      },
    },
  },
  defaultVariants: { size: "md", variant: "solid" },
});

const config = defineConfig({
  globalCss: {
    ":root": productCssVariables,
    "html, body": { bg: "bg", color: "fg", fontFamily: "body" },
    "*:focus-visible": { outlineColor: "focus.ring" },
  },
  theme: {
    tokens: {
      fonts: {
        body: { value: productTokens.fonts.body },
        heading: {
          value: productTokens.fonts.body,
        },
        mono: { value: productTokens.fonts.mono },
      },
      radii: {
        control: { value: productTokens.radii.control },
        panel: { value: productTokens.radii.panel },
      },
      shadows: {
        xs: { value: productTokens.shadows.xs },
        sm: { value: productTokens.shadows.sm },
        md: { value: productTokens.shadows.md },
        lg: { value: productTokens.shadows.lg },
      },
      durations: {
        fast: { value: productTokens.motion.fast },
        moderate: { value: productTokens.motion.moderate },
        slow: { value: productTokens.motion.slow },
      },
      easings: { out: { value: productTokens.motion.easing } },
      zIndex: Object.fromEntries(
        Object.entries(productTokens.zIndex).map(([name, value]) => [
          name,
          { value },
        ]),
      ),
      colors: {
        brand: {
          orange: { value: productTokens.colors.action },
          orangeHover: { value: productTokens.colors.actionHover },
          brown: { value: productTokens.colors.text },
          bgSubtle: { value: productTokens.colors.canvas },
          border: { value: productTokens.colors.border },
          textSecondary: { value: productTokens.colors.textMuted },
        },
      },
    },
    semanticTokens: {
      colors: {
        bg: {
          DEFAULT: { value: "{colors.brand.bgSubtle}" },
          subtle: { value: productTokens.colors.subtle },
          raised: { value: productTokens.colors.raised },
          emphasized: { value: productTokens.colors.emphasized },
          muted: { value: productTokens.colors.mutedSurface },
        },
        fg: {
          DEFAULT: { value: "{colors.brand.brown}" },
          muted: { value: "{colors.brand.textSecondary}" },
          placeholder: { value: productTokens.colors.textPlaceholder },
          disabled: { value: productTokens.colors.textDisabled },
        },
        border: {
          DEFAULT: { value: "{colors.brand.border}" },
          emphasized: { value: productTokens.colors.borderEmphasized },
        },
        action: {
          primary: { value: "{colors.brand.orange}" },
          primaryHover: { value: "{colors.brand.orangeHover}" },
          onPrimary: { value: productTokens.colors.raised },
        },
        selection: { value: productTokens.colors.selection },
        overlay: { value: productTokens.colors.overlay },
        disabled: { value: productTokens.colors.disabled },
        map: {
          chrome: { value: productTokens.colors.mapChrome },
        },
        focus: {
          ring: { value: "{colors.brand.orange}" },
          subtle: { value: productTokens.colors.focusSubtle },
        },
        status: {
          success: {
            fg: { value: productTokens.colors.success },
            subtle: { value: productTokens.colors.successBg },
            border: { value: productTokens.colors.successBorder },
          },
          warning: {
            fg: { value: productTokens.colors.warning },
            subtle: { value: productTokens.colors.warningBg },
            border: { value: productTokens.colors.warningBorder },
          },
          danger: {
            fg: { value: productTokens.colors.danger },
            subtle: { value: productTokens.colors.dangerBg },
            border: { value: productTokens.colors.dangerBorder },
            hover: { value: productTokens.colors.dangerHover },
          },
          info: {
            fg: { value: productTokens.colors.info },
            subtle: { value: productTokens.colors.infoBg },
            border: { value: productTokens.colors.infoBorder },
          },
        },
      },
    },
    textStyles: {
      display: {
        value: {
          fontSize: "5xl",
          lineHeight: ".98",
          fontWeight: "600",
          letterSpacing: "-.04em",
        },
      },
      pageTitle: {
        value: {
          fontSize: "3xl",
          lineHeight: "1.1",
          fontWeight: "600",
          letterSpacing: "-.025em",
        },
      },
      sectionTitle: {
        value: { fontSize: "xl", lineHeight: "1.2", fontWeight: "600" },
      },
      cardTitle: {
        value: { fontSize: "md", lineHeight: "1.3", fontWeight: "600" },
      },
      body: { value: { fontSize: "md", lineHeight: "1.6" } },
      label: {
        value: { fontSize: "sm", lineHeight: "1.3", fontWeight: "600" },
      },
      metadata: {
        value: { fontSize: "xs", lineHeight: "1.4", fontWeight: "500" },
      },
    },
    recipes: { button: buttonRecipe },
    slotRecipes: {
      dialog: {
        slots: dialogAnatomy.keys(),
        base: { content: { bg: "bg.raised" } },
      },
    },
  },
});

export const system = createSystem(defaultConfig, config);
