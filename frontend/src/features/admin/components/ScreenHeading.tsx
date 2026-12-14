import PageHeader from "@/components/ui/PageHeader";

type ScreenHeadingProps = {
  title: string;
  description: string;
};

export default function ScreenHeading({ title, description }: ScreenHeadingProps) {
  return <PageHeader eyebrow="Admin" title={title} description={description} />;
}
