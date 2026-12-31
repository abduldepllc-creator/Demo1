import { EmptyState } from "@/components/ui/empty-state";

export default function NotFound() {
  return (
    <div className="container-page pt-10">
      <EmptyState
        title="We cannot find that page"
        text="The link may be old, or the product is no longer sold. Search above or browse everything we have."
      />
    </div>
  );
}
