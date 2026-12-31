/** Messages from Settings in the admin panel, moving across the top. */
export function AnnouncementBar({ messages }: { messages: string[] }) {
  if (messages.length === 0) return null;
  // Repeated until even a very wide screen is filled. The list is shown twice
  // so the animation can start over without a jump.
  const half = Array.from({ length: Math.ceil(16 / messages.length) }, () => messages).flat();
  return (
    <div className="min-w-0 flex-1 overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_3rem,#000_calc(100%-3rem),transparent)]">
      <ul className="sr-only">
        {messages.map((message) => (
          <li key={message}>{message}</li>
        ))}
      </ul>
      <div aria-hidden className="marquee">
        {[...half, ...half].map((message, index) => (
          <span key={index} className="flex items-center whitespace-nowrap">
            {message}
            <i className="mx-6 h-3 w-1.5 -skew-x-[30deg] bg-orange-500" />
          </span>
        ))}
      </div>
    </div>
  );
}
