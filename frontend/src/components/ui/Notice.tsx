import Alert from "./Alert";

type NoticeProps = {
  message: string | null | undefined;
  tone?: "success" | "error" | "info";
  className?: string;
};

/** A one-line message shown at the top of a screen. Renders nothing when there is no message. */
export default function Notice({ message, tone = "info", className = "" }: NoticeProps) {
  if (!message) {
    return null;
  }

  return (
    <Alert tone={tone === "error" ? "danger" : tone} className={className}>
      {message}
    </Alert>
  );
}
