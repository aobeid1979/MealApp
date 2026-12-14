import Alert from "./Alert";

/**
 * The message for a whole form, shown just above its submit button: for example
 * "Your email or password is wrong." Messages for single fields go under the field instead.
 */
export default function FormError({ message, className = "" }: { message: string | null | undefined; className?: string }) {
  if (!message) {
    return null;
  }

  return (
    <Alert tone="danger" className={className}>
      {message}
    </Alert>
  );
}
