"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

export function ReorderButton({ savedDesignId }: { savedDesignId: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reorder = async () => {
    setBusy(true); setError(null);
    try {
      const cloned = await fetch("/api/customer/reorder", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ savedDesignId }) });
      const cloneData = await cloned.json() as { error?: string; savedDesignId?: string };
      if (!cloned.ok || !cloneData.savedDesignId) throw new Error(cloneData.error ?? "Could not prepare this reorder.");
      const checkout = await fetch("/api/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ savedDesignId: cloneData.savedDesignId }) });
      const checkoutData = await checkout.json() as { error?: string; url?: string };
      if (!checkout.ok || !checkoutData.url) throw new Error(checkoutData.error ?? "Could not start checkout.");
      window.location.assign(checkoutData.url);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not start reorder."); setBusy(false); }
  };
  return <div className="space-y-1"><Button size="sm" onClick={() => void reorder()} disabled={busy}>{busy ? "Preparing checkout…" : "Reorder"}</Button>{error && <p role="alert" className="max-w-56 text-xs text-destructive">{error}</p>}</div>;
}
