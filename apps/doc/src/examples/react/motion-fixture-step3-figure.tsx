// A figure of the step 3/8 demo: a label and its number, in a box of the same size whatever it shows. The spring of section 2/4 and
// the scale of section 4/4 read their figures through it. Not a documentation example.

/** One figure of a readout: its `data-figure` name, a hook of the browser suite, its label, its value and the unit after it. */
export function Figure({
  name,
  label,
  value,
  unit,
}: {
  name: string;
  label: string;
  value: string;
  unit?: string;
}) {
  return (
    <div
      data-figure={name}
      className="rounded-xl bg-surface-container-highest p-3"
    >
      <dt className="text-label-medium text-on-surface-variant">{label}</dt>
      <dd className="text-title-medium tabular-nums text-on-surface">
        {value}
        {unit !== undefined && value !== '—' && (
          <span className="text-label-medium text-on-surface-variant">
            {unit}
          </span>
        )}
      </dd>
    </div>
  );
}
