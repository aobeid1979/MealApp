"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import PageHeader from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/States";
import { ErrorIcon } from "@/components/ui/icons";
import { apiRequest } from "@/lib/api/client";
import { categoryApi, ingredientApi, ingredientCategoryApi, unitApi } from "@/features/catalog/api";
import AdminIconGlyph from "@/features/admin/components/AdminIcons";
import { adminSections } from "@/features/admin/sections";
import { recipeApi } from "@/features/recipes/api";

// A count, or null when it could not be loaded.
type Counts = Partial<Record<string, string | null>>;

// Each count is loaded on its own, so one failing list does not hide the others.
const countLoaders: Record<string, () => Promise<string>> = {
  "/admin/recipes": async () => String((await recipeApi.list()).length),
  "/admin/ingredients": async () => String((await ingredientApi.list()).length),
  "/admin/categories": async () => {
    const [recipeCategories, ingredientCategories] = await Promise.all([categoryApi.list(), ingredientCategoryApi.list()]);
    return `${recipeCategories.length} + ${ingredientCategories.length}`;
  },
  "/admin/units": async () => String((await unitApi.list()).length),
  "/admin/agent-actions": async () =>
    String((await apiRequest<unknown[]>("/api/agent-actions/pending", { auth: "required" })).length)
};

const countLabels: Record<string, string> = {
  "/admin/recipes": "recipes",
  "/admin/ingredients": "ingredients",
  "/admin/categories": "recipe + ingredient categories",
  "/admin/units": "units",
  "/admin/agent-actions": "waiting for review"
};

export default function AdminOverviewPage() {
  const [counts, setCounts] = useState<Counts>({});

  useEffect(() => {
    let isCurrent = true;

    for (const [href, load] of Object.entries(countLoaders)) {
      load()
        .then((count) => isCurrent && setCounts((current) => ({ ...current, [href]: count })))
        .catch(() => isCurrent && setCounts((current) => ({ ...current, [href]: null })));
    }

    return () => {
      isCurrent = false;
    };
  }, []);

  return (
    <section className="page-section">
      <PageHeader eyebrow="Admin" title="Overview" description="What is in MealApp right now. Choose an area to manage it." />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {adminSections.map((section) => (
          <Link key={section.href} href={section.href} className="app-card interactive-card flex flex-col gap-4 p-6">
            <div className="flex items-center justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                <AdminIconGlyph icon={section.icon} />
              </span>
              <span className="text-caption">{section.group}</span>
            </div>

            <div>
              <h2 className="card-title">{section.label}</h2>
              <p className="text-muted mt-1">{section.description}</p>
            </div>

            <div className="mt-auto border-t border-neutral-100 pt-4">
              {counts[section.href] === undefined ? (
                <Skeleton className="h-7 w-16" />
              ) : counts[section.href] === null ? (
                <p className="flex items-center gap-2 text-sm text-danger-700">
                  <ErrorIcon className="h-4 w-4" />
                  The count could not be loaded.
                </p>
              ) : (
                <p>
                  <span className="text-2xl font-bold text-neutral-950">{counts[section.href]}</span>{" "}
                  <span className="text-muted">{countLabels[section.href]}</span>
                </p>
              )}
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
