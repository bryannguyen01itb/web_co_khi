# NA METAL storefront design system

The storefront design system is defined in `assets/css/design-system.css` and is loaded after `responsive.css` on public storefront pages. Admin pages do not load it.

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

## Current rollout

The shared token and component foundation is available to storefront pages. The first detailed application is the homepage. Other storefront page layouts can migrate to the same tokens and component groups in later passes without changing the admin UI.
