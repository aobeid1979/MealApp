"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import Alert from "@/components/ui/Alert";
import Button, { ButtonLink } from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import { SelectField, TextField } from "@/components/ui/Field";
import PageHeader from "@/components/ui/PageHeader";
import Pagination from "@/components/ui/Pagination";
import { DataState, LoadingState } from "@/components/ui/States";
import { getErrorMessage, isAbortError } from "@/lib/api/client";
import type { RecipePage } from "@/lib/api/types";
import { useAsyncList } from "@/lib/use-async-list";
import { categoryApi } from "@/features/catalog/api";
import { browseRecipes } from "@/features/recipes/api";
import {
  DEFAULT_FILTERS,
  SORT_OPTIONS,
  TIME_OPTIONS,
  filtersToQuery,
  hasActiveFilters,
  readFilters,
  type BrowseFilters,
  type RecipeSort
} from "@/features/recipes/browse-params";
import RecipeCard from "@/features/recipes/components/RecipeCard";
import { useFavoriteRecipes } from "@/features/recipes/useFavoriteRecipes";

const PAGE_SIZE = 12;
const SEARCH_DELAY_MS = 350;

// useSearchParams needs a Suspense boundary, so the page can be prepared before the address is known.
export default function RecipesPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading recipes..." />}>
      <RecipeBrowser />
    </Suspense>
  );
}

type LoadResult = { key: string; page: RecipePage | null; error: string | null };

// Filters only change the "?…" part of this page's address, so the browser's own history is used:
// Next.js keeps useSearchParams in step with it, and no server round trip is needed.
// (router.push to the same page with a different query did not finish after a full page load with filters.)
function setAddress(href: string, mode: "push" | "replace") {
  if (mode === "push") {
    window.history.pushState(null, "", href);
  } else {
    window.history.replaceState(null, "", href);
  }
}

function RecipeBrowser() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const filters = useMemo(() => readFilters(searchParams), [searchParams]);
  const query = filtersToQuery(filters);

  const categories = useAsyncList(categoryApi.list, "The categories could not be loaded.");
  const { favoriteIds, pendingRecipeId, toggleFavorite } = useFavoriteRecipes();

  // ----- The search box: typed text goes into the address after a short pause -----
  const [searchText, setSearchText] = useState(filters.search);
  const [pushedSearch, setPushedSearch] = useState(filters.search);
  const [seenUrlSearch, setSeenUrlSearch] = useState(filters.search);

  // Back/Forward changed the search in the address: show it in the box (but not our own updates).
  if (filters.search !== seenUrlSearch) {
    setSeenUrlSearch(filters.search);
    if (filters.search !== pushedSearch) {
      setSearchText(filters.search);
      setPushedSearch(filters.search);
    }
  }

  function hrefFor(changes: Partial<BrowseFilters>) {
    return `${pathname}${filtersToQuery({ ...filters, ...changes })}`;
  }

  // A filter change starts again at page 1 and is a step in the history, so Back undoes it.
  function applyFilters(changes: Partial<BrowseFilters>) {
    setAddress(hrefFor({ ...changes, page: 1 }), "push");
  }

  function clearFilters() {
    setSearchText("");
    setPushedSearch("");
    setAddress(`${pathname}${filtersToQuery({ ...DEFAULT_FILTERS, sort: filters.sort })}`, "push");
  }

  useEffect(() => {
    const typed = searchText.trim();

    if (typed === filters.search) {
      return;
    }

    const timer = window.setTimeout(() => {
      setPushedSearch(typed);
      // Starting a new search is a step in the history; refining it replaces that step,
      // so Back does not go through every letter typed.
      setAddress(hrefFor({ search: typed, page: 1 }), filters.search ? "replace" : "push");
    }, SEARCH_DELAY_MS);

    return () => window.clearTimeout(timer);
    // hrefFor only depends on the current filters, which are listed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchText, filters]);

  // ----- Loading one page of recipes for the filters in the address -----
  const [attempt, setAttempt] = useState(0);
  const loadKey = `${query}#${attempt}`;
  const [result, setResult] = useState<LoadResult | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    browseRecipes(filters, PAGE_SIZE, controller.signal)
      .then((page) => setResult({ key: loadKey, page, error: null }))
      .catch((error) => {
        if (!isAbortError(error)) {
          setResult({ key: loadKey, page: null, error: getErrorMessage(error, "The recipes could not be loaded.") });
        }
      });

    // A newer address replaces this request; its late answer is ignored.
    return () => controller.abort();
  }, [filters, loadKey]);

  const isLoading = result?.key !== loadKey;
  const page = result?.page ?? null;

  // The server corrects a page number that is too high; show that page's address too.
  useEffect(() => {
    if (!isLoading && page && page.page !== filters.page) {
      setAddress(hrefFor({ page: page.page }), "replace");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading, page, filters.page]);

  const isFiltered = hasActiveFilters(filters);
  const categoryName = categories.items.find((category) => category.id === filters.categoryId)?.name;
  const firstShown = page && page.totalCount > 0 ? (page.page - 1) * page.pageSize + 1 : 0;
  const lastShown = page ? firstShown + page.items.length - 1 : 0;

  return (
    <section className="page-section">
      <PageHeader
        eyebrow="Recipes"
        title="Browse meal ideas"
        description="Find a recipe by name, category or cooking time, save your favourites and add them to your meal plan."
        actions={
          <div className="w-full sm:w-72">
            <TextField
              id="search"
              label="Search recipes"
              type="search"
              placeholder="Search by name"
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
            />
          </div>
        }
      />

      <Card padding="sm">
        <div className="space-y-5">
          <div>
            <p className="text-sm font-semibold text-neutral-900" id="category-filter-label">
              Category
            </p>
            {categories.error && (
              <Alert tone="warning" title="Categories could not be loaded" className="mt-3">
                <p>You can still search all recipes. {categories.error}</p>
                <Button variant="secondary" size="sm" className="mt-3" onClick={() => void categories.reload()}>
                  Try again
                </Button>
              </Alert>
            )}
            <div className="mt-3 flex flex-wrap gap-2" role="group" aria-labelledby="category-filter-label">
              <FilterChip isActive={filters.categoryId === null} onClick={() => applyFilters({ categoryId: null })}>
                All recipes
              </FilterChip>
              {categories.items.map((category) => (
                <FilterChip
                  key={category.id}
                  isActive={filters.categoryId === category.id}
                  onClick={() => applyFilters({ categoryId: category.id })}
                >
                  {category.name}
                </FilterChip>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-sm font-semibold text-neutral-900" id="time-filter-label">
                Total time
              </p>
              <div className="mt-3 flex flex-wrap gap-2" role="group" aria-labelledby="time-filter-label">
                {TIME_OPTIONS.map((option) => (
                  <FilterChip
                    key={option.label}
                    isActive={filters.maxTotalMinutes === option.value}
                    onClick={() => applyFilters({ maxTotalMinutes: option.value })}
                  >
                    {option.label}
                  </FilterChip>
                ))}
              </div>
            </div>

            <div className="md:w-56">
              <SelectField
                id="sort"
                label="Sort by"
                value={filters.sort}
                onChange={(event) => applyFilters({ sort: event.target.value as RecipeSort })}
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </SelectField>
            </div>
          </div>
        </div>
      </Card>

      <div id="recipe-results" className="flex scroll-mt-24 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between" aria-live="polite">
        <p className="text-sm text-neutral-600">
          {page && !isLoading
            ? page.totalCount === 0
              ? "No recipes match."
              : `Showing ${firstShown}–${lastShown} of ${page.totalCount} ${page.totalCount === 1 ? "recipe" : "recipes"}${
                  categoryName ? ` in ${categoryName}` : ""
                }${filters.search ? ` matching “${filters.search}”` : ""}.`
            : isLoading && page
              ? "Updating..."
              : ""}
        </p>
        {isFiltered && (
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            Clear filters
          </Button>
        )}
      </div>

      <DataState
        // Keep the previous page on screen (dimmed) while the next one loads.
        isLoading={isLoading && !page}
        error={!isLoading ? result?.error : null}
        onRetry={() => setAttempt((count) => count + 1)}
        isEmpty={!!page && page.items.length === 0}
        loadingLabel="Loading recipes..."
        errorTitle="Recipes could not be loaded"
        emptyTitle={isFiltered ? "No recipes found" : "No recipes yet"}
        emptyDescription={
          isFiltered
            ? "Try another search word, a longer cooking time or another category."
            : "Recipes created from the Admin dashboard will appear here for everyone to browse."
        }
        emptyAction={
          isFiltered ? (
            <Button onClick={clearFilters}>Show all recipes</Button>
          ) : (
            <ButtonLink href="/admin">Go to Admin Dashboard</ButtonLink>
          )
        }
      >
        <div
          className={`grid gap-5 transition-opacity sm:grid-cols-2 lg:grid-cols-4 ${isLoading ? "opacity-60" : ""}`}
          aria-busy={isLoading || undefined}
        >
          {page?.items.map((recipe) => (
            <RecipeCard
              key={recipe.id}
              recipe={recipe}
              headingLevel="h2"
              favorite={{
                isFavorite: favoriteIds.has(recipe.id),
                isPending: pendingRecipeId === recipe.id,
                onToggle: (recipeId) => void toggleFavorite(recipeId)
              }}
            />
          ))}
        </div>
      </DataState>

      {page && !isLoading && (
        <Pagination
          page={page.page}
          totalPages={page.totalPages}
          hrefFor={(pageNumber) => hrefFor({ page: pageNumber })}
          label="Recipe pages"
          onNavigate={(pageNumber) => {
            setAddress(hrefFor({ page: pageNumber }), "push");
            // Start the new page at the top of the list.
            document.getElementById("recipe-results")?.scrollIntoView({ block: "start" });
          }}
        />
      )}
    </section>
  );
}

function FilterChip({ isActive, onClick, children }: { isActive: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <Button size="sm" variant={isActive ? "primary" : "secondary"} aria-pressed={isActive} onClick={onClick}>
      {children}
    </Button>
  );
}
