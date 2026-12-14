"use client";

import { FormEvent, useState } from "react";
import { Account, accountRequest, syncAccountSession } from "@/features/account/api";
import { clearAuthSession, clearRedirectPath } from "@/lib/auth";
import { useFeedback } from "@/lib/use-feedback";
import { useFormErrors } from "@/lib/use-form-errors";
import { rules } from "@/lib/validation";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import { CheckboxField, TextField } from "@/components/ui/Field";
import FormError from "@/components/ui/FormError";

type AccountSettingsProps = { account: Account; onChange: (account: Account) => void; onDeleted: () => void };

/** The settings on the profile page. Each part saves on its own and shows its own messages. */
export default function AccountSettings({ account, onChange, onDeleted }: AccountSettingsProps) {
  return (
    <section className="app-card p-6 sm:p-8">
      <h2 className="text-xl font-semibold">Account settings</h2>
      <div className="mt-5 space-y-8">
        <NameForm key={`${account.firstName}:${account.lastName}`} account={account} onChange={onChange} />
        <PreferencesForm account={account} onChange={onChange} />
        <EmailForm account={account} />
        <DeleteAccount onDeleted={onDeleted} />
      </div>
    </section>
  );
}

// Reads the text of one form field by name.
function readField(form: HTMLFormElement, name: string) {
  return String(new FormData(form).get(name) ?? "");
}

// Clears a field's error as soon as the user types in it.
function clearOnInput(clearField: (field: never) => void) {
  return (event: FormEvent<HTMLFormElement>) => {
    const name = (event.target as HTMLInputElement).name;
    if (name) clearField(name as never);
  };
}

function NameForm({ account, onChange }: Omit<AccountSettingsProps, "onDeleted">) {
  const feedback = useFeedback();
  const errors = useFormErrors(["firstName", "lastName"] as const);
  const [isSaving, setIsSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = { firstName: readField(event.currentTarget, "firstName"), lastName: readField(event.currentTarget, "lastName") };
    const isValid = errors.check(values, {
      firstName: [rules.required("First name is required."), rules.maxLength(100)],
      lastName: [rules.required("Last name is required."), rules.maxLength(100)]
    });

    if (!isValid) return;

    setIsSaving(true);

    try {
      const updated = await accountRequest<Account>("/profile", "PUT", { firstName: values.firstName.trim(), lastName: values.lastName.trim() });
      syncAccountSession(updated);
      onChange(updated);
      feedback.succeed("Name updated.");
    } catch (error) {
      errors.fail(error, "Your name could not be saved.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form onSubmit={submit} onInput={clearOnInput(errors.clearField)} className="space-y-3" noValidate>
      <h3 className="font-semibold">Your name</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField label="First name" id="firstName" name="firstName" autoComplete="given-name" required maxLength={100} defaultValue={account.firstName} error={errors.fieldErrors.firstName} />
        <TextField label="Last name" id="lastName" name="lastName" autoComplete="family-name" required maxLength={100} defaultValue={account.lastName} error={errors.fieldErrors.lastName} />
      </div>
      <FormError message={errors.formError} />
      <Button type="submit" isLoading={isSaving} loadingText="Saving...">Save name</Button>
    </form>
  );
}

function PreferencesForm({ account, onChange }: Omit<AccountSettingsProps, "onDeleted">) {
  const feedback = useFeedback();
  const errors = useFormErrors(["defaultServings"] as const);
  const [isSaving, setIsSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const defaultServings = readField(form, "defaultServings").trim();
    const isValid = errors.check(
      { defaultServings },
      {
        defaultServings: [
          (value) => (!value || (Number.isInteger(Number(value)) && Number(value) >= 1 && Number(value) <= 50) ? null : "Use a whole number from 1 to 50, or leave it empty.")
        ]
      }
    );

    if (!isValid) return;

    setIsSaving(true);

    try {
      const updated = await accountRequest<Account>("/preferences", "PUT", {
        defaultServings: defaultServings ? Number(defaultServings) : null,
        hideCompletedShoppingItems: new FormData(form).has("hideCompletedShoppingItems")
      });
      syncAccountSession(updated);
      onChange(updated);
      feedback.succeed("Preferences saved.");
    } catch (error) {
      errors.fail(error, "Your preferences could not be saved.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form onSubmit={submit} onInput={clearOnInput(errors.clearField)} className="space-y-3" noValidate>
      <h3 className="font-semibold">Meal and shopping preferences</h3>
      <TextField
        label="Default servings for recipes"
        id="defaultServings"
        name="defaultServings"
        type="number"
        min={1}
        max={50}
        defaultValue={account.preferences.defaultServings ?? ""}
        placeholder="Use each recipe’s original servings"
        hint="Leave blank to use the original recipe amount. Existing meal plans stay unchanged."
        error={errors.fieldErrors.defaultServings}
      />
      <CheckboxField
        label="Hide completed shopping items by default"
        name="hideCompletedShoppingItems"
        defaultChecked={account.preferences.hideCompletedShoppingItems}
      />
      <FormError message={errors.formError} />
      <Button type="submit" isLoading={isSaving} loadingText="Saving...">Save preferences</Button>
    </form>
  );
}

function EmailForm({ account }: { account: Account }) {
  const errors = useFormErrors(["newEmail", "currentPassword"] as const);
  const [isSaving, setIsSaving] = useState(false);
  const [sentMessage, setSentMessage] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = { newEmail: readField(form, "newEmail").trim(), currentPassword: readField(form, "currentPassword") };
    const isValid = errors.check(values, {
      newEmail: [rules.required("Enter the new email address."), rules.email()],
      currentPassword: [rules.required("Enter your current password.")]
    });

    if (!isValid) return;

    setIsSaving(true);
    setSentMessage(null);

    try {
      const result = await accountRequest<{ message: string }>("/email", "POST", values);
      setSentMessage(result.message);
      form.reset();
    } catch (error) {
      errors.fail(error, "The confirmation email could not be sent.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form onSubmit={submit} onInput={clearOnInput(errors.clearField)} className="space-y-3" noValidate>
      <h3 className="font-semibold">Change email</h3>
      <p className="text-sm text-neutral-600">
        Current email: {account.email}. We’ll send confirmation to your new address. After confirming, sign in again with the new email.
      </p>
      <TextField label="New email" id="newEmail" name="newEmail" type="email" required maxLength={254} autoComplete="email" error={errors.fieldErrors.newEmail} />
      <TextField label="Current password" id="emailPassword" name="currentPassword" type="password" autoComplete="current-password" required error={errors.fieldErrors.currentPassword} />
      {sentMessage && (
        <Alert tone="success" title="Check your new inbox" onDismiss={() => setSentMessage(null)}>
          {sentMessage}
        </Alert>
      )}
      <FormError message={errors.formError} />
      <Button type="submit" isLoading={isSaving} loadingText="Sending...">Send confirmation email</Button>
    </form>
  );
}

function DeleteAccount({ onDeleted }: { onDeleted: () => void }) {
  const errors = useFormErrors(["currentPassword", "confirmation"] as const);
  const [isOpen, setIsOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = { currentPassword: readField(event.currentTarget, "currentPassword"), confirmation: readField(event.currentTarget, "confirmation") };
    const isValid = errors.check(values, {
      currentPassword: [rules.required("Enter your current password.")],
      confirmation: [(value) => (value === "DELETE" ? null : "Type DELETE in capital letters to confirm.")]
    });

    if (!isValid) return;

    setIsDeleting(true);

    try {
      await accountRequest<{ message: string }>("", "DELETE", values);
      clearAuthSession();
      clearRedirectPath();
      onDeleted();
    } catch (error) {
      errors.fail(error, "Your account could not be deleted.");
      setIsDeleting(false);
    }
  }

  return (
    <div className="border-t border-neutral-200 pt-5">
      <h3 className="font-semibold text-danger-800">Delete account</h3>
      <p className="mt-2 text-sm text-neutral-600">
        Permanently remove your account, preferences, favorites, meal plans, shopping lists and assistant conversations. This cannot be undone.
        Emails already delivered and system backups are not removed here.
      </p>
      {!isOpen ? (
        <Button variant="danger" className="mt-3" onClick={() => setIsOpen(true)}>Delete my account</Button>
      ) : (
        <form onSubmit={submit} onInput={clearOnInput(errors.clearField)} className="mt-4 space-y-3" noValidate>
          <TextField label="Current password" id="deletePassword" name="currentPassword" type="password" required autoComplete="current-password" error={errors.fieldErrors.currentPassword} />
          <TextField label="Type DELETE to confirm" id="deleteConfirmation" name="confirmation" required autoComplete="off" error={errors.fieldErrors.confirmation} />
          <FormError message={errors.formError} />
          <div className="flex flex-wrap gap-3">
            <Button type="submit" variant="danger-solid" isLoading={isDeleting} loadingText="Deleting...">Permanently delete account</Button>
            <Button variant="secondary" onClick={() => { setIsOpen(false); errors.reset(); }} disabled={isDeleting}>Cancel</Button>
          </div>
        </form>
      )}
    </div>
  );
}
