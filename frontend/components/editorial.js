"use client";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { WhatsApp } from "./whatsapp";
import { productsQuery } from "./navigation";
import Image from "next/image";
import Link from "next/link";
export function Motion() {
  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    if (media.matches) return;
    let active = true;
    const watcher = new IntersectionObserver(
      (entries) => {
        for (const e of entries)
          if (e.isIntersecting) {
            watcher.unobserve(e.target);
            import("framer-motion").then(({ animate }) => {
              if (active && !media.matches)
                animate(
                  e.target,
                  {
                    opacity: [0.65, 1],
                    transform: ["translateY(18px)", "translateY(0px)"],
                  },
                  { duration: 0.55 },
                );
            });
          }
      },
      { threshold: 0.08 },
    );
    document
      .querySelectorAll("[data-enter]")
      .forEach((el) => watcher.observe(el));
    return () => {
      active = false;
      watcher.disconnect();
    };
  }, []);
  return null;
}
export function Photo({
  src,
  alt = "",
  sizes = "(max-width:760px) 92vw, 48vw",
  priority = false,
}) {
  const [failed, mark] = useState("");
  if (failed === src)
    return <div className="photoError">Image unavailable</div>;
  return (
    <Image
      onError={() => mark(src)}
      src={src}
      alt={alt}
      fill
      preload={priority}
      quality={priority ? 60 : 75}
      loading={priority ? undefined : "lazy"}
      sizes={sizes}
      unoptimized={
        src.startsWith("https:") || src.startsWith("/api/v1/product-images/")
      }
    />
  );
}
export function Categories({ home = false }) {
  const { data = [], isPending, error, refetch } = useQuery(productsQuery);
  const groups = [...new Map(data.map((x) => [x.category, x])).values()];
  return (
    <section id="categories" className={home ? "frame blockspace" : ""}>
      <div className="kicker">Browse the range</div>
      <h2 className="display">Product categories</h2>
      {isPending ? (
        "Loading categories…"
      ) : error ? (
        <button onClick={() => refetch()}>Retry categories</button>
      ) : !groups.length ? (
        <Link href="/quotation">
          No categories published yet. Ask about a cover ↗
        </Link>
      ) : (
        <div className="tiles">
          {groups.map((p, i) => (
            <Link
              className="tile"
              key={p.category}
              href={"/products?category=" + p.category}
            >
              <Photo
                src={
                  p.image || ["/rolls.webp", "/cut.webp", "/tarp.png"][i % 3]
                }
              />
              <div>
                <h3>{p.categoryName}</h3>
                <p>
                  {[
                    ...new Set(
                      data
                        .filter((x) => x.category === p.category)
                        .map((x) => x.material),
                    ),
                  ].join(" · ")}
                </p>
                <b>Explore category ↗</b>
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
export function ContactBand() {
  return (
    <section className="frame blockspace">
      <h2 className="display">What do you need to cover?</h2>
      <div className="actions">
        <Link href="/quotation" className="action">
          Request a Quote ↗
        </Link>
        <Link href="/contact">Contact us ↗</Link>
        <WhatsApp />
      </div>
    </section>
  );
}
