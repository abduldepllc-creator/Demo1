import { SpeedLines } from "@/components/effects/speed-lines";
import { Breadcrumbs } from "./breadcrumbs";

/** The navy band with the slanted orange corner at the top of every inner page. */
export function PageHero({
  title,
  text,
  crumbs,
  children,
}: {
  title: string;
  text?: string | null;
  crumbs?: { label: string; href?: string }[];
  children?: React.ReactNode;
}) {
  return (
    <div className="on-navy relative isolate mb-8 overflow-hidden bg-navy-900 text-white sm:mb-10">
      <div aria-hidden className="aurora -z-10" />
      <div className="-z-10">
        <SpeedLines />
      </div>
      <div aria-hidden className="k-arm absolute inset-y-0 right-0 -z-10 w-[clamp(5rem,24vw,26rem)]" />
      <div className="container-page pt-2 pb-8 sm:pb-11">
        {crumbs ? <Breadcrumbs items={crumbs} /> : <div className="h-8" />}
        <div className="animate-rise max-w-[75%]">
          <h1 className="text-4xl leading-tight font-semibold break-words italic sm:text-5xl">{title}</h1>
          {text && <p className="mt-2 max-w-2xl text-lg text-white/85">{text}</p>}
          {children}
        </div>
      </div>
    </div>
  );
}
