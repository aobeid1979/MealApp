"use client";

import { FormEvent, useState } from "react";
import Alert from "@/components/ui/Alert";
import Button, { ButtonLink } from "@/components/ui/Button";
import Card, { CardHeader } from "@/components/ui/Card";
import { useConfirm } from "@/components/ui/ConfirmProvider";
import Dialog from "@/components/ui/Dialog";
import { CheckboxField, SelectField, TextareaField, TextField } from "@/components/ui/Field";
import FormError from "@/components/ui/FormError";
import { DataState } from "@/components/ui/States";
import { useToast } from "@/components/ui/ToastProvider";
import { useFormErrors } from "@/lib/use-form-errors";
import { rules } from "@/lib/validation";

// A living style guide: every design token and UI component in one place. Not linked from the menu.

const palettes = [
  { name: "brand", use: "Main actions, links, highlights", swatches: ["bg-brand-50", "bg-brand-100", "bg-brand-500", "bg-brand-700", "bg-brand-800", "bg-brand-900"] },
  { name: "neutral", use: "Text, borders, backgrounds", swatches: ["bg-neutral-50", "bg-neutral-100", "bg-neutral-200", "bg-neutral-500", "bg-neutral-700", "bg-neutral-900"] },
  { name: "success", use: "Done, saved, completed", swatches: ["bg-success-50", "bg-success-200", "bg-success-700"] },
  { name: "warning", use: "Needs attention, not an error", swatches: ["bg-warning-50", "bg-warning-200", "bg-warning-700"] },
  { name: "danger", use: "Errors, deleting", swatches: ["bg-danger-50", "bg-danger-200", "bg-danger-700"] },
  { name: "info", use: "Neutral information", swatches: ["bg-info-50", "bg-info-200", "bg-info-700"] }
];

const typeScale = [
  { className: "page-title", label: "Page title", sample: "My Meal Plan" },
  { className: "section-title", label: "Section title", sample: "This week" },
  { className: "card-title", label: "Card title", sample: "Creamy tomato pasta" },
  { className: "eyebrow", label: "Eyebrow", sample: "Recipes" },
  { className: "text-base text-neutral-800", label: "Body", sample: "Plan your meals and get one shopping list for the week." },
  { className: "text-muted", label: "Muted", sample: "Serves 4 · 30 minutes" },
  { className: "text-caption", label: "Caption", sample: "Updated 2 hours ago" }
];

const spacing = [
  { size: "h-2 w-2", label: "2 · 8px", use: "Inside small controls, icon gaps" },
  { size: "h-3 w-3", label: "3 · 12px", use: "Between buttons" },
  { size: "h-4 w-4", label: "4 · 16px", use: "Between form fields, dense card padding" },
  { size: "h-6 w-6", label: "6 · 24px", use: "Card padding, between cards" },
  { size: "h-8 w-8", label: "8 · 32px", use: "Between page sections" }
];

type DemoState = "loading" | "error" | "empty" | "content";

export default function DesignSystemPage() {
  const toast = useToast();
  const confirm = useConfirm();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [demoState, setDemoState] = useState<DemoState>("loading");
  const [demoEmail, setDemoEmail] = useState("");
  const [demoServings, setDemoServings] = useState("");
  const demoErrors = useFormErrors(["email", "servings"] as const);

  function submitDemoForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const isValid = demoErrors.check(
      { email: demoEmail, servings: demoServings },
      {
        email: [rules.required("Enter your email."), rules.email()],
        servings: [rules.required("Servings is required."), rules.number(1, "Servings must be at least 1.")]
      }
    );

    if (isValid) {
      demoErrors.setFormError("The server said no (this is only a demo): form errors appear here, above the button.");
    }
  }

  function fakeSave() {
    setIsSaving(true);
    window.setTimeout(() => {
      setIsSaving(false);
      toast.success("Recipe saved.");
    }, 1200);
  }

  async function askToDelete() {
    const confirmed = await confirm({
      title: "Delete this recipe?",
      message: "The recipe and its steps will be deleted. This cannot be undone.",
      confirmLabel: "Delete recipe",
      tone: "danger"
    });

    if (confirmed) {
      toast.info("Deleted (this is only a demo).");
    }
  }

  return (
    <div className="page-section">
      <div className="page-heading">
        <p className="eyebrow">Design system</p>
        <h1 className="page-title">MealApp style guide</h1>
        <p className="page-description">
          The colours, text styles and components every page is built from. Rules for using them are in
          frontend/DESIGN_SYSTEM.md.
        </p>
      </div>

      <Card>
        <CardHeader title="Colours" description="Use the names, never raw hex values: bg-brand-700, text-neutral-600, border-danger-200." />
        <div className="grid gap-5 sm:grid-cols-2">
          {palettes.map((palette) => (
            <div key={palette.name}>
              <p className="text-sm font-semibold text-neutral-900">{palette.name}</p>
              <p className="text-caption">{palette.use}</p>
              <div className="mt-2 flex overflow-hidden rounded-lg border border-neutral-200">
                {palette.swatches.map((swatch) => (
                  <div key={swatch} className={`h-10 flex-1 ${swatch}`} title={swatch} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <CardHeader title="Typography" description="Inter. Bold for page titles, semibold for headings, regular for text." />
        <div className="divide-y divide-neutral-100">
          {typeScale.map((type) => (
            <div key={type.label} className="grid gap-2 py-3 sm:grid-cols-[10rem_1fr] sm:items-baseline">
              <span className="text-caption">
                {type.label} <code className="ml-1 text-neutral-400">.{type.className.split(" ")[0]}</code>
              </span>
              <span className={type.className}>{type.sample}</span>
            </div>
          ))}
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Spacing" description="Tailwind's 4px scale. These five steps cover almost everything." />
          <ul className="space-y-3">
            {spacing.map((step) => (
              <li key={step.label} className="flex items-center gap-4">
                <span className={`${step.size} shrink-0 rounded bg-brand-500`} />
                <span className="w-20 text-sm font-medium text-neutral-800">{step.label}</span>
                <span className="text-muted">{step.use}</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <CardHeader title="Corners and shadows" />
          <div className="grid grid-cols-3 gap-4 text-center text-xs text-neutral-600">
            <div><div className="mx-auto h-14 rounded-lg border border-neutral-300 bg-white shadow-card" /><p className="mt-2">rounded-lg · controls</p></div>
            <div><div className="mx-auto h-14 rounded-xl border border-neutral-200 bg-white shadow-raised" /><p className="mt-2">rounded-xl · cards</p></div>
            <div><div className="mx-auto h-14 rounded-xl bg-white shadow-overlay" /><p className="mt-2">shadow-overlay · dialogs</p></div>
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader title="Buttons" description="One primary button per area. Destructive actions use danger and ask for confirmation." />
        <div className="flex flex-wrap items-center gap-3">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
          <Button variant="danger-solid">Danger solid</Button>
          <Button disabled>Disabled</Button>
          <Button isLoading={isSaving} loadingText="Saving..." onClick={fakeSave}>
            Save (try me)
          </Button>
          <ButtonLink href="/design-system" variant="secondary">
            Link as button
          </ButtonLink>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button size="sm">Small</Button>
          <Button>Medium</Button>
          <Button size="lg">Large</Button>
        </div>
      </Card>

      <Card>
        <CardHeader title="Form fields" description="Label above, help or error below. Errors turn the field red and are read out by screen readers." />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Recipe title" placeholder="Creamy tomato pasta" hint="Shown on the recipe card." />
          <TextField label="Servings" type="number" defaultValue={0} error="Servings must be at least 1." />
          <SelectField
            label="Category"
            placeholder="Select category"
            defaultValue=""
            options={[{ value: "1", label: "Dinner" }, { value: "2", label: "Breakfast" }]}
          />
          <TextField label="Planned date" type="date" />
          <div className="sm:col-span-2">
            <TextareaField label="Description" rows={3} placeholder="A quick weeknight pasta..." />
          </div>
          <CheckboxField label="Hide completed items" hint="Checked items disappear from the list." />
          <TextField label="Disabled field" value="Can't be changed" disabled readOnly />
        </div>
      </Card>

      <Card>
        <CardHeader title="Cards" />
        <div className="grid gap-4 sm:grid-cols-3">
          <Card as="article" padding="sm">
            <h3 className="card-title">Plain card</h3>
            <p className="text-muted mt-1">Groups related content.</p>
          </Card>
          <Card as="article" padding="sm" interactive>
            <h3 className="card-title">Interactive card</h3>
            <p className="text-muted mt-1">Lifts on hover; for cards you can open.</p>
          </Card>
          <Card as="article" padding="sm">
            <div className="flex flex-wrap gap-2">
              <span className="badge-brand">Vegetarian</span>
              <span className="badge-neutral">30 min</span>
              <span className="badge-warning">Few left</span>
              <span className="badge-danger">Expired</span>
            </div>
            <p className="text-muted mt-2">Badges label a status or property.</p>
          </Card>
        </div>
      </Card>

      <Card>
        <CardHeader title="Notifications" description="Alerts stay on the page; toasts confirm an action and disappear by themselves." />
        <div className="space-y-3">
          <Alert tone="info">Your shopping list is generated from the meals in your meal plan.</Alert>
          <Alert tone="success" title="Shopping list generated">12 items from 4 recipes were added.</Alert>
          <Alert tone="warning">Some recipes have no ingredients yet.</Alert>
          <Alert tone="danger" title="Could not save the recipe">The title is already used by another recipe.</Alert>
        </div>
        <div className="mt-5 flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => toast.success("Item added to the list.")}>Show success toast</Button>
          <Button variant="secondary" onClick={() => toast.error("The item could not be saved.")}>Show error toast</Button>
          <Button variant="secondary" onClick={() => toast.info("Your session ends in 5 minutes.")}>Show info toast</Button>
        </div>
      </Card>

      <Card>
        <CardHeader
          title="States"
          description="Loading, error with Try again, empty, then the content. Every list and page uses DataState for this."
        />
        <div className="flex flex-wrap gap-2" role="group" aria-label="Choose a state to show">
          {(["loading", "error", "empty", "content"] as const).map((state) => (
            <Button key={state} size="sm" variant={demoState === state ? "primary" : "secondary"} aria-pressed={demoState === state} onClick={() => setDemoState(state)}>
              {state.charAt(0).toUpperCase() + state.slice(1)}
            </Button>
          ))}
        </div>
        <div className="mt-4">
          <DataState
            variant="inline"
            isLoading={demoState === "loading"}
            error={demoState === "error" ? "Unable to connect to the server. Please try again." : null}
            onRetry={() => setDemoState("content")}
            isEmpty={demoState === "empty"}
            loadingLabel="Loading recipes..."
            errorTitle="Recipes could not be loaded"
            emptyTitle="No recipes yet"
            emptyDescription="Recipes you save will appear here."
            emptyAction={<ButtonLink href="/recipes">Browse recipes</ButtonLink>}
          >
            <p className="rounded-lg border border-neutral-200 bg-neutral-50 p-4 text-sm text-neutral-700">The loaded content goes here.</p>
          </DataState>
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Validation"
          description="Press Save with empty or wrong values: each message appears under its field and focus moves to the first one."
        />
        <form className="grid gap-4 sm:grid-cols-2" onSubmit={submitDemoForm} noValidate>
          <TextField
            label="Email"
            type="email"
            value={demoEmail}
            error={demoErrors.fieldErrors.email}
            onChange={(event) => {
              setDemoEmail(event.target.value);
              demoErrors.clearField("email");
            }}
          />
          <TextField
            label="Servings"
            type="number"
            value={demoServings}
            error={demoErrors.fieldErrors.servings}
            onChange={(event) => {
              setDemoServings(event.target.value);
              demoErrors.clearField("servings");
            }}
          />
          <div className="space-y-4 sm:col-span-2">
            <FormError message={demoErrors.formError} />
            <Button type="submit">Save</Button>
          </div>
        </form>
      </Card>

      <Card>
        <CardHeader title="Dialogs" description="For decisions that need full attention. Escape, the close button or the backdrop cancels." />
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => setIsDialogOpen(true)}>Open dialog</Button>
          <Button variant="danger" onClick={askToDelete}>Delete with confirmation</Button>
        </div>
        <Dialog
          open={isDialogOpen}
          onClose={() => setIsDialogOpen(false)}
          title="Add to meal plan"
          description="Choose the day and how many people you are cooking for."
          footer={
            <>
              <Button variant="secondary" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
              <Button onClick={() => { setIsDialogOpen(false); toast.success("Added to your meal plan."); }}>Add</Button>
            </>
          }
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Date" type="date" />
            <TextField label="Servings" type="number" defaultValue={4} min={1} />
          </div>
        </Dialog>
      </Card>
    </div>
  );
}
