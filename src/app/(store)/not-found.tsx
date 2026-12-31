import { EmptyState } from "@/components/ui/empty-state";

export default function NotFound() {
  return (
    <div className="container-page pt-10 text-center">
      <p
        aria-hidden
        className="animate-float font-display text-[clamp(7rem,22vw,16rem)] leading-none font-semibold text-navy-900 italic"
      >
        4<span className="text-orange-500">0</span>4
      </p>
      <EmptyState
        title="We cannot find that page"
        text="The link may be old, or the product is no longer sold. Search above or browse everything we have."
      />
    </div>
  );
}
