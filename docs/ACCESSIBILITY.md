# Accessibility

| Practice | Where | Verify |
|---|---|---|
| Automated axe-core scan (WCAG 2.2 A/AA, **including colour contrast and target size**) on all five tabs (sidebar on desktop, bottom bar on phones) (and their sub-views), at desktop and 390px phone width, and on the guided tour dialog, in light and dark themes | `e2e/medsupply.spec.ts` | `npm run test:e2e` |
| The same scan for each language (English, Hindi, Telugu, Urdu) and for high-contrast and large-text modes | `e2e/medsupply.spec.ts` | `npm run test:e2e` |
| Language switch with `lang` and `dir` (Urdu is right to left; layout uses logical start/end classes) | `src/i18n/`, `src/hooks/useLanguage.ts`, `PreferencesMenu.tsx` | `src/tests/i18n.test.tsx` |
| High-contrast and large-text modes, persisted | `src/hooks/useA11yMode.ts`, `src/index.css` | `src/tests/i18n.test.tsx` |
| Keyboard operation: skip link, focus-trapped modals with Escape and focus restore, operable map markers | `src/hooks/useFocusTrap.ts`, `useFacilityMarkers.ts` | `src/tests/ActionDetailModal.test.tsx` |
| Screen-reader equivalents: a hidden facility status list for the map; labelled chart points with title and description | `FacilityStatusList.tsx`, `ForecastChartCard.tsx` | `src/tests/FacilityStatusList.test.tsx` |
| Live regions for errors and assistant updates; `prefers-reduced-motion` and `prefers-color-scheme` respected | `App.tsx`, `src/index.css`, `useTheme.ts` | manual |
| Lint rules for common mistakes | `eslint-plugin-jsx-a11y` | `npm run lint` |

| Lighthouse accessibility audit | local production build | `npx lighthouse@12 http://localhost:3000/` (97 at time of writing) |

**Known limits.** Not tested by hand with a screen reader. Translations are machine-drafted and need native review, and only interface chrome is translated (clinical content stays English). In right-to-left mode, mixed-direction text in dense lists can truncate awkwardly and the Leaflet map itself is not mirrored. The layout is designed for desktop widths: on a phone-sized viewport the sidebar stays fixed and clips the content, and Lighthouse's mobile run still reports one colour-contrast item there. A responsive sidebar is not implemented.
