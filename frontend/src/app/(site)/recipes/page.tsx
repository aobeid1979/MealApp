"use client";

import { useEffect, useState } from "react";
import Alert from "@/components/ui/Alert";
import Button, { ButtonLink } from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import { TextField } from "@/components/ui/Field";
import PageHeader from "@/components/ui/PageHeader";
import { DataState } from "@/components/ui/States";
import { getErrorMessage } from "@/lib/api/client";
import type { Category, Recipe } from "@/lib/api/types";
import { categoryApi } from "@/features/catalog/api";
import { searchRecipes } from "@/features/recipes/api";
import RecipeCard from "@/features/recipes/components/RecipeCard";
import { useFavoriteRecipes } from "@/features/recipes/useFavoriteRecipes";

function getCategoryIdFromUrl() {
  const categoryId = new URLSearchParams(window.location.search).get("categoryId");
  const parsedCategoryId = Number(categoryId);

  return categoryId && Number.isInteger(parsedCategoryId) && parsedCategoryId > 0
    ? parsedCategoryId
    : null;
}

export default function RecipesPage() {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [categoryErrorMessage, setCategoryErrorMessage] = useState<string | null>(null);
  // Raised by "Try again" to load the recipes or categories once more.
  const [recipeAttempt, setRecipeAttempt] = useState(0);
  const [categoryAttempt, setCategoryAttempt] = useState(0);
  const [searchText, setSearchText] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
  const [isCategoryFilterReady, setIsCategoryFilterReady] = useState(false);
  const { favoriteIds, pendingRecipeId, toggleFavorite } = useFavoriteRecipes();

  useEffect(() => {
    const syncCategoryFilter = window.setTimeout(() => {
      setSelectedCategoryId(getCategoryIdFromUrl());
      setIsCategoryFilterReady(true);
    }, 0);

    return () => window.clearTimeout(syncCategoryFilter);
  }, []);

  useEffect(() => {
    async function fetchCategories() {
      try {
        setCategoryErrorMessage(null);
        setCategories(await categoryApi.list());
      } catch (error) {
        setCategoryErrorMessage(getErrorMessage(error, "The categories could not be loaded."));
      }
    }

    fetchCategories();
  }, [categoryAttempt]);

  useEffect(() => {
    async function fetchRecipes() {
      try {
        setIsLoading(true);
        setErrorMessage(null);

        setRecipes(await searchRecipes({ search: searchText, categoryId: selectedCategoryId }));
      } catch (error) {
        setErrorMessage(getErrorMessage(error, "The recipes could not be loaded."));
      } finally {
        setIsLoading(false);
      }
    }

    if (!isCategoryFilterReady) {
      return;
    }

    const debounceTimer = window.setTimeout(fetchRecipes, 400);

    return () => window.clearTimeout(debounceTimer);
  }, [isCategoryFilterReady, searchText, selectedCategoryId, recipeAttempt]);

  function handleSearchChange(value: string) {
    setSearchText(value);
    setIsLoading(true);
  }

  function handleCategoryChange(categoryId: number | null) {
    setSelectedCategoryId(categoryId);
    setIsLoading(true);

    const queryParams = new URLSearchParams(window.location.search);

    if (categoryId) {
      queryParams.set("categoryId", categoryId.toString());
    } else {
      queryParams.delete("categoryId");
    }

    const queryString = queryParams.toString();
    window.history.pushState(null, "", queryString ? `/recipes?${queryString}` : "/recipes");
  }

  function handleToggleFavorite(recipeId: number) {
    void toggleFavorite(recipeId);
  }

  function retryRecipes() {
    setIsLoading(true);
    setRecipeAttempt((attempt) => attempt + 1);
  }

  const isFiltered = searchText.trim().length > 0 || selectedCategoryId !== null;
  const selectedCategoryName = categories.find((category) => category.id === selectedCategoryId)?.name;

  return (
    <section className="page-section">
      <PageHeader
        eyebrow="Recipes"
        title="Browse meal ideas"
        description="Find a recipe by name or category, save your favourites and add them to your meal plan."
        actions={
          <div className="w-full sm:w-72">
            <TextField
              id="search"
              label="Search recipes"
              type="search"
              placeholder="Search by name"
              value={searchText}
              onChange={(event) => handleSearchChange(event.target.value)}
            />
          </div>
        }
      />

      <Card padding="sm">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm font-semibold text-neutral-900">Categories</p>
          <p className="text-muted">
            {selectedCategoryId ? `Showing ${selectedCategoryName ?? "selected category"} recipes` : "Showing all recipes"}
          </p>
        </div>
        {categoryErrorMessage && (
          <Alert tone="warning" title="Categories could not be loaded" className="mt-3">
            <p>You can still search all recipes. {categoryErrorMessage}</p>
            <Button variant="secondary" size="sm" className="mt-3" onClick={() => setCategoryAttempt((attempt) => attempt + 1)}>
              Try again
            </Button>
          </Alert>
        )}

        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Filter by category">
          <Button
            size="sm"
            variant={selectedCategoryId === null ? "primary" : "secondary"}
            aria-pressed={selectedCategoryId === null}
            onClick={() => handleCategoryChange(null)}
          >
            All recipes
          </Button>
          {categories.map((category) => (
            <Button
              key={category.id}
              size="sm"
              variant={selectedCategoryId === category.id ? "primary" : "secondary"}
              aria-pressed={selectedCategoryId === category.id}
              onClick={() => handleCategoryChange(category.id)}
            >
              {category.name}
            </Button>
          ))}
        </div>
      </Card>

      <DataState
        isLoading={isLoading}
        error={errorMessage}
        onRetry={retryRecipes}
        isEmpty={recipes.length === 0}
        loadingLabel="Loading recipes..."
        errorTitle="Recipes could not be loaded"
        emptyTitle={isFiltered ? "No recipes found" : "No recipes yet"}
        emptyDescription={
          isFiltered
            ? "Try another search term, choose another category, or show all recipes."
            : "Recipes created from the Admin dashboard will appear here for everyone to browse."
        }
        emptyAction={
          isFiltered ? (
            <div className="flex flex-wrap justify-center gap-3">
              {searchText.trim() && (
                <Button variant="secondary" onClick={() => handleSearchChange("")}>
                  Clear search
                </Button>
              )}
              {selectedCategoryId && <Button onClick={() => handleCategoryChange(null)}>All recipes</Button>}
            </div>
          ) : (
            <ButtonLink href="/admin">Go to Admin Dashboard</ButtonLink>
          )
        }
      >
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {recipes.map((recipe) => (
            <RecipeCard
              key={recipe.id}
              recipe={recipe}
              headingLevel="h2"
              favorite={{
                isFavorite: favoriteIds.has(recipe.id),
                isPending: pendingRecipeId === recipe.id,
                onToggle: handleToggleFavorite
              }}
            />
          ))}
        </div>
      </DataState>
    </section>
  );
}
