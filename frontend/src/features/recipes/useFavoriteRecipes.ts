"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { setRedirectPath } from "@/lib/auth";
import { useFeedback } from "@/lib/use-feedback";
import { useSession } from "@/lib/use-session";
import { favoriteApi } from "./api";

const noFavorites = new Set<number>();

/**
 * The signed-in user's favorite recipes and a toggle for them.
 * Signed-out users who press the toggle are sent to the login page and brought back afterwards.
 * The result of each toggle is shown as a toast.
 */
export function useFavoriteRecipes() {
  const feedback = useFeedback();
  const router = useRouter();
  const pathname = usePathname();
  const { status, session } = useSession();
  const [favoriteIds, setFavoriteIds] = useState<Set<number>>(noFavorites);
  const [pendingRecipeId, setPendingRecipeId] = useState<number | null>(null);
  const token = session?.token ?? null;

  useEffect(() => {
    if (!token) {
      return;
    }

    let isCurrent = true;

    favoriteApi
      .mine()
      .then((favorites) => {
        if (isCurrent) {
          setFavoriteIds(new Set(favorites.map((favorite) => favorite.recipeId)));
        }
      })
      .catch((error: unknown) => {
        if (isCurrent) {
          feedback.fail(error, "Your favorites could not be loaded, so saved recipes are not marked.");
        }
      });

    return () => {
      isCurrent = false;
    };
    // Reloading only depends on who is signed in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const toggleFavorite = useCallback(
    async (recipeId: number) => {
      if (status !== "authenticated") {
        setRedirectPath(pathname);
        router.push("/login");
        return;
      }

      const isFavorite = favoriteIds.has(recipeId);
      setPendingRecipeId(recipeId);

      try {
        await (isFavorite ? favoriteApi.remove(recipeId) : favoriteApi.add(recipeId));
        setFavoriteIds((current) => {
          const next = new Set(current);

          if (isFavorite) {
            next.delete(recipeId);
          } else {
            next.add(recipeId);
          }

          return next;
        });
        feedback.succeed(isFavorite ? "Removed from your favorites." : "Saved to your favorites.");
      } catch (error) {
        feedback.fail(error, "Your favorites could not be updated.");
      } finally {
        setPendingRecipeId(null);
      }
    },
    [favoriteIds, feedback, pathname, router, status]
  );

  return {
    favoriteIds: status === "authenticated" ? favoriteIds : noFavorites,
    pendingRecipeId,
    toggleFavorite
  };
}
