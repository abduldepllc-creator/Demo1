import Link from "next/link";
import { catalogHref, type CatalogParams } from "@/lib/catalog-params";

export function Pagination({
  basePath,
  params,
  pageCount,
}: {
  basePath: string;
  params: CatalogParams;
  pageCount: number;
}) {
  if (pageCount <= 1) return null;
  const { page } = params;
  // First, last and the pages around the current one.
  const pages = Array.from({ length: pageCount }, (_, i) => i + 1).filter(
    (n) => n === 1 || n === pageCount || Math.abs(n - page) <= 1,
  );
  const href = (n: number) => catalogHref(basePath, params, { page: n });
  const box = "flex h-11 min-w-11 items-center justify-center rounded-lg px-3 font-semibold";
  return (
    <nav aria-label="Pages" className="mt-12 flex flex-wrap items-center justify-center gap-1.5">
      {page > 1 && (
        <Link href={href(page - 1)} rel="prev" className={`${box} hover:bg-surface`}>
          Previous
        </Link>
      )}
      {pages.map((n, index) => (
        <span key={n} className="flex items-center gap-1.5">
          {index > 0 && n - pages[index - 1] > 1 && <span aria-hidden>…</span>}
          <Link
            href={href(n)}
            aria-label={`Page ${n}`}
            aria-current={n === page ? "page" : undefined}
            className={`${box} ${n === page ? "bg-navy-900 text-white" : "hover:bg-surface"}`}
          >
            {n}
          </Link>
        </span>
      ))}
      {page < pageCount && (
        <Link href={href(page + 1)} rel="next" className={`${box} hover:bg-surface`}>
          Next
        </Link>
      )}
    </nav>
  );
}
