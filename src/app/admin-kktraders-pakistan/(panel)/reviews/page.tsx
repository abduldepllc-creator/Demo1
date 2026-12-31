import type { Metadata } from "next";
import Link from "next/link";
import { DeleteButton, ReviewControls } from "@/components/admin/inbox-controls";
import { ListSearch, ListTabs } from "@/components/admin/list-tools";
import { AdminPagination, Nothing, PageFrame, Panel, Pill } from "@/components/admin/ui";
import { Stars } from "@/components/ui/stars";
import { ADMIN_PATH } from "@/config/admin";
import { formatDateTime, pageParam, param, type RawParams } from "@/lib/admin-utils";
import { ADMIN_PAGE_SIZE, listRows } from "@/lib/data/admin";
import type { ReviewRow } from "@/types/admin";

export const metadata: Metadata = { title: "Reviews" };

async function Content({ searchParams }: { searchParams: Promise<RawParams> }) {
  const raw = await searchParams;
  const [show, q, page] = [param(raw, "show"), param(raw, "q"), pageParam(raw)];
  const { items, total } = await listRows<ReviewRow>("reviews", {
    search: q,
    filter: show ? "is_approved" : undefined,
    value: show === "live" ? "true" : "false",
    page,
  });
  return (
    <Panel>
      <ListTabs
        name="show"
        tabs={[
          { value: "", label: "All" },
          { value: "waiting", label: "Waiting" },
          { value: "live", label: "On the website" },
        ]}
      />
      <div className="p-4">
        <ListSearch label="Search reviews" />
      </div>
      {items.length === 0 ? (
        <Nothing>No reviews here.</Nothing>
      ) : (
        <ul className="divide-y divide-line border-t border-line">
          {items.map((review) => (
            <li key={review.id} className="p-5">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <Stars rating={review.rating} />
                <p className="font-semibold">{review.name}</p>
                {review.is_verified && <Pill className="bg-success/10 text-success">Bought it</Pill>}
                <p className="text-sm text-muted">{formatDateTime(review.created_at)}</p>
                <span className="ml-auto">
                  <DeleteButton table="reviews" id={review.id} name={`the review by ${review.name}`} />
                </span>
              </div>
              <Link href={`/product/${review.product_slug}`} target="_blank" className="link text-sm">
                {review.product_name}
              </Link>
              <p className="mt-2 mb-4 max-w-3xl whitespace-pre-line">{review.comment}</p>
              {review.reply && (
                <p className="mb-4 max-w-3xl rounded-lg bg-surface px-4 py-3 whitespace-pre-line">
                  <strong>Your reply:</strong> {review.reply}
                </p>
              )}
              <ReviewControls id={review.id} approved={review.is_approved} reply={review.reply} />
            </li>
          ))}
        </ul>
      )}
      <AdminPagination
        path={`${ADMIN_PATH}/reviews`}
        params={{ show, q }}
        page={page}
        total={total}
        size={ADMIN_PAGE_SIZE}
      />
    </Panel>
  );
}

export default function ReviewsPage({ searchParams }: { searchParams: Promise<RawParams> }) {
  return (
    <PageFrame title="Reviews" text="New reviews appear on the website after you approve them.">
      <Content searchParams={searchParams} />
    </PageFrame>
  );
}
