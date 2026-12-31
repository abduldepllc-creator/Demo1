"use client";

import Autoplay from "embla-carousel-autoplay";
import useEmblaCarousel from "embla-carousel-react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { SpeedLines } from "@/components/effects/speed-lines";
import { formatPrice } from "@/lib/utils";
import type { Banner, ProductCardData, Theme } from "@/types";

const spots = [
  { place: "bottom-[2%] left-[2%] w-[46%]", depth: 26, delay: "0s" },
  { place: "top-[3%] left-[36%] w-[40%]", depth: -18, delay: "-2s" },
  { place: "right-0 bottom-[6%] w-[42%]", depth: 38, delay: "-4s" },
];

const themes: Record<Theme, { section: string; arm: string; button: string }> = {
  navy: { section: "on-navy bg-navy-900 text-white", arm: "k-arm", button: "btn-primary" },
  orange: {
    section: "bg-linear-to-br from-gold-400 to-orange-500 text-navy-950",
    arm: "k-arm-navy",
    button: "btn-dark",
  },
  light: { section: "bg-surface text-ink", arm: "k-arm", button: "btn-dark" },
};

/** Moves a layer a little with the mouse. --mx and --my are set by the slider. */
const parallax = (depth: number) => ({
  transform: `translate3d(calc(var(--mx, 0) * ${depth}px), calc(var(--my, 0) * ${depth}px), 0)`,
});

function Slide({ theme, text, art }: { theme: Theme; text: React.ReactNode; art: React.ReactNode }) {
  const style = themes[theme];
  return (
    <div className={`relative isolate min-w-0 flex-[0_0_100%] overflow-hidden ${style.section}`}>
      {theme === "navy" && <div aria-hidden className="aurora -z-10" />}
      {theme !== "light" && (
        <div className="-z-10">
          <SpeedLines />
        </div>
      )}
      <div
        aria-hidden
        className={`${style.arm} absolute right-0 bottom-0 -z-10 h-[48%] w-full md:h-full md:w-[56%]`}
      />
      <div className="container-page grid h-full items-center gap-x-8 md:min-h-[clamp(30rem,62vh,50rem)] md:grid-cols-[1fr_1.1fr]">
        <div className="relative z-10 pt-12 pb-4 md:pt-14 md:pb-24">{text}</div>
        <div className="relative mx-auto aspect-[5/4] w-full mb-16 max-w-xl md:mb-0 md:aspect-auto md:h-full md:max-w-none">
          {art}
        </div>
      </div>
    </div>
  );
}

export function HeroSlider({
  products,
  banners,
  cod,
}: {
  products: ProductCardData[];
  banners: Banner[];
  /** Whether cash on delivery is offered. */
  cod: boolean;
}) {
  const [viewport, embla] = useEmblaCarousel({ loop: true }, [
    Autoplay({ delay: 6500, stopOnInteraction: false, stopOnMouseEnter: true, stopOnFocusIn: true }),
  ]);
  const [selected, setSelected] = useState(0);
  const count = banners.length + 1;

  useEffect(() => {
    if (!embla) return;
    const onSelect = () => setSelected(embla.selectedScrollSnap());
    embla.on("select", onSelect);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) embla.plugins().autoplay?.stop();
    return () => {
      embla.off("select", onSelect);
    };
  }, [embla]);

  const heading = "text-5xl leading-[1.02] font-semibold italic sm:text-6xl xl:text-7xl 3xl:text-8xl";
  return (
    <section
      aria-roledescription="carousel"
      aria-label="Highlights"
      className="relative"
      onPointerMove={(event) => {
        if (event.pointerType !== "mouse") return;
        const { width, height, left, top } = event.currentTarget.getBoundingClientRect();
        event.currentTarget.style.setProperty("--mx", String(((event.clientX - left) / width - 0.5) * 2));
        event.currentTarget.style.setProperty("--my", String(((event.clientY - top) / height - 0.5) * 2));
      }}
    >
      <div ref={viewport} className="overflow-hidden">
        <div className="flex">
          <Slide
            theme="navy"
            text={
              <>
                <h1 className={heading}>
                  Shop smart.
                  <br />
                  Shop <span className="text-orange-500">better.</span>
                </h1>
                <p className="mt-5 max-w-md text-lg text-white/85">
                  Home, fashion, sports and everyday finds from Lahore.{" "}
                  {cod ? "Order online and pay cash when it reaches your door." : "Delivered to your door."}
                </p>
                <div className="mt-8 flex flex-wrap gap-3">
                  <Link href="/products" className="btn btn-primary min-h-12 px-7">
                    Shop all products
                  </Link>
                  <Link href="/products?sale=1" className="btn btn-ghost min-h-12 px-7">
                    See the sale
                  </Link>
                </div>
              </>
            }
            art={products.map((product, index) => (
              <div
                key={product.id}
                className={`absolute transition-transform duration-300 ease-out ${spots[index].place}`}
                style={parallax(spots[index].depth)}
              >
                <Link href={`/product/${product.slug}`} className="group relative block">
                  <Image
                    src={product.images[0].url}
                    alt={product.name}
                    width={500}
                    height={500}
                    sizes="(min-width: 768px) 22vw, 40vw"
                    loading="eager"
                    fetchPriority="high"
                    style={{ animationDelay: spots[index].delay }}
                    className="animate-float drop-shadow-2xl"
                  />
                  <span className="absolute bottom-0 left-1/2 -translate-x-1/2 rounded-md bg-white px-2.5 py-1 text-sm font-bold whitespace-nowrap text-ink shadow-md transition-transform group-hover:scale-115">
                    {formatPrice(product.price)}
                  </span>
                </Link>
              </div>
            ))}
          />
          {banners.map((banner) => (
            <Slide
              key={banner.id}
              theme={banner.theme}
              text={
                <>
                  <h2 className={heading}>{banner.title}</h2>
                  {banner.subtitle && <p className="mt-5 max-w-md text-lg opacity-85">{banner.subtitle}</p>}
                  {banner.ctaLabel && banner.ctaHref && (
                    <Link
                      href={banner.ctaHref}
                      className={`btn ${themes[banner.theme].button} mt-8 min-h-12 px-7`}
                    >
                      {banner.ctaLabel}
                    </Link>
                  )}
                </>
              }
              art={
                banner.imageUrl && (
                  <div
                    className="absolute inset-4 transition-transform duration-300 ease-out"
                    style={parallax(30)}
                  >
                    <Image
                      src={banner.imageUrl}
                      alt=""
                      fill
                      sizes="(min-width: 768px) 45vw, 72vw"
                      className="animate-float object-contain drop-shadow-2xl"
                    />
                  </div>
                )
              }
            />
          ))}
        </div>
      </div>
      {count > 1 && (
        <div className="container-page absolute inset-x-0 bottom-3 z-10 flex items-center justify-center gap-1 md:bottom-6 md:justify-start">
          <button
            type="button"
            aria-label="Previous slide"
            onClick={() => embla?.scrollPrev()}
            className="flex size-10 items-center justify-center rounded-full bg-white/90 text-navy-900 shadow hover:bg-white"
          >
            <ChevronLeft aria-hidden className="size-5" />
          </button>
          {Array.from({ length: count }, (_, index) => (
            <button
              key={index}
              type="button"
              aria-label={`Slide ${index + 1}`}
              aria-current={index === selected}
              onClick={() => embla?.scrollTo(index)}
              className="flex h-11 min-w-8 items-center justify-center px-1"
            >
              <span
                className={`block h-2 -skew-x-[30deg] shadow transition-all duration-300 ${index === selected ? "w-11 bg-gold-400" : "w-5 bg-white"}`}
              />
            </button>
          ))}
          <button
            type="button"
            aria-label="Next slide"
            onClick={() => embla?.scrollNext()}
            className="flex size-10 items-center justify-center rounded-full bg-white/90 text-navy-900 shadow hover:bg-white"
          >
            <ChevronRight aria-hidden className="size-5" />
          </button>
        </div>
      )}
    </section>
  );
}
