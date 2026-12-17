import type { Recipe } from "@/lib/api/types";
import Button, { ButtonLink } from "@/components/ui/Button";
import { hasUsableImage } from "../image";
import { formatMinutes } from "../format";

type RecipeCardProps = {
  recipe: Recipe;
  /** Heading level of the title, so the page outline stays correct. */
  headingLevel?: "h2" | "h3";
  /** Pass these to show the Save / Saved button. */
  favorite?: {
    isFavorite: boolean;
    isPending: boolean;
    onToggle: (recipeId: number) => void;
  };
};

/** The recipe tile used on the home page and in the recipe list. */
export default function RecipeCard({ recipe, headingLevel: Heading = "h3", favorite }: RecipeCardProps) {
  return (
    <article className="app-card interactive-card flex flex-col overflow-hidden">
      {hasUsableImage(recipe.imageUrl) ? (
        <div
          className="h-44 bg-cover bg-center"
          style={{ backgroundImage: `url(${recipe.imageUrl})` }}
          role="img"
          aria-label={recipe.title}
        />
      ) : (
        <div className="flex h-44 items-center justify-center bg-brand-50 text-sm font-medium text-brand-700" aria-hidden>
          No image yet
        </div>
      )}

      <div className="flex flex-1 flex-col gap-4 p-4">
        <div className="flex-1">
          <p className="eyebrow">{recipe.categoryName ?? "Recipe"}</p>
          <Heading className="card-title mt-1">{recipe.title}</Heading>
          <p className="text-muted mt-2 line-clamp-3">{recipe.description ?? "A meal ready to add to your plan."}</p>
        </div>

        <dl className="grid grid-cols-2 gap-3 border-t border-neutral-100 pt-4 text-sm text-neutral-700">
          <div>
            <dt className="text-caption font-semibold uppercase tracking-wide">Servings</dt>
            <dd>{recipe.servings}</dd>
          </div>
          <div>
            {/* Preparation + cooking, the same time the recipe filter uses. */}
            <dt className="text-caption font-semibold uppercase tracking-wide">Total time</dt>
            <dd>{formatMinutes(recipe.preparationTimeMinutes + recipe.cookingTimeMinutes)}</dd>
          </div>
        </dl>

        <div className="flex flex-col gap-2">
          <ButtonLink href={`/recipes/${recipe.id}`} className="w-full">
            View recipe
          </ButtonLink>
          {favorite && (
            <Button
              variant={favorite.isFavorite ? "primary" : "secondary"}
              className="w-full"
              isLoading={favorite.isPending}
              loadingText="Saving..."
              onClick={() => favorite.onToggle(recipe.id)}
              aria-pressed={favorite.isFavorite}
            >
              {favorite.isFavorite ? "♥ Saved" : "♡ Save"}
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}
