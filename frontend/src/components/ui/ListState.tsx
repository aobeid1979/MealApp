import { ReactNode } from "react";
import { EmptyState, LoadingState } from "./States";

type ListStateProps = {
  isLoading: boolean;
  isEmpty: boolean;
  loadingText: string;
  emptyText: string;
  children: ReactNode;
};

/** Shows a loading line, an empty message, or the list itself. */
export default function ListState({ isLoading, isEmpty, loadingText, emptyText, children }: ListStateProps) {
  if (isLoading) {
    return (
      <div className="mt-5">
        <LoadingState label={loadingText} variant="inline" />
      </div>
    );
  }

  if (isEmpty) {
    return (
      <div className="mt-5">
        <EmptyState title={emptyText} variant="inline" />
      </div>
    );
  }

  return <>{children}</>;
}
