"use client";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { api } from "./api";

export const defaultWhatsapp = "923061920877";
const greeting =
  "Assalamualaikum, I would like to know more about your tarpaulin products.";
const tooltip = "Chat with us on WhatsApp";

function inquiry(product, quantity) {
  const lines = [
    product.material && "Material: " + product.material,
    product.variant && "Size: " + product.variant,
    Number.isInteger(+quantity) &&
      +quantity > 0 &&
      +quantity <= 10000 &&
      "Quantity: " + Number(quantity),
  ].filter(Boolean);
  return [
    "Assalamualaikum, I am interested in " + product.name + ".",
    lines.join("\n"),
    "Please share the price and availability.",
    "Product link: " +
      new URL("/products/" + product._id, window.location.origin).href,
  ]
    .filter(Boolean)
    .join("\n\n");
}

export function WhatsApp({
  product,
  quantity,
  floating = false,
  showNumber = false,
}) {
  const path = usePathname();
  const { data, isPending } = useQuery({
    queryKey: ["public-settings"],
    queryFn: () => api("public/settings"),
    staleTime: 60000,
  });
  if (isPending || isAdmin(path)) return null;
  const phone = data?.whatsapp || defaultWhatsapp;
  // Product details are rendered only after the browser loads the catalog.
  const message = product ? inquiry(product, quantity) : greeting;
  return (
    <a
      className={floating ? "waFloat" : "waLink"}
      href={"https://wa.me/" + phone + "?text=" + encodeURIComponent(message)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={floating ? tooltip : undefined}
    >
      <span className="waMark" aria-hidden="true" />
      {floating ? (
        <span className="waHint">{tooltip}</span>
      ) : product ? (
        "Inquire on WhatsApp"
      ) : showNumber ? (
        "WhatsApp +" + phone
      ) : (
        "WhatsApp"
      )}
    </a>
  );
}

function isAdmin(path) {
  return path === "/admin" || path.startsWith("/admin/");
}

export function FloatingWhatsApp() {
  const path = usePathname();
  const host = useRef(null);
  useEffect(() => {
    const box = host.current;
    if (!box) return;
    let frame;
    function place() {
      frame = 0;
      const { left, height } = box.getBoundingClientRect();
      const base = parseFloat(getComputedStyle(box).bottom);
      let bottom = innerHeight - base;
      // Only move when the button would cover a control in the right gutter.
      const controls = [
        ...document.querySelectorAll(
          ".market :is(main,footer,aside) :is(input,textarea,select,button,a,summary)",
        ),
      ]
        .map((el) => el.getBoundingClientRect())
        .filter((r) => r.right > left - 5 && r.bottom > 0 && r.top < bottom)
        .sort((a, b) => b.bottom - a.bottom);
      for (const r of controls)
        if (r.bottom > bottom - height - 5 && r.top < bottom + 5)
          bottom = r.top - 6;
      box.style.transform =
        bottom - height > 90
          ? "translateY(" + (bottom - innerHeight + base) + "px)"
          : "";
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(place);
    }
    const observer = new ResizeObserver(schedule);
    observer.observe(document.body);
    observer.observe(box);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [path]);
  if (isAdmin(path)) return null;
  return (
    <div ref={host} className="waDock">
      <WhatsApp floating />
    </div>
  );
}
