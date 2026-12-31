import { useId } from "react";

type Props = {
  label: string;
  name: string;
  error?: string;
  optional?: boolean;
  hint?: string;
  className?: string;
  children: (props: {
    id: string;
    name: string;
    "aria-invalid": boolean | undefined;
    "aria-describedby": string | undefined;
    className: string;
  }) => React.ReactNode;
};

/** Label, control and error message, connected for screen readers. */
export function FormField({ label, name, error, optional, hint, className, children }: Props) {
  // Next.js keeps earlier pages in the document, so a fixed id could appear twice.
  const id = useId();
  const note = error || hint;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block font-medium">
        {label}
        {optional && <span className="font-normal text-muted"> (optional)</span>}
      </label>
      {children({
        id,
        name,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": note ? `${id}-note` : undefined,
        className: "field",
      })}
      {note && (
        <p id={`${id}-note`} className={`mt-1.5 text-sm ${error ? "text-danger" : "text-muted"}`}>
          {note}
        </p>
      )}
    </div>
  );
}
