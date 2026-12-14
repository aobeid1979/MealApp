import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";

type Lookup = { label: string; error: string | null; reload: () => unknown };

/**
 * Shown when the options for a form's drop-down lists (categories, units, ...) could not be loaded,
 * so the admin knows why a list is empty and can load it again.
 */
export default function LookupWarning({ lookups }: { lookups: Lookup[] }) {
  const failed = lookups.filter((lookup) => lookup.error);

  if (failed.length === 0) {
    return null;
  }

  return (
    <Alert tone="warning" title={`${failed.map((lookup) => lookup.label).join(", ")} could not be loaded`}>
      <p>The matching drop-down lists stay empty until they load. {failed[0].error}</p>
      <Button variant="secondary" size="sm" className="mt-3" onClick={() => failed.forEach((lookup) => void lookup.reload())}>
        Try again
      </Button>
    </Alert>
  );
}
