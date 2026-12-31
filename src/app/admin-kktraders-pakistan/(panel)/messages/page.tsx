import type { Metadata } from "next";
import { Mail, MessageCircle } from "lucide-react";
import { DeleteButton, ReadButton } from "@/components/admin/inbox-controls";
import { ListSearch, ListTabs } from "@/components/admin/list-tools";
import { AdminPagination, Nothing, PageFrame, Panel, Pill } from "@/components/admin/ui";
import { ADMIN_PATH } from "@/config/admin";
import { formatDateTime, pageParam, param, whatsappNumber, type RawParams } from "@/lib/admin-utils";
import { ADMIN_PAGE_SIZE, listRows } from "@/lib/data/admin";
import type { MessageRow } from "@/types/admin";

export const metadata: Metadata = { title: "Messages" };

async function Content({ searchParams }: { searchParams: Promise<RawParams> }) {
  const raw = await searchParams;
  const [show, q, page] = [param(raw, "show"), param(raw, "q"), pageParam(raw)];
  const { items, total } = await listRows<MessageRow>("contact_messages", {
    search: q,
    filter: show ? "is_read" : undefined,
    value: show === "done" ? "true" : "false",
    page,
  });
  return (
    <Panel>
      <ListTabs
        name="show"
        tabs={[
          { value: "", label: "All" },
          { value: "new", label: "New" },
          { value: "done", label: "Done" },
        ]}
      />
      <div className="p-4">
        <ListSearch label="Search messages" />
      </div>
      {items.length === 0 ? (
        <Nothing>No messages here.</Nothing>
      ) : (
        <ul className="divide-y divide-line border-t border-line">
          {items.map((message) => (
            <li key={message.id} className="p-5">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <p className="text-lg font-semibold">{message.name}</p>
                {!message.is_read && <Pill className="bg-gold-400/25 text-[#6b4a00]">New</Pill>}
                <p className="text-sm text-muted">{formatDateTime(message.created_at)}</p>
              </div>
              <p className="text-muted">
                {message.phone}
                {message.email && `, ${message.email}`}
              </p>
              <p className="mt-3 mb-4 max-w-3xl whitespace-pre-line">{message.message}</p>
              <div className="flex flex-wrap gap-2">
                <a
                  href={`https://wa.me/${whatsappNumber(message.phone)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn bg-success text-white hover:bg-success/85"
                >
                  <MessageCircle aria-hidden className="size-4" />
                  WhatsApp
                </a>
                {message.email && (
                  <a href={`mailto:${message.email}`} className="btn btn-outline">
                    <Mail aria-hidden className="size-4" />
                    Email
                  </a>
                )}
                <ReadButton id={message.id} read={message.is_read} />
                <DeleteButton
                  table="contact_messages"
                  id={message.id}
                  name={`the message from ${message.name}`}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
      <AdminPagination
        path={`${ADMIN_PATH}/messages`}
        params={{ show, q }}
        page={page}
        total={total}
        size={ADMIN_PAGE_SIZE}
      />
    </Panel>
  );
}

export default function MessagesPage({ searchParams }: { searchParams: Promise<RawParams> }) {
  return (
    <PageFrame title="Messages" text="Sent through the contact page.">
      <Content searchParams={searchParams} />
    </PageFrame>
  );
}
