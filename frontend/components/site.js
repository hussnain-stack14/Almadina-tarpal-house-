"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "./api";
import Link from "next/link";
import { Layers, UserRound } from "lucide-react";
export function Brand() {
  const { data } = useQuery({
    queryKey: ["public-settings"],
    queryFn: () => api("public/settings"),
    staleTime: 60000,
  });
  return (
    <Link href="/" className="brand">
      {data?.logo ? (
        <span
          aria-label="Business logo"
          role="img"
          style={{
            width: 36,
            height: 36,
            background:
              "center/contain no-repeat url(" + JSON.stringify(data.logo) + ")",
          }}
        />
      ) : (
        <Layers size={34} />
      )}
      <span>
        {data?.business && data.business !== "Almadina Tarpal House" ? (
          data.business
        ) : (
          <>
            Almadina<small>Tarpal House</small>
          </>
        )}
      </span>
    </Link>
  );
}
