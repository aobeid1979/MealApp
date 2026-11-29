"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { getErrorMessage } from "@/lib/api/client";
import { setRedirectPath } from "@/lib/auth";
import { useSession } from "@/lib/use-session";
import { favoriteApi } from "./api";

const noFavorites = new Set<number>();

/**
 * The signed-in user's favorite recipes and a toggle for them.
 * Signed-out users who press the toggle are sent to the login page and brought back afterwards.
 */
export function useFavoriteRecipes(onMessage: (text: string) => void) {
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
          onMessage(getErrorMessage(error, "Favorite recipes could not be loaded."));
        }
      });

    return () => {
      isCurrent = false;
    };
    // onMessage is a state setter from the caller; reloading only depends on who is signed in.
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
        onMessage(isFavorite ? "Recipe removed from favorites." : "Recipe saved.");
      } catch (error) {
        onMessage(getErrorMessage(error, "Favorite status could not be updated."));
      } finally {
        setPendingRecipeId(null);
      }
    },
    [favoriteIds, onMessage, pathname, router, status]
  );

  return {
    favoriteIds: status === "authenticated" ? favoriteIds : noFavorites,
    pendingRecipeId,
    toggleFavorite
  };
}
