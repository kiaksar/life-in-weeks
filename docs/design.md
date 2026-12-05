# Shared design system

Import `src/ui/tokens.css` once at the application entry, after any reset. The local Vazirmatn font is loaded by the app. Use `src/ui` for `Button`, `Input`, `Modal`, `Drawer`, and `Tooltip`. Components accept normal native button/input props; `Input` needs a `label`, and optionally `hint` and `error`. Buttons default to `type="button"` and offer `primary`, `secondary`, `ghost`, and `danger` variants. Dialogs take `open`, `onClose`, `title`, `closeLabel`, and children. Native modal dialogs contain focus, support Escape, and restore the opening element on close. Supply localized labels and an accessible name for icon buttons. Tooltip text is supplementary: the focusable child must have its own accessible name. Do not put interactive content in a tooltip.

## Theme and tokens

`setTheme('light' | 'dark' | 'system')` applies and persists a preference under `life-in-weeks-theme`; `applyTheme` applies without persisting. For pre-paint theme selection, insert the value of `themeBootstrapScript` as an inline script in the HTML head **before** the stylesheet. If a static HTML file is used, copy the script's body there and keep its key synchronized. It reads the stored preference safely and sets `data-theme` on `html`; system follows `prefers-color-scheme`. The settings state should synchronize with this key when restoring or importing preferences.

Semantic colors: `--color-bg`, `--color-surface`, `--color-surface-raised`, `--color-surface-glass`, `--color-text`, `--color-muted`, `--color-border`, `--color-accent`, `--color-accent-hover`, `--color-on-accent`, `--color-accent-soft`, `--color-danger`, `--color-on-danger`, `--color-focus`, and `--color-overlay`. Spacing uses `--space-1` through `--space-8` (plus `--space-12`); corners use `--radius-sm`, `--radius-md`, `--radius-lg`, and `--radius-pill`; elevation uses `--shadow-sm` and `--shadow-lg`. `--content-width` caps the app shell. Keep text on its paired surface and test contrast when adding colors.

## Shell and interaction

Use a centered, fluid shell with logical padding and `max-inline-size: var(--content-width)`. Header/navigation should wrap or collapse on narrow screens, with touch targets at least 44 CSS pixels. Cards use the surface, border and subtle shadow tokens; glass is reserved for occasional floating surfaces. Use logical properties and inherit `dir` from the language setting; keep ISO keys and times independent of display. Format visible numbers through the active locale, including Persian digits, without using display strings as identifiers. Preserve visible focus, native control semantics, and reduced-motion behavior. No interaction may rely on hover or color alone.

## Print

The life grid owns an A4 portrait print layout containing every year row, all 52 dots, labels and legend on one page, including 120 years. The month owns a separate A4 landscape layout containing all four rows and 28 date cells with the same five-item summary cap. Each print view must explicitly hide navigation, controls and overlays; avoid clipping and test the actual print preview at default A4 settings. Page orientation belongs to the active print view, since a global `@page` cannot express both orientations at once.
