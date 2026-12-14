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
| A short "it worked" confirmation | `const feedback = useFeedback(); feedback.succeed("Saved.")` (a toast) |
| Content that loads | `<DataState>` (loading, error with Try again, empty, content), or `LoadingState`, `ErrorState`, `EmptyState` |
| Form validation | `useFormErrors` + `rules` from `lib/validation`, `<FormError>` above the submit button |
| "Are you sure?" before deleting | `const confirm = useConfirm(); if (await confirm({ title, message, tone: "danger" }))` |
| A focused task in a popup | `<Dialog open onClose title description footer>` |
| A status label | `.badge-neutral`, `.badge-brand`, `.badge-warning`, `.badge-danger` |

## States

Every screen shows the same five states in the same way.

| State | When | Use |
|---|---|---|
| **Loading** content | A page, list or panel is fetching | `DataState` (or `LoadingState`) with a label that says what loads: "Loading recipes..." |
| **Loading** an action | A button's action runs | `<Button isLoading loadingText="Saving...">`; the button is disabled meanwhile |
| **Error** while loading | The content could not be fetched | `DataState` / `ErrorState`: what failed, why, and a **Try again** button. Never an empty page |
| **Empty** | Loaded, but there is nothing yet | `DataState` / `EmptyState`: what is missing and the next step ("Browse recipes") |
| **Success** of a quick action | Saved, added, deleted, toggled | `useFeedback().succeed("Meal updated.")`: a toast |
| **Success** that needs reading or a next step | Email sent, shopping list generated, request sent | `<Alert tone="success" title onDismiss>` with the next step as a button |
| **Error** of an action on an item | Delete or toggle failed | `useFeedback().fail(error, "The item could not be deleted.")`: a red toast |
| **Validation** | A form is submitted | `useFormErrors` + `rules`: the message goes **under the field**, focus moves to the first wrong field |
| **Error** of a form | The server refused the form for another reason | `<FormError>` just above the submit button |

How to use them:

```tsx
// Loading a list: loading → error with Try again → empty → content.
const recipes = useAsyncList(recipeApi.list, "Recipes could not be loaded.");

<DataState
  isLoading={recipes.isLoading} error={recipes.error} onRetry={() => void recipes.reload()}
  isEmpty={recipes.items.length === 0}
  loadingLabel="Loading recipes..." errorTitle="Recipes could not be loaded"
  emptyTitle="No recipes yet" emptyDescription="..." emptyAction={<ButtonLink href="...">...</ButtonLink>}
>
  {/* the list */}
</DataState>

// A form: browser-side checks first, then the server's answer in the same places.
const errors = useFormErrors(["email", "password"] as const);

if (!errors.check({ email, password }, { email: [rules.required("Enter your email."), rules.email()] })) return;
try { await save(); } catch (error) { errors.fail(error, "Could not save."); }

<form noValidate>
  <TextField label="Email" error={errors.fieldErrors.email} onChange={... errors.clearField("email")} />
  <FormError message={errors.formError} />
  <Button type="submit" isLoading={isSaving} loadingText="Saving...">Save</Button>
</form>
```

- Forms use `noValidate`, so every message looks the same instead of the browser's own pop-ups.
- When the API rejects input it sends `validationErrors` (field name → messages) next to `errorMessages`;
  `errors.fail` puts each message under its field and the rest in `FormError`.
- Extras that are not the point of a page (for example the category tiles on the home page) show placeholders
  while loading and are left out if they fail, so one problem does not fill the page with error boxes.
- When options for a drop-down could not be loaded, say so with a `warning` Alert and a Try again button.

## Rules

1. **One primary button per area.** Everything else is secondary or ghost.
2. **Destructive actions** use a `danger` button and always ask with `useConfirm` (`tone: "danger"`).
   Never use `window.confirm` or `window.alert`.
3. **Every input has a visible label.** Placeholders are examples, not labels.
4. **Errors say what to do:** "Servings must be at least 1", not "Invalid input".
5. **Loading, empty, success, validation and errors** follow the table in *States* below.
6. **Feedback:** a toast for a quick "it worked"; an `Alert` when the user must read it or act on it.
7. **Keyboard:** everything works with Tab, Enter and Escape; the focus ring must stay visible.
8. **New code** uses the components above instead of copying class lists.

The existing classes (`primary-button`, `app-card`, `form-input`, ...) are kept and now follow the same tokens,
so older screens already look consistent; move them to the components as they are touched.
