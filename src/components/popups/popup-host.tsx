"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useUi } from "@/stores/ui";
import type { Popup } from "@/types";

const PopupCard = dynamic(() => import("./popup-card").then((m) => m.PopupCard));

const key = (popup: Popup) => `kk-popup:${popup.id}:${popup.version}`;
const DAY = 24 * 60 * 60 * 1000;

function wasSeen(popup: Popup) {
  if (popup.frequency === "always") return false;
  if (popup.frequency === "session") return sessionStorage.getItem(key(popup)) !== null;
  const seen = Number(localStorage.getItem(key(popup)));
  return seen > 0 && (popup.frequency === "once" || Date.now() - seen < DAY);
}

function matchesPage(popup: Popup, path: string) {
  // Never interrupt someone who is paying or looking at an order.
  if (path.startsWith("/checkout") || path.startsWith("/order")) return false;
  if (popup.pages === "home") return path === "/";
  if (popup.pages === "cart") return path === "/cart";
  if (popup.pages === "products") return /^\/(products|category|product)(\/|$)/.test(path);
  return true;
}

/** Calls back once when the popup should appear. Returns a function to stop. */
function onTrigger(popup: Popup, show: () => void) {
  if (popup.trigger === "delay") {
    const timer = setTimeout(show, popup.triggerValue * 1000);
    return () => clearTimeout(timer);
  }
  if (popup.trigger === "scroll") {
    const onScroll = () => {
      const room = document.documentElement.scrollHeight - window.innerHeight;
      if (room <= 0 || (window.scrollY / room) * 100 >= popup.triggerValue) show();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }
  // Leaving: the mouse goes to the top of the window. Phones have no mouse, so wait instead.
  if (!window.matchMedia("(hover: hover)").matches) {
    const timer = setTimeout(show, 25_000);
    return () => clearTimeout(timer);
  }
  const onLeave = (event: MouseEvent) => {
    if (event.clientY <= 0) show();
  };
  document.documentElement.addEventListener("mouseleave", onLeave);
  return () => document.documentElement.removeEventListener("mouseleave", onLeave);
}

/** Shows the popups made in the admin panel, one at a time. */
export function PopupHost({ popups }: { popups: Popup[] }) {
  const path = usePathname();
  const loaded = useUi((state) => state.loaded);
  const [active, setActive] = useState<{ popup: Popup; path: string } | null>(null);
  const closed = useRef(new Set<string>());
  const dialog = useRef<HTMLDialogElement>(null);
  const [round, setRound] = useState(0);
  // A popup belongs to the page it opened on.
  const popup = active?.path === path ? active.popup : null;

  useEffect(() => {
    if (!loaded || popup) return;
    const waiting = popups.filter((p) => matchesPage(p, path) && !closed.current.has(key(p)) && !wasSeen(p));
    const stops = waiting.map((p) =>
      onTrigger(p, () => {
        // Wait while a cart, menu or quick view is open.
        if (document.querySelector("dialog[open]")) return;
        stops.forEach((stop) => stop());
        const store = p.frequency === "session" ? sessionStorage : localStorage;
        store.setItem(key(p), String(Date.now()));
        setActive({ popup: p, path });
      }),
    );
    return () => stops.forEach((stop) => stop());
  }, [popups, path, loaded, popup, round]);

  useEffect(() => {
    if (popup?.position === "center" && !dialog.current?.open) dialog.current?.showModal();
  }, [popup]);

  if (!popup) return null;
  const close = () => {
    closed.current.add(key(popup));
    setActive(null);
    setRound((n) => n + 1);
  };

  if (popup.position === "center") {
    return (
      <dialog
        ref={dialog}
        aria-label={popup.title}
        onClose={close}
        onClick={(event) => {
          if (event.target === dialog.current) close();
        }}
        className={`drawer drawer-center bg-transparent ${popup.imageUrl ? "max-w-3xl" : "max-w-lg"}`}
      >
        <PopupCard popup={popup} onClose={close} />
      </dialog>
    );
  }
  return (
    <aside
      aria-label={popup.title}
      className={`animate-rise fixed z-40 ${
        popup.position === "bar"
          ? "inset-x-0 bottom-0"
          : "right-3 bottom-20 w-[min(24rem,calc(100vw-1.5rem))] rounded-2xl shadow-[0_20px_60px_-10px_rgb(7_20_58/0.45)] lg:right-6 lg:bottom-6"
      }`}
    >
      <PopupCard popup={popup} onClose={close} />
    </aside>
  );
}
