"use client";

import ProtectedPage from "@/components/ProtectedPage";
import ShoppingListsScreen from "@/features/shopping/ShoppingListsScreen";

export default function ShoppingListPage() {
  return (
    <ProtectedPage roles={["User", "Admin"]}>
      <ShoppingListsScreen />
    </ProtectedPage>
  );
}
