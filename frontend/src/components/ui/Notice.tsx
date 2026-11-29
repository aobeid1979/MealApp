type NoticeProps = {
  message: string | null | undefined;
  tone?: "success" | "error" | "info";
  className?: string;
};

/** A status or error message. Renders nothing when there is no message. */
export default function Notice({ message, tone = "info", className = "" }: NoticeProps) {
  if (!message) {
    return null;
  }

  const toneClass =
    tone === "error"
      ? "error-panel"
      : tone === "success"
        ? "rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        : "status-panel";

  return (
    <div className={`${toneClass} ${className}`.trim()} role={tone === "error" ? "alert" : "status"}>
      {message}
    </div>
  );
}
