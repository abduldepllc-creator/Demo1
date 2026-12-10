import type { ComponentType, ReactNode } from "react";

/** A titled block of a long form, with an icon and an optional step number. */
export function FormSection({
  step,
  icon: Icon,
  title,
  description,
  children,
}: {
  step?: number;
  icon: ComponentType<{ className?: string }>;
  title: string;
  description?: ReactNode;
  children: ReactNode;
}) {
  return (
    <fieldset className="min-w-0 rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
      <legend className="sr-only">{title}</legend>
      <div className="mb-5 flex items-start gap-3">
        <span className="bg-brand-50 text-brand-600 ring-brand-100 flex size-9 shrink-0 items-center justify-center rounded-lg ring-1">
          <Icon className="size-4" aria-hidden />
        </span>
        <div>
          {step ? (
            <p className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
              Step {step}
            </p>
          ) : null}
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          {description ? <div className="mt-0.5 text-sm text-slate-500">{description}</div> : null}
        </div>
      </div>
      {children}
    </fieldset>
  );
}
