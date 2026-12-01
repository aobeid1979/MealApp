import Notice from "@/components/ui/Notice";
import type { useFeedback } from "@/lib/use-feedback";

type ScreenHeadingProps = {
  title: string;
  description: string;
  feedback: ReturnType<typeof useFeedback>;
};

export default function ScreenHeading({ title, description, feedback }: ScreenHeadingProps) {
  return (
    <>
      <div className="page-heading">
        <p className="eyebrow">Admin</p>
        <h1 className="page-title">{title}</h1>
        <p className="page-description">{description}</p>
      </div>

      <Notice message={feedback.message} tone="success" />
      <Notice message={feedback.errorMessage} tone="error" />
    </>
  );
}
