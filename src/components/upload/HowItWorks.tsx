const steps = [
  { title: "AI reads each PDF", text: "Type, address, unit, tenants, dates and rent. Contradictions inside a document are reported, not guessed." },
  { title: "Code builds the portfolio", text: "Fixed rules link letters to leases, merge copies and calculate the current rent." },
  { title: "Unclear = open issue", text: "Anything that does not fit is listed under Open issues instead of being guessed." },
];

export function HowItWorks() {
  return (
    <aside className="h-fit rounded-xl border border-line bg-white p-5 shadow-sm">
      <h2 className="font-semibold">How it works</h2>
      <ol className="mt-4 space-y-4">
        {steps.map((s, i) => (
          <li key={s.title} className="flex gap-3">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-soft text-sm font-semibold text-brand">
              {i + 1}
            </span>
            <div>
              <p className="text-sm font-medium">{s.title}</p>
              <p className="mt-0.5 text-xs text-muted">{s.text}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-5 border-t border-line pt-4 text-xs text-muted">
        The same file uploaded twice is recognised and skipped.
      </p>
    </aside>
  );
}
