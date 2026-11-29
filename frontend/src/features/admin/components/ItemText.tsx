type ItemTextProps = {
  title: string;
  description?: string | null;
  /** A small label under the text, for example the ingredient's category. */
  tag?: string | null;
};

export default function ItemText({ title, description, tag }: ItemTextProps) {
  return (
    <>
      <h3 className="font-semibold text-slate-950">{title}</h3>
      {description !== undefined && (
        <p className="mt-1 text-sm leading-6 text-slate-600">{description ?? "No description provided."}</p>
      )}
      {tag !== undefined && (
        <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-emerald-700">{tag ?? "No category"}</p>
      )}
    </>
  );
}
