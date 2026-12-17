import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/Button";
import StandaloneFrame from "@/components/system/StandaloneFrame";
import SystemScreen from "@/components/system/SystemScreen";

export const metadata: Metadata = { title: "Page not found · MealApp" };

// Shown for any address that does not exist.
export default function NotFound() {
  return (
    <StandaloneFrame>
      <SystemScreen
        kind="not-found"
        code="Error 404"
        title="We couldn’t find that page"
        message={<p>The link may be old, or the address may have a typo. The recipes, your meal plan and your lists are still here.</p>}
        actions={
          <>
            <ButtonLink href="/">Go to home</ButtonLink>
            <ButtonLink href="/recipes" variant="secondary">
              Browse recipes
            </ButtonLink>
          </>
        }
      />
    </StandaloneFrame>
  );
}
