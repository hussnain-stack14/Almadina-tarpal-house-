"use client";
import { QueryClientProvider, QueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { FloatingWhatsApp } from "./whatsapp";
import { Toaster } from "sonner";
export default function Providers({ children }) {
  const [client] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  );
  return (
    <QueryClientProvider client={client}>
      {children}
      <FloatingWhatsApp />
      <Toaster richColors />
    </QueryClientProvider>
  );
}
