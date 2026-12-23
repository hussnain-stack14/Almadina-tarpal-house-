"use client";

import { useForm } from "react-hook-form";
import { useRouter } from "next/navigation";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { z } from "zod";
import Link from "next/link";
import { Orders } from "./store";
import { Site } from "./navigation";
import { Brand } from "./site";
import { Button } from "./ui/button";
import { api } from "./api";
import { LogOut, LayoutDashboard } from "lucide-react";
export function Access({ registering = false, change = false }) {
  const router = useRouter(),
    cache = useQueryClient();
  const {
    register,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm();
  const title = change
    ? "Change password"
    : registering
      ? "Create account"
      : "Sign in";
  async function submit(data) {
    try {
      if (
        !z.string().min(12).safeParse(data.password).success ||
        new TextEncoder().encode(data.password).length > 72
      )
        return toast.error("Use at least 12 characters and at most 72 bytes");
      if (change) {
        await api("auth/password", data);
        cache.clear();
        router.replace("/login");
        return;
      }
      if (registering) await api("auth/register", data);
      const user = await api("auth/login", data);
      cache.clear();
      router.replace(user.role === "Customer" ? "/account" : "/admin");
    } catch (e) {
      toast.error(e.message);
    }
  }
  const form = (
    <form
      className="panel stack max-w-md mx-auto"
      onSubmit={handleSubmit(submit)}
    >
      <h2>{title}</h2>
      {change ? (
        <label>
          Current password
          <input required type="password" {...register("current")} />
        </label>
      ) : (
        <label>
          Email
          <input type="email" required {...register("email")} />
        </label>
      )}
      <label>
        {change ? "New password" : "Password"}
        <input
          type="password"
          required
          minLength={12}
          {...register("password")}
        />
      </label>
      {(change || registering) && (
        <p>At least 12 characters, up to 72 bytes.</p>
      )}
      <Button disabled={isSubmitting}>{title}</Button>
      {!change && (
        <Link href={registering ? "/login" : "/register"}>
          {registering ? "Already registered? Sign in" : "Create an account"}
        </Link>
      )}
    </form>
  );
  return change ? form : <Site>{form}</Site>;
}
export function Workspace({ admin = false, children }) {
  const router = useRouter(),
    cache = useQueryClient();
  const { data, error, refetch } = useQuery({
    queryKey: ["me"],
    queryFn: () => api("auth/me"),
  });
  if (error?.status === 401) return <Access />;
  if (error)
    return (
      <Site>
        <p>{error.message}</p>
        <Button onClick={() => refetch()}>Retry</Button>
      </Site>
    );
  if (!data)
    return <div className="panel animate-pulse">Opening workspace…</div>;
  if (admin && data.role === "Customer")
    return (
      <Site>
        Staff access required. <Link href="/account">My account</Link>
      </Site>
    );
  if (admin) return children;
  return (
    <div className="workspace market">
      <aside>
        <Brand />
        {
          <Link href="/account">
            <LayoutDashboard size={18} />
            My account
          </Link>
        }
        {data.role !== "Customer" && (
          <Link href={admin ? "/account" : "/admin"}>
            {admin ? "My account" : "Administration"}
          </Link>
        )}
        <Button
          variant="outline"
          onClick={async () => {
            try {
              await api("auth/logout", {});
              cache.clear();
              router.replace("/");
            } catch (e) {
              toast.error(e.message);
            }
          }}
        >
          <LogOut size={16} />
          Sign out
        </Button>
      </aside>
      <main>
        <p>
          {data.role} · {data.email}
        </p>
        {
          <>
            <Orders />
            <Access change />
          </>
        }
      </main>
    </div>
  );
}
