# MealApp design system

The small set of rules every screen follows. See it live at **`/design-system`** (run the frontend and open
http://localhost:3000/design-system).

- **Tokens** (colours, font, shadows): `tailwind.config.ts`
- **Shared CSS classes**: `src/app/globals.css`
- **React components**: `src/components/ui/`

## Colours

Use the meaning-based names, not `emerald`/`slate` or hex values. To change the look later, change the
mapping in `tailwind.config.ts` only.

| Name | Built on | Use for |
|---|---|---|
| `brand` | emerald | Primary buttons, links, active navigation, highlights |
| `neutral` | slate | Text (`neutral-900` headings, `neutral-600` body/muted), borders (`neutral-200`), page background (`neutral-50`) |
| `success` | emerald | Saved, done, completed |
| `warning` | amber | Needs attention but is not an error |
| `danger` | red | Errors, deleting, irreversible actions |
| `info` | sky | Neutral information |

Text on white must be `neutral-600` or darker (readable contrast). Never show meaning with colour alone:
pair it with text or an icon.

## Typography

Font: **Inter** (bundled with the app via `@fontsource-variable/inter`, no Google request).

| Class | Use |
|---|---|
| `.page-title` | One per page, the main heading (h1) |
| `.section-title` | Sections inside a page (h2) |
| `.card-title` | Card and dialog headings |
| `.eyebrow` | Small label above a page title |
| `.page-description` | Introduction under the page title |
| `.text-muted` | Secondary text, descriptions |
| `.text-caption` | Dates, counts, fine print |

## Spacing, corners and shadows

Tailwind's 4px scale; these steps cover nearly everything:
`2` (8px) inside controls · `3` (12px) between buttons · `4` (16px) between form fields ·
`6` (24px) card padding and between cards · `8` (32px) between page sections.

Corners: `rounded-lg` for buttons and inputs, `rounded-xl` for cards and dialogs, `rounded-full` for badges.
Shadows: `shadow-card` (resting cards), `shadow-raised` (hover, toasts), `shadow-overlay` (dialogs).

## Components

| Need | Use |
|---|---|
| A button | `<Button variant="primary|secondary|ghost|danger|danger-solid" size="sm|md|lg" isLoading>` |
| A link that looks like a button | `<ButtonLink href=...>` |
| Text, number, date, email input | `<TextField label hint error>` |
| Dropdown | `<SelectField label options placeholder>` |
| Multi-line text | `<TextareaField label>` |
| Checkbox | `<CheckboxField label>` |
| A box around content | `<Card>` with `<CardHeader title description actions>` |
| A message that must stay visible (form error, warning, result) | `<Alert tone="info|success|warning|danger" title>` |
| A short "it worked" confirmation | `const toast = useToast(); toast.success("Saved.")` |
| "Are you sure?" before deleting | `const confirm = useConfirm(); if (await confirm({ title, message, tone: "danger" }))` |
| A focused task in a popup | `<Dialog open onClose title description footer>` |
| A status label | `.badge-neutral`, `.badge-brand`, `.badge-warning`, `.badge-danger` |

## Rules

1. **One primary button per area.** Everything else is secondary or ghost.
2. **Destructive actions** use a `danger` button and always ask with `useConfirm` (`tone: "danger"`).
   Never use `window.confirm` or `window.alert`.
3. **Every input has a visible label.** Placeholders are examples, not labels.
4. **Errors say what to do:** "Servings must be at least 1", not "Invalid input".
5. **Loading:** disable the button and show what is happening (`isLoading loadingText="Saving..."`).
6. **Feedback:** use a toast for success after an action and an `Alert` for errors the user must fix.
7. **Keyboard:** everything works with Tab, Enter and Escape; the focus ring must stay visible.
8. **New code** uses the components above instead of copying class lists.

The existing classes (`primary-button`, `app-card`, `form-input`, ...) are kept and now follow the same tokens,
so older screens already look consistent; move them to the components as they are touched.
