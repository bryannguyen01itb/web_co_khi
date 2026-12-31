# NA METAL UI design system

The storefront design system is defined in `assets/css/design-system.css` and is loaded after `responsive.css` on public storefront pages. Admin pages use the separate `assets/css/admin-design-system.css` entry point.

## Architecture

The stylesheet is organized in this order:

1. **Tokens**: color, type, spacing, container, radius, shadow, and motion values use the `--ds-*` namespace.
2. **Foundation**: storefront typography, container sizing, focus visibility, and legacy token aliases.
3. **Shared components**: header, search, navigation, product cards, and actions.
4. **Page composition**: homepage showcase, hero, category rail, product shelves, Flash Sale, and banners.
5. **Structural breakpoints**: breakpoints change layout structure; `clamp()` keeps type and spacing fluid between them.

## Usage

- Prefer semantic tokens such as `var(--ds-color-text-muted)` and `var(--ds-space-3)` over literal values.
- Use `--ds-text-*`, `--ds-heading-*`, and `--ds-display` for fluid type. Keep exceptional data or icon sizing local to its component.
- Use the shared spacing scale for component padding, gaps, and section rhythm.
- Keep shared component rules independent of page markup. Put page-specific composition under `body[data-page="…"]`.
- Keep admin selectors in `assets/css/admin.css`; do not add admin UI rules here.
- Existing variables (`--bg`, `--ink`, `--line`, `--purple`, and related names) are compatibility aliases. New storefront CSS should use `--ds-*` directly.

## UI components

The light-DOM component registry is in `assets/js/components/shared.js`. Storefront and admin load it through separate entry points, `storefront.js` and `admin.js`; their shared and surface-specific styles live under `assets/css/components/`.

Available controls are `ui-button`, `ui-input`, `ui-search`, `ui-toggle`, `ui-select`, and `ui-textarea`. They are replaced with native HTML controls, so existing form submission, `FormData`, selectors, and event delegation continue to work.

- Use the matching `ui-*` tag in rendered markup, keeping its native attributes such as `name`, `value`, `type`, and `aria-*`.
- Keep tables as native `<table>` markup and add the `ui-table` class. Table sections and rows must be parsed in a native table context before any custom-element upgrade.
- For detached markup that needs listeners before it is attached, call `upgradeLightDOM(root)` first. It replaces component tags with native controls before listeners are registered.
- For controls built with `document.createElement`, use `createComponentElement(name, attributes)` so they receive the same component classes and metadata.
- Keep storefront styling in `assets/css/components/storefront.css` and admin styling in `assets/css/components/admin.css`; shared control foundations belong in `shared.css`.
- When changing an entry point, component module, or stylesheet, bump its query-string cache version in the HTML and imports that load it.
