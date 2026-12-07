"use client";

import { FormEvent, useState } from "react";
import { Account, accountRequest, syncAccountSession } from "@/features/account/api";
import { clearAuthSession, clearRedirectPath } from "@/lib/auth";
import Alert from "@/components/ui/Alert";

export default function AccountSettings({ account, onChange, onDeleted }: { account: Account; onChange: (account: Account) => void; onDeleted: () => void }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>, action: "profile" | "preferences" | "email" | "delete") {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const value = (key: string) => String(fields.get(key) ?? "");
    const body = action === "profile" ? { firstName: value("firstName").trim(), lastName: value("lastName").trim() }
      : action === "preferences" ? { defaultServings: value("defaultServings") ? Number(value("defaultServings")) : null, hideCompletedShoppingItems: fields.has("hideCompletedShoppingItems") }
      : action === "email" ? { newEmail: value("newEmail").trim(), currentPassword: value("currentPassword") }
      : { currentPassword: value("currentPassword"), confirmation: value("confirmation") };
    setBusy(true); setMessage(""); setError(false);
    try {
      if (action === "profile" || action === "preferences") {
        const updated = await accountRequest<Account>(`/${action}`, "PUT", body);
        syncAccountSession(updated); onChange(updated);
        setMessage(action === "profile" ? "Name updated." : "Preferences saved.");
      } else {
        const result = await accountRequest<{ message: string }>(action === "delete" ? "" : "/email", action === "delete" ? "DELETE" : "POST", body);
        if (action === "delete") { clearAuthSession(); clearRedirectPath(); onDeleted(); return; }
        setMessage(result.message);
        form.reset();
      }
    } catch (err) { setError(true); setMessage(err instanceof Error ? err.message : "Unable to save changes."); }
    finally { setBusy(false); }
  }

  return <section className="app-card p-6 sm:p-8">
    <h2 className="text-xl font-semibold">Account settings</h2>
    {message && <Alert tone={error ? "danger" : "success"} className="mt-4">{message}</Alert>}
    <fieldset disabled={busy} className="mt-5 space-y-8">
      <form onSubmit={event => submit(event, "profile")} className="space-y-3" key={`${account.firstName}:${account.lastName}`}>
        <h3 className="font-semibold">Your name</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label htmlFor="firstName" className="form-label">First name</label><input id="firstName" name="firstName" className="form-input" autoComplete="given-name" required maxLength={100} defaultValue={account.firstName} /></div>
          <div><label htmlFor="lastName" className="form-label">Last name</label><input id="lastName" name="lastName" className="form-input" autoComplete="family-name" required maxLength={100} defaultValue={account.lastName} /></div>
        </div><button className="primary-button" type="submit">Save name</button>
      </form>
      <form onSubmit={event => submit(event, "preferences")} className="space-y-3">
        <h3 className="font-semibold">Meal and shopping preferences</h3>
        <label className="form-label" htmlFor="defaultServings">Default servings for recipes</label>
        <input id="defaultServings" name="defaultServings" className="form-input" type="number" min={1} max={50} defaultValue={account.preferences.defaultServings ?? ""} placeholder="Use each recipe’s original servings" />
        <p className="text-sm text-slate-600">Leave blank to use the original recipe amount. Existing meal plans stay unchanged.</p>
        <label className="flex items-center gap-2"><input type="checkbox" name="hideCompletedShoppingItems" defaultChecked={account.preferences.hideCompletedShoppingItems} /> Hide completed shopping items by default</label>
        <button className="primary-button" type="submit">Save preferences</button>
      </form>
      <form onSubmit={event => submit(event, "email")} className="space-y-3">
        <h3 className="font-semibold">Change email</h3>
        <p className="text-sm text-slate-600">Current email: {account.email}. We’ll send confirmation to your new address. After confirming, sign in again with the new email.</p>
        <label className="form-label" htmlFor="newEmail">New email</label><input id="newEmail" name="newEmail" className="form-input" type="email" required maxLength={254} autoComplete="email" />
        <label className="form-label" htmlFor="emailPassword">Current password</label><input id="emailPassword" name="currentPassword" className="form-input" type="password" autoComplete="current-password" required />
        <button className="primary-button" type="submit">Send confirmation email</button>
      </form>
      <div className="border-t border-slate-200 pt-5">
        <h3 className="font-semibold text-red-800">Delete account</h3>
        <p className="mt-2 text-sm text-slate-600">Permanently remove your account, preferences, favorites, meal plans, shopping lists and assistant conversations. This cannot be undone. Emails already delivered and system backups are not removed here.</p>
        {!deleting ? <button type="button" className="danger-button mt-3" onClick={() => setDeleting(true)}>Delete my account</button>
          : <form onSubmit={event => submit(event, "delete")} className="mt-4 space-y-3">
            <label htmlFor="deletePassword" className="form-label">Current password</label><input id="deletePassword" name="currentPassword" type="password" className="form-input" required autoComplete="current-password" />
            <label htmlFor="deleteConfirmation" className="form-label">Type DELETE to confirm</label><input id="deleteConfirmation" name="confirmation" className="form-input" required pattern="DELETE" autoComplete="off" />
            <div className="flex gap-3"><button type="submit" className="danger-button">Permanently delete account</button><button type="button" className="secondary-button" onClick={() => setDeleting(false)}>Cancel</button></div>
          </form>}
      </div>
    </fieldset>
    {busy && <p role="status" className="mt-3 text-sm">Saving…</p>}
  </section>;
}
