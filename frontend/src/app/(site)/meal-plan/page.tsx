"use client";

import ProtectedPage from "@/components/ProtectedPage";
import MealPlanScreen from "@/features/meal-plan/MealPlanScreen";

export default function MealPlanPage() {
  return (
    <ProtectedPage roles={["User", "Admin"]}>
      <MealPlanScreen />
    </ProtectedPage>
  );
}
