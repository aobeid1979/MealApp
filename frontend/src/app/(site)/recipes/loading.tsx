import { LoadingState } from "@/components/ui/States";

export default function RecipesLoading() {
  return (
    <section className="page-section">
      <LoadingState label="Loading recipes..." />
    </section>
  );
}
