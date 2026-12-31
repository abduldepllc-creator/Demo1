import Link from "next/link";

export function EmptyState({
  title,
  text,
  href = "/products",
  action = "Shop all products",
}: {
  title: string;
  text: string;
  href?: string;
  action?: string;
}) {
  return (
    <div className="rounded-2xl bg-surface px-6 py-16 text-center">
      <h2 className="text-2xl font-semibold">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-muted">{text}</p>
      <Link href={href} className="btn btn-dark mt-6">
        {action}
      </Link>
    </div>
  );
}
