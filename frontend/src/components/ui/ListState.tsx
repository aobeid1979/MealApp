import { ReactNode } from "react";

type ListStateProps = {
  isLoading: boolean;
  isEmpty: boolean;
  loadingText: string;
  emptyText: string;
  children: ReactNode;
};

/** Shows a loading text, an empty text, or the list itself. */
export default function ListState({ isLoading, isEmpty, loadingText, emptyText, children }: ListStateProps) {
  if (isLoading || isEmpty) {
    return (
      <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
        {isLoading ? loadingText : emptyText}
      </div>
    );
  }

  return <>{children}</>;
}
