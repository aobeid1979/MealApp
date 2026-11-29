"use client";

import type { Unit } from "@/lib/api/types";
import { useFeedback } from "@/lib/use-feedback";
import { unitApi, unitNames, type UnitInput } from "@/features/catalog/api";
import CrudSection from "../components/CrudSection";
import ItemText from "../components/ItemText";
import ScreenHeading from "../components/ScreenHeading";

export default function UnitsScreen() {
  const feedback = useFeedback();

  return (
    <section className="page-section">
      <ScreenHeading title="Units" description="Units used for ingredient quantities, such as gram or cup." feedback={feedback} />

      <CrudSection<Unit, UnitInput>
        idPrefix="unit"
        names={unitNames}
        api={unitApi}
        fieldRows={[
          [{ name: "name", label: "Name", required: true }],
          [{ name: "shortName", label: "Short name", required: true }]
        ]}
        emptyForm={{ name: "", shortName: "" }}
        toForm={(unit) => ({ name: unit.name, shortName: unit.shortName })}
        toInput={(form) => ({ name: form.name, shortName: form.shortName })}
        renderDetails={(unit) => <ItemText title={unit.name} description={`Short name: ${unit.shortName}`} />}
        feedback={feedback}
      />
    </section>
  );
}
