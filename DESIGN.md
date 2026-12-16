# FlowerChain Design System — Minimalism + Editorial

## 1. Visual Direction
- **Style:** Minimalism + Editorial (calm negative space, crisp hairline structure, museum-gallery photographic framing, high-contrast serif display paired with clean Vietnamese sans).
- **Storefront Mode:** Persuade & Experience (atelier storytelling, 3D Bouquet Teardown centerpiece, AI Sommelier & Haversine Radar).
- **Admin Mode:** Operate (precision, scanability, tabular numerals, low visual noise).

## 2. 60–30–10 Color Architecture

### Storefront (`frontend/storefront/src/storefront.css`)
| Role | Token | Value | Usage |
|---|---|---|---|
| **60% Dominant** | `--color-dominant-60` / `--color-paper` | `#f7f2ea` (`#fffcf7` cards) | Continuous warm linen canvas, hero, section grounds |
| **30% Secondary** | `--color-secondary-30` / `--color-ink` | `#2c2220` (`#6e5752` muted) | Typography, hairlines (`rgba(44,34,32,0.1)`), active filters, tabs, footer |
| **10% Accent** | `--color-accent-10` / `--color-accent` | `#682735` | Primary CTA buttons, single key score/KPI, active range & chart line |

### Admin Workbench (`frontend/admin/src/admin.css`)
| Role | Token | Value | Usage |
|---|---|---|---|
| **60% Dominant** | `--color-dominant-60` / `--color-paper` | `#f4f6f1` (`#ffffff` cards) | Main workbench background and data surfaces |
| **30% Secondary** | `--color-secondary-30` / `--admin-nav-bg` | `#172b22` (`#18271f` ink) | Sidebar navigation, headings, table headers |
| **10% Accent** | `--color-accent-10` / `--color-accent` | `#2f633f` | Primary operational actions and active state indicators |

## 3. Typography & Hierarchy
- **Display (Storefront):** `Cormorant Garamond`, weight `500`, tight editorial tracking (`-0.025em` on Hero H1, `-0.02em` on Section H2), true italic only for accented editorial phrases.
- **Body & UI (Storefront):** `Be Vietnam Pro` (`400` / `500` / `600`, full Vietnamese diacritics + `₫`).
- **Admin UI:** `Segoe UI` / system-ui (`400` / `500` / `600`), strict `font-variant-numeric: tabular-nums` on all VND amounts, inventory counts, and telemetry readouts.
- **Rules:** Sentence case everywhere (no wide-tracked uppercase kickers), no `font-weight: 700+` in UI components.

## 4. Surfaces, Geometry & Motion
- **Minimalist Framing:** Flat surfaces separated by `1px` hairlines (`rgba(44, 34, 32, 0.08–0.12)`). Zero heavy drop shadows at rest, zero radial color washes on chrome, zero decorative glass blur.
- **Editorial Corners:** Crisp `2px–4px` radii on gallery cards, panels, tabs, and filter controls.
- **Browser Surfaces:** Custom `::selection`, `caret-color`, `scrollbar-color`, `text-underline-offset: 3px`, and `scroll-padding-top: 6.5rem` (prevents sticky header overlap).
- **Motion:** Single exponential ease-out (`cubic-bezier(0.16, 1, 0.3, 1)`), GPU-only transitions (`transform`, `opacity`, `color`, `background-color`, `border-color`), full `prefers-reduced-motion` support.
