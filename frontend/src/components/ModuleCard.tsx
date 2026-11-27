interface ModuleCardProps {
  title: string;
  description: string;
  number: string;
}

export default function ModuleCard({ title, description, number }: ModuleCardProps) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6">
      <div className="mb-6 flex items-center justify-between gap-3">
        <span className="font-mono text-sm text-slate-400">{number}</span>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">Coming in next phase</span>
      </div>
      <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
      <p className="mt-2 text-base leading-7 text-slate-600">{description}</p>
    </section>
  );
}
