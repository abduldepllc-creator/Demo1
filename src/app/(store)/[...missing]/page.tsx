import { notFound } from "next/navigation";

/** Unknown addresses get the "not found" page inside the normal store layout. */
export default function MissingPage() {
  notFound();
}
