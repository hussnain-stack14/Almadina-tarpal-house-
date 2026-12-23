"use client";
import { useEffect, useState, useRef } from "react";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  Search,
  ShoppingBag,
  Menu,
  X,
  ArrowUpRight,
  ChevronDown,
  UserRound,
  Phone,
  Mail,
} from "lucide-react";
import Link from "next/link";
import { WhatsApp } from "./whatsapp";
import { Brand } from "./site";
import { api } from "./api";
export const productsQuery = {
  queryKey: ["published"],
  queryFn: () => api("public/products"),
  staleTime: 30000,
};
export const useInfo = () =>
  useQuery({
    queryKey: ["public-settings"],
    queryFn: () => api("public/settings"),
    staleTime: 60000,
  }).data;
export function Contacts({ info: d }) {
  return (
    <>
      {d?.phone && (
        <a href={"tel:" + d.phone}>
          <Phone size={15} />
          {d.phone}
        </a>
      )}
      {d?.email && (
        <a href={"mailto:" + d.email}>
          <Mail size={15} />
          {d.email}
        </a>
      )}
      <WhatsApp showNumber />
      {d?.address && <span>{d.address}</span>}
    </>
  );
}
const routes = {
  "/": "Home",
  "/products": "Products",
  "/categories": "Categories",
  "/about": "About Us",
  "/contact": "Contact",
};
export function Site({ children }) {
  const path = usePathname(),
    d = useInfo(),
    drawer = useRef(),
    [scrolled, set] = useState(false),
    [open, toggle] = useState(false);
  const { data = [] } = useQuery({ ...productsQuery, enabled: open });
  const categories = [
    ...new Map(data.map((p) => [p.category, p.categoryName])).entries(),
  ];
  useEffect(() => {
    function scroll() {
      set(window.scrollY > 35);
    }
    scroll();
    window.addEventListener("scroll", scroll, { passive: true });
    return () => window.removeEventListener("scroll", scroll);
  }, []);
  const links = Object.entries(routes).map(([url, label]) => (
    <Link key={url} href={url} aria-current={path === url ? "page" : undefined}>
      {label}
    </Link>
  ));
  const sub = categories.map(([id, name]) => (
    <Link key={id} href={"/products?category=" + id}>
      {name}
    </Link>
  ));
  const quote = (
    <Link className="action" href="/quotation">
      Request a Quote <ArrowUpRight size={17} />
    </Link>
  );
  return (
    <div className={"market " + (path === "/" ? "landing" : "")}>
      <div className="ribbon">
        <div className="frame row">
          <span>
            {d?.phone ? (
              <a href={"tel:" + d.phone}>{d.phone}</a>
            ) : (
              "Wholesale & retail"
            )}
            {d?.email && <a href={"mailto:" + d.email}>{d.email}</a>}
          </span>
          <Link href="/wholesale">
            Wholesale inquiries <ArrowUpRight size={14} />
          </Link>
        </div>
      </div>
      <header
        className={scrolled ? "solid" : ""}
        onKeyDown={(e) => {
          if (e.key === "Escape") toggle(false);
        }}
      >
        <div className="frame row">
          <Brand />
          <nav>
            {links.slice(0, 2)}
            <div
              className="dropdown"
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget)) toggle(false);
              }}
            >
              <button aria-expanded={open} onClick={() => toggle(!open)}>
                Categories <ChevronDown size={14} />
              </button>
              {open && (
                <div className="fly">
                  {links[2]}
                  {sub}
                </div>
              )}
            </div>
            {links.slice(3)}
          </nav>
          <div className="tools">
            <Link href="/search" aria-label="Search">
              <Search />
            </Link>
            <Link href="/account" aria-label="Account">
              <UserRound />
            </Link>
            {d?.enabled && (
              <Link href="/cart" aria-label="Cart">
                <ShoppingBag />
              </Link>
            )}
            {quote}
            <button
              className="hamb"
              aria-label="Open menu"
              onClick={() => drawer.current.showModal()}
            >
              <Menu />
            </button>
          </div>
        </div>
      </header>
      <dialog
        className="drawer"
        ref={drawer}
        onClick={(e) => {
          if (e.target.closest("a,button")) drawer.current.close();
        }}
      >
        <button aria-label="Close menu">
          <X />
        </button>
        {links}
        <Link href="/account">Account</Link>
        <Link href="/wholesale">Wholesale</Link>
        {quote}
      </dialog>
      <main className={path === "/" ? "" : "frame inner"}>{children}</main>
      <footer>
        <div className="frame foot">
          <section>
            <Brand />
            <p>Tarpaulins for retail, wholesale and custom orders.</p>
          </section>
          <section>
            <b>Products</b>
            <Link href="/categories">All categories</Link>
            {sub.slice(0, 4)}
            <Link href="/custom-order">Custom sizes</Link>
            <Link href="/wholesale">Wholesale</Link>
          </section>
          <section>
            <b>Information</b>
            <Link href="/about">About Us</Link>
            <Link href="/track-order">Track order</Link>
            <Link href="/policies">Privacy & terms</Link>
          </section>
          <section>
            <b>Get in touch</b>
            <Contacts info={d} />
            <Link href="/contact">Contact us ↗</Link>
          </section>
        </div>
        <div className="frame copyright">
          © {new Date().getFullYear()} {d?.business || "Almadina Tarpal House"}
        </div>
      </footer>
    </div>
  );
}
