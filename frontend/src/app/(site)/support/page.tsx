"use client";

import Link from "next/link";
import { FormEvent, useRef, useState } from "react";
import { setRedirectPath } from "@/lib/auth";
import { useSession } from "@/lib/use-session";
import { useFormErrors } from "@/lib/use-form-errors";
import { rules } from "@/lib/validation";
import { supportApi } from "@/features/account/api";
import PageHeader from "@/components/ui/PageHeader";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import { TextareaField, TextField } from "@/components/ui/Field";
import FormError from "@/components/ui/FormError";

const FIELDS = ["title", "description", "name", "email", "phone", "image"] as const;
type Field = (typeof FIELDS)[number];

export default function SupportPage() {
  const imageInputRef = useRef<HTMLInputElement>(null);
  const { session } = useSession();
  const isLoggedIn = session !== null;
  const userName = session?.name ?? null;
  const userEmail = session?.email ?? null;
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const errors = useFormErrors<Field>(FIELDS);
  const [isSent, setIsSent] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSent(false);

    const isValid = errors.check(
      { title, description, name: guestName, email: guestEmail, phone: guestPhone, image: "" },
      {
        title: [rules.required("Title is required.")],
        description: [rules.required("Description is required.")],
        ...(isLoggedIn
          ? {}
          : {
              email: [
                (value: string) =>
                  value.trim() || guestPhone.trim() ? null : "Add an email or a phone number so we can reply.",
                rules.email()
              ]
            })
      }
    );

    if (!isValid) {
      return;
    }

    setIsSubmitting(true);

    try {
      const formData = new FormData();
      formData.append("title", title.trim());
      formData.append("description", description.trim());

      if (image) {
        formData.append("image", image);
      }

      if (!isLoggedIn) {
        if (guestName.trim()) {
          formData.append("name", guestName.trim());
        }

        if (guestEmail.trim()) {
          formData.append("email", guestEmail.trim());
        }

        if (guestPhone.trim()) {
          formData.append("phone", guestPhone.trim());
        }
      }

      await supportApi.send(formData);

      setTitle("");
      setDescription("");
      setImage(null);

      if (!isLoggedIn) {
        setGuestName("");
        setGuestEmail("");
        setGuestPhone("");
      }

      if (imageInputRef.current) {
        imageInputRef.current.value = "";
      }

      errors.reset();
      setIsSent(true);
    } catch (error) {
      errors.fail(error, "Your support request could not be sent.");
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleLoginClick() {
    setRedirectPath("/support");
  }

  // Updates one field and removes its error while the user types.
  function change(field: Field, set: (value: string) => void) {
    return (event: { target: { value: string } }) => {
      set(event.target.value);
      errors.clearField(field);
      if (field === "phone") errors.clearField("email");
    };
  }

  return (
    <section className="page-section">
      <PageHeader
        eyebrow="Support"
        title="How can we help?"
        description="Send a support request, share feedback, or describe a problem you found while using MealApp."
      />

      <div className="grid gap-6 lg:grid-cols-[1.4fr_0.8fr]">
        <form className="app-card space-y-5 p-6 sm:p-8" onSubmit={handleSubmit} noValidate>
          {isSent && (
            <Alert tone="success" title="Your request has been sent" onDismiss={() => setIsSent(false)}>
              Thank you. Support will reply {isLoggedIn ? "to your account email" : "using the contact details you gave"}.
            </Alert>
          )}

          {isLoggedIn ? (
            <div className="rounded-lg border border-brand-200 bg-brand-50 p-4 text-sm text-brand-800">
              You are contacting support as {userName || userEmail || "your account"}.
              {userEmail && <span className="block font-medium">{userEmail}</span>}
            </div>
          ) : (
            <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-4">
              <p className="text-sm font-semibold text-neutral-950">Contact information</p>
              <p className="mt-2 text-sm leading-6 text-neutral-600">Add an email or phone number so support can reply to you.</p>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <TextField
                    label="Name"
                    id="support-guest-name"
                    name="guestName"
                    type="text"
                    autoComplete="name"
                    value={guestName}
                    error={errors.fieldErrors.name}
                    onChange={change("name", setGuestName)}
                    placeholder="Your name"
                  />
                </div>
                <TextField
                  label="Email"
                  id="support-guest-email"
                  name="guestEmail"
                  type="email"
                  autoComplete="email"
                  value={guestEmail}
                  error={errors.fieldErrors.email}
                  onChange={change("email", setGuestEmail)}
                  placeholder="you@example.com"
                />
                <TextField
                  label="Phone number"
                  id="support-guest-phone"
                  name="guestPhone"
                  type="tel"
                  autoComplete="tel"
                  value={guestPhone}
                  error={errors.fieldErrors.phone}
                  onChange={change("phone", setGuestPhone)}
                  placeholder="+46..."
                />
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <p className="text-sm text-neutral-600">Already have an account?</p>
                <Link href="/login" onClick={handleLoginClick} className="secondary-button">
                  Log in
                </Link>
              </div>
            </div>
          )}

          <TextField
            label="Title"
            id="support-title"
            maxLength={200}
            name="title"
            type="text"
            value={title}
            error={errors.fieldErrors.title}
            onChange={change("title", setTitle)}
            placeholder="Short summary"
          />

          <TextareaField
            label="Description"
            id="support-description"
            maxLength={10000}
            name="description"
            rows={7}
            value={description}
            error={errors.fieldErrors.description}
            onChange={change("description", setDescription)}
            className="resize-y"
            placeholder="Tell us what happened or what you need help with."
          />

          <TextField
            label="Image"
            id="support-image"
            name="image"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            ref={imageInputRef}
            hint="Optional screenshot or image: PNG, JPEG or WebP."
            error={errors.fieldErrors.image}
            onChange={(event) => {
              setImage(event.target.files?.[0] ?? null);
              errors.clearField("image");
            }}
            className="file:mr-4 file:rounded-md file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-brand-800 hover:file:bg-brand-100"
          />

          <FormError message={errors.formError} />

          <Button type="submit" isLoading={isSubmitting} loadingText="Sending...">
            Send
          </Button>
        </form>

        <aside className="app-card h-fit p-6 sm:p-8">
          <p className="text-sm font-semibold text-slate-950">
            Support address
          </p>
          <a
            href="mailto:meallist.support@gmail.com"
            className="touch-target mt-2 inline-flex text-sm font-medium text-emerald-700 transition hover:text-emerald-800"
          >
            meallist.support@gmail.com
          </a>

          <div className="mt-6 border-t border-slate-200 pt-6">
            <p className="text-sm font-semibold text-slate-950">Before you send</p>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Include the page you were using, what you expected to happen, and
              what happened instead.
            </p>
          </div>

          <Link href="/" className="secondary-button mt-6">
            Back to Home
          </Link>
        </aside>
      </div>
    </section>
  );
}
