import Notice from "@/components/ui/Notice";
import type { useFeedback } from "@/lib/use-feedback";
import PageHeader from "@/components/ui/PageHeader";

type ScreenHeadingProps = {
  title: string;
  description: string;
  feedback: ReturnType<typeof useFeedback>;
};

export default function ScreenHeading({ title, description, feedback }: ScreenHeadingProps) {
  return (
    <>
      <PageHeader eyebrow="Admin" title={title} description={description} />

      <Notice message={feedback.message} tone="success" />
      <Notice message={feedback.errorMessage} tone="error" />
    </>
  );
}
