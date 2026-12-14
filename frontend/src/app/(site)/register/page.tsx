"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { authApi } from "@/features/account/api";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import FormError from "@/components/ui/FormError";
import { useFormErrors } from "@/lib/use-form-errors";
import { rules, type Schema } from "@/lib/validation";

// Keep this in sync with the registration rule in AuthController.
const MINIMUM_AGE = 18;

const FIELDS = ["firstName", "lastName", "email", "dateOfBirth", "password", "confirmPassword"] as const;
type Field = (typeof FIELDS)[number];

export default function RegisterPage() {
  const router = useRouter();
  const [values, setValues] = useState<Record<Field, string>>({
    firstName: "",
    lastName: "",
    email: "",
    dateOfBirth: "",
    password: "",
    confirmPassword: ""
  });
  const errors = useFormErrors<Field>(FIELDS);
  const [isRegistered, setIsRegistered] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Props for one field: its value, its error, and clearing the error while the user types.
  function field(name: Field) {
    return {
      value: values[name],
      error: errors.fieldErrors[name],
      onChange: (event: { target: { value: string } }) => {
        setValues((current) => ({ ...current, [name]: event.target.value }));
        errors.clearField(name);
      }
    };
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!errors.check(values, registerSchema(values))) {
      return;
    }

    setIsSubmitting(true);

    try {
      const result = await authApi.register({
        firstName: values.firstName.trim(),
        lastName: values.lastName.trim(),
        email: values.email.trim(),
        password: values.password,
        dateOfBirth: values.dateOfBirth
      });

      if (result.requiresEmailVerification) {
        // Next step: enter the 6-digit code that was sent to the user's email.
        router.push(`/verify-email?email=${encodeURIComponent(values.email.trim())}&registered=1`);
        return;
      }

      setIsRegistered(true);
      setTimeout(() => {
        router.push("/login");
      }, 2500);
    } catch (error) {
      errors.fail(
        error instanceof TypeError ? new Error("Unable to connect to the server. Please try again.") : error,
        "Registration failed."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="app-card mx-auto max-w-md p-6 sm:p-8">
      <p className="eyebrow">Account</p>
      <h1 className="page-title">Register</h1>
      <p className="mt-3 text-sm leading-6 text-slate-700">
        Create an account so you can save recipes and meal plans.
      </p>

      {isRegistered ? (
        <Alert tone="success" title="Your account is ready" className="mt-6">
          Taking you to the login page...
        </Alert>
      ) : (
        <form className="mt-6 space-y-4" onSubmit={handleSubmit} noValidate>
          <TextField label="First name" id="first-name" type="text" autoComplete="given-name" required {...field("firstName")} />
          <TextField label="Last name" id="last-name" type="text" autoComplete="family-name" required {...field("lastName")} />
          <TextField label="Email" id="email" type="email" autoComplete="email" required {...field("email")} />
          <TextField
            label="Date of birth"
            id="date-of-birth"
            type="date"
            max={getTodayString()}
            hint={`You must be at least ${MINIMUM_AGE} years old. Only used to check your age; it is not saved.`}
            required
            {...field("dateOfBirth")}
          />
          <TextField label="Password" id="password" type="password" autoComplete="new-password" required {...field("password")} />
          <TextField
            label="Confirm password"
            id="confirm-password"
            type="password"
            autoComplete="new-password"
            required
            {...field("confirmPassword")}
          />

          <FormError message={errors.formError} />

          <Button type="submit" isLoading={isSubmitting} loadingText="Creating account..." className="w-full">
            Register
          </Button>
        </form>
      )}
    </section>
  );
}

function registerSchema(values: Record<Field, string>): Schema<Field> {
  return {
    firstName: [rules.required("First name is required.")],
    lastName: [rules.required("Last name is required.")],
    email: [rules.required("Email is required."), rules.email()],
    dateOfBirth: [
      rules.required("Date of birth is required."),
      (value) => {
        const age = calculateAge(value);

        if (age === null || age > 120) {
          return "Enter a valid date of birth.";
        }

        return age < MINIMUM_AGE ? `You must be at least ${MINIMUM_AGE} years old to register.` : null;
      }
    ],
    password: [rules.required("Password is required.")],
    confirmPassword: [
      rules.required("Type the password again."),
      rules.matches(() => values.password, "The passwords do not match.")
    ]
  };
}

// Today's date as "YYYY-MM-DD" in the user's local time (for the date picker's max value).
function getTodayString() {
  return new Date().toISOString().slice(0, 10);
}

// Whole years between a "YYYY-MM-DD" birth date and today; null if the date is invalid or in the future.
function calculateAge(dateOfBirth: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateOfBirth);

  if (!match) {
    return null;
  }

  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const today = new Date();
  const todayYear = today.getUTCFullYear();
  const todayMonth = today.getUTCMonth() + 1;
  const todayDay = today.getUTCDate();

  if (year > todayYear || (year === todayYear && (month > todayMonth || (month === todayMonth && day > todayDay)))) {
    return null;
  }

  let age = todayYear - year;

  if (todayMonth < month || (todayMonth === month && todayDay < day)) {
    age--;
  }

  return age;
}
