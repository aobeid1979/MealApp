"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Button from "@/components/ui/Button";
import type { RecipeDetailsIngredient, RecipeStep } from "@/lib/api/types";
import IngredientChecklist from "./IngredientChecklist";

type CookingModeProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  servings: number;
  steps: RecipeStep[];
  ingredients: RecipeDetailsIngredient[];
  checked: Set<string>;
  onToggleIngredient: (key: string) => void;
};

// Asks the browser to keep the screen on while cooking. Not every browser supports it; then nothing happens.
function useScreenWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) {
      return;
    }

    let lock: WakeLockSentinel | null = null;
    let released = false;

    async function request() {
      try {
        lock = await navigator.wakeLock.request("screen");
      } catch {
        // For example when the battery saver is on. Cooking mode still works.
      }
    }

    // The browser drops the lock when the tab is hidden; take it again when the cook comes back.
    function onVisibilityChange() {
      if (document.visibilityState === "visible" && !released) {
        void request();
      }
    }

    void request();
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      released = true;
      document.removeEventListener("visibilitychange", onVisibilityChange);
      void lock?.release().catch(() => undefined);
    };
  }, [active]);
}

/**
 * Full-screen cooking view: one step at a time in large text, Previous/Next buttons or arrow keys,
 * the ingredient checklist one tap away, and the screen kept on.
 */
export default function CookingMode({ open, onClose, title, servings, steps, ingredients, checked, onToggleIngredient }: CookingModeProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [showIngredients, setShowIngredients] = useState(false);
  const total = steps.length;
  const step = steps[stepIndex];
  const isLast = stepIndex === total - 1;

  useScreenWakeLock(open);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
      dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Lock the page behind it, like other dialogs.
  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = previous;
    };
  }, [open]);

  const goTo = useCallback((index: number) => setStepIndex(Math.max(0, Math.min(total - 1, index))), [total]);

  function onKeyDown(event: React.KeyboardEvent<HTMLDialogElement>) {
    // Arrow keys move between steps, unless the cook is ticking ingredients.
    if ((event.target as HTMLElement).tagName === "INPUT") return;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      goTo(stepIndex + 1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      goTo(stepIndex - 1);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="cooking-mode"
      aria-labelledby="cooking-mode-title"
      onKeyDown={onKeyDown}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      {open && (
        <div className="flex h-full flex-col">
          <header className="flex items-center justify-between gap-4 border-b border-neutral-200 px-4 py-3 sm:px-8">
            <div className="min-w-0">
              <p className="eyebrow">Cooking mode · {servings} {servings === 1 ? "serving" : "servings"}</p>
              <h2 id="cooking-mode-title" className="truncate text-lg font-semibold text-neutral-950">
                {title}
              </h2>
            </div>
            <Button variant="secondary" onClick={onClose}>
              Exit
            </Button>
          </header>

          <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-6 sm:px-8 sm:py-10">
              {total === 0 ? (
                <p className="text-lg text-neutral-700">This recipe has no steps yet.</p>
              ) : (
                <>
                  <div className="flex items-center gap-3">
                    <p className="text-sm font-semibold text-brand-700" aria-live="polite" aria-atomic="true">
                      Step {stepIndex + 1} of {total}
                    </p>
                    <div
                      className="h-1.5 flex-1 overflow-hidden rounded-full bg-neutral-200"
                      role="progressbar"
                      aria-label="Progress"
                      aria-valuemin={1}
                      aria-valuemax={total}
                      aria-valuenow={stepIndex + 1}
                    >
                      <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${((stepIndex + 1) / total) * 100}%` }} />
                    </div>
                  </div>

                  <p className="mt-6 max-w-3xl text-2xl font-medium leading-relaxed text-neutral-950 sm:text-3xl sm:leading-relaxed" aria-live="polite">
                    {step.instruction}
                  </p>

                  {isLast && (
                    <p className="mt-8 rounded-lg bg-brand-50 p-4 text-brand-800">That was the last step. Enjoy your meal!</p>
                  )}
                </>
              )}
            </div>

            <aside
              id="cooking-ingredients"
              className={`${showIngredients ? "block" : "hidden"} max-h-[45vh] overflow-y-auto border-t border-neutral-200 bg-neutral-50 px-4 py-4 sm:px-8 lg:block lg:max-h-none lg:w-96 lg:border-l lg:border-t-0`}
              aria-label="Ingredients"
            >
              <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-neutral-600">Ingredients</h3>
              <IngredientChecklist ingredients={ingredients} checked={checked} onToggle={onToggleIngredient} large />
            </aside>
          </div>

          <footer className="flex items-center gap-3 border-t border-neutral-200 px-4 py-3 sm:px-8">
            <Button variant="secondary" size="lg" onClick={() => goTo(stepIndex - 1)} disabled={stepIndex === 0 || total === 0} className="flex-1 sm:flex-none">
              ‹ Previous
            </Button>
            <Button
              variant="ghost"
              onClick={() => setShowIngredients((shown) => !shown)}
              aria-expanded={showIngredients}
              aria-controls="cooking-ingredients"
              className="lg:hidden"
            >
              {showIngredients ? "Hide" : "Ingredients"}
            </Button>
            <span className="hidden flex-1 text-center text-sm text-neutral-500 sm:block lg:block">Use ← and → to move between steps</span>
            {isLast || total === 0 ? (
              <Button size="lg" onClick={onClose} className="flex-1 sm:flex-none">
                Finish
              </Button>
            ) : (
              <Button size="lg" onClick={() => goTo(stepIndex + 1)} data-autofocus className="flex-1 sm:flex-none">
                Next ›
              </Button>
            )}
          </footer>
        </div>
      )}
    </dialog>
  );
}
