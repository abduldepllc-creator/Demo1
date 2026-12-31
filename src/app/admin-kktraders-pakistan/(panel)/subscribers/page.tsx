import type { Metadata } from "next";
import { Download } from "lucide-react";
import { DeleteButton } from "@/components/admin/inbox-controls";
import { ListSearch } from "@/components/admin/list-tools";
import { AdminPagination, Nothing, PageFrame, Panel } from "@/components/admin/ui";
import { ADMIN_PATH } from "@/config/admin";
import { formatDateTime, pageParam, param, type RawParams } from "@/lib/admin-utils";
import { ADMIN_PAGE_SIZE, listRows } from "@/lib/data/admin";
import type { SubscriberRow } from "@/types/admin";

export const metadata: Metadata = { title: "Subscribers" };

async function Content({ searchParams }: { searchParams: Promise<RawParams> }) {
  const raw = await searchParams;
  const [q, page] = [param(raw, "q"), pageParam(raw)];
  const { items, total } = await listRows<SubscriberRow>("subscribers", { search: q, page });
  return (
    <Panel>
      <div className="p-4">
        <ListSearch label="Search email" />
      </div>
      {items.length === 0 ? (
        <Nothing>{q ? "Nobody found." : "Nobody has signed up yet."}</Nothing>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>Email</th>
              <th>Signed up</th>
              <th>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((subscriber) => (
              <tr key={subscriber.id}>
                <td className="font-semibold break-all">{subscriber.email}</td>
                <td data-label="Signed up">{formatDateTime(subscriber.created_at)}</td>
                <td>
                  <DeleteButton table="subscribers" id={subscriber.id} name={subscriber.email} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <AdminPagination
        path={`${ADMIN_PATH}/subscribers`}
        params={{ q }}
        page={page}
        total={total}
        size={ADMIN_PAGE_SIZE}
      />
    </Panel>
  );
}

export default function SubscribersPage({ searchParams }: { searchParams: Promise<RawParams> }) {
  return (
    <PageFrame
      title="Subscribers"
      text="Email addresses from the newsletter form and sign-up popups."
      actions={
        <a href="/api/admin/export?type=subscribers" download className="btn btn-outline">
          <Download aria-hidden className="size-4" />
          Download for Excel
        </a>
      }
    >
      <Content searchParams={searchParams} />
    </PageFrame>
  );
}
