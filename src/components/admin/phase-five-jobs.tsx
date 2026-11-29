"use client";

import { useMemo, useState } from "react";
import { Download, LoaderCircle, LockKeyhole } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export interface AdminJobRow {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  stage: string;
  paymentStatus: string;
  total: number;
  currency: string;
  createdAt: string;
  division: string;
  product: string;
  archived: boolean;
  approvedProof: boolean;
  files: { id: string; name: string; type: string; unlocked: boolean }[];
}

const STAGES = ["QUOTE", "ORDER", "ARTWORK", "PROOF", "PRODUCTION", "COMPLETED"];

export function PhaseFiveJobs({ orders }: { orders: AdminJobRow[] }) {
  const [query, setQuery] = useState("");
  const [stage, setStage] = useState("all");
  const [division, setDivision] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [includeArchived, setIncludeArchived] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [messages, setMessages] = useState<Record<string, string>>({});
  const divisions = [...new Set(orders.map((order) => order.division).filter(Boolean))];
  const visible = useMemo(() => orders.filter((order) => {
    const needle = query.trim().toLowerCase();
    return (!needle || [order.orderNumber, order.customerName, order.customerEmail, order.product, order.division].some((value) => value.toLowerCase().includes(needle)))
      && (stage === "all" || order.stage === stage)
      && (division === "all" || order.division === division)
      && (!from || order.createdAt.slice(0, 10) >= from)
      && (!to || order.createdAt.slice(0, 10) <= to)
      && (includeArchived || !order.archived);
  }), [orders, query, stage, division, from, to, includeArchived]);

  const mutate = async (order: AdminJobRow, nextStage?: string, archive?: boolean) => {
    setBusy(order.id);
    setMessages((current) => ({ ...current, [order.id]: "" }));
    try {
      const response = nextStage === "COMPLETED"
        ? await fetch("/api/admin/orders/complete", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId: order.id }) })
        : await fetch(nextStage ? "/api/admin/jobs" : "/api/admin/manage", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(nextStage ? { orderId: order.id, pipelineStage: nextStage } : { type: "order", id: order.id, values: { is_archived: archive } }) });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Could not update this order.");
      setMessages((current) => ({ ...current, [order.id]: nextStage ? `Stage updated to ${nextStage}.` : archive ? "Order archived." : "Order restored." }));
      window.location.reload();
    } catch (error) {
      setMessages((current) => ({ ...current, [order.id]: error instanceof Error ? error.message : "Update failed." }));
    } finally {
      setBusy(null);
    }
  };

  const download = async (fileId: string, orderId: string) => {
    setBusy(fileId);
    try {
      const response = await fetch(`/api/admin/production/download?fileId=${encodeURIComponent(fileId)}`);
      const data = await response.json() as { error?: string; url?: string };
      if (!response.ok || !data.url) throw new Error(data.error ?? "Could not create download link.");
      window.location.assign(data.url);
    } catch (error) {
      setMessages((current) => ({ ...current, [orderId]: error instanceof Error ? error.message : "Download failed." }));
    } finally {
      setBusy(null);
    }
  };

  return <div className="space-y-4">
    <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-5">
      <input aria-label="Search jobs" placeholder="Order, customer, email, product…" value={query} onChange={(event) => setQuery(event.target.value)} className="h-9 rounded-md border bg-background px-3 text-sm" />
      <select aria-label="Filter by stage" value={stage} onChange={(event) => setStage(event.target.value)} className="h-9 rounded-md border bg-background px-3 text-sm"><option value="all">All stages</option>{STAGES.map((item) => <option key={item}>{item}</option>)}</select>
      <select aria-label="Filter by division" value={division} onChange={(event) => setDivision(event.target.value)} className="h-9 rounded-md border bg-background px-3 text-sm"><option value="all">All divisions</option>{divisions.map((item) => <option key={item}>{item}</option>)}</select>
      <input type="date" aria-label="Created from" value={from} onChange={(event) => setFrom(event.target.value)} className="h-9 rounded-md border bg-background px-3 text-sm" />
      <input type="date" aria-label="Created through" value={to} onChange={(event) => setTo(event.target.value)} className="h-9 rounded-md border bg-background px-3 text-sm" />
    </div>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={includeArchived} onChange={(event) => setIncludeArchived(event.target.checked)} />Include archived completed jobs</label>
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full min-w-[1050px] text-left text-sm">
        <thead className="bg-secondary/50 font-mono text-[10px] uppercase"><tr><th className="p-3">Job</th><th className="p-3">Customer</th><th className="p-3">Division / product</th><th className="p-3">Created</th><th className="p-3">Payment</th><th className="p-3">Stage</th><th className="p-3">Production files</th><th className="p-3">Admin actions</th></tr></thead>
        <tbody>
          {visible.map((order) => {
            const filesUnlocked = order.files.length > 0 && order.files.every((file) => file.unlocked);
            const canComplete = order.stage === "PRODUCTION" && order.approvedProof && filesUnlocked;
            const nextStage = STAGES[STAGES.indexOf(order.stage) + 1];
            return <tr key={order.id} className="border-t align-top">
              <td className="p-3 font-medium">{order.orderNumber}<div className="mt-1 text-xs text-muted-foreground">{order.currency} {order.total.toFixed(2)}</div></td>
              <td className="p-3">{order.customerName}<div className="text-xs text-muted-foreground">{order.customerEmail}</div></td>
              <td className="p-3">{order.division}<div className="text-xs text-muted-foreground">{order.product}</div></td>
              <td className="p-3">{new Date(order.createdAt).toLocaleDateString("en-GB")}</td>
              <td className="p-3"><Badge variant="outline">{order.paymentStatus}</Badge></td>
              <td className="p-3">{order.stage === "COMPLETED" ? <Badge>{order.stage}</Badge> : <select disabled={busy === order.id} aria-label={`Stage for ${order.orderNumber}`} value={order.stage} onChange={(event) => void mutate(order, event.target.value)} className="h-8 rounded-md border bg-background px-2"><option value={order.stage}>{order.stage}</option>{nextStage && nextStage !== "COMPLETED" && <option value={nextStage}>{nextStage}</option>}</select>}</td>
              <td className="p-3"><div className="mb-2 flex items-center gap-1 text-xs">{order.approvedProof ? <Badge>Approved</Badge> : <Badge variant="outline"><LockKeyhole className="mr-1 size-3" />Locked</Badge>}</div>{order.files.length ? <div className="space-y-1">{order.files.map((file) => <Button key={file.id} variant="link" size="sm" disabled={!file.unlocked || busy === file.id} className="h-auto justify-start p-0 text-xs" onClick={() => void download(file.id, order.id)}>{busy === file.id ? <LoaderCircle className="mr-1 size-3 animate-spin" /> : <Download className="mr-1 size-3" />}{file.name}{!file.unlocked && " (locked)"}</Button>)}</div> : <span className="text-xs text-muted-foreground">No generated files</span>}</td>
              <td className="p-3"><div className="flex flex-col items-start gap-2">{order.stage === "COMPLETED" ? <Button variant="outline" size="sm" disabled={busy === order.id} onClick={() => void mutate(order, undefined, !order.archived)}>{order.archived ? "Restore order" : "Archive order"}</Button> : canComplete ? <Button size="sm" disabled={busy === order.id} onClick={() => void mutate(order, "COMPLETED")}>{busy === order.id ? "Completing…" : "Mark complete"}</Button> : order.stage === "PRODUCTION" && order.approvedProof ? <Button asChild variant="outline" size="sm"><a href="#proofs-heading">Generate print bundle</a></Button> : order.stage === "PROOF" ? <Button asChild variant="outline" size="sm"><a href="#proofs-heading">Review proof controls</a></Button> : <span className="text-xs text-muted-foreground">Advance using the stage menu.</span>}{busy === order.id && !canComplete && <span className="text-xs text-muted-foreground">Saving…</span>}{messages[order.id] && <p role="status" className="max-w-52 text-xs text-muted-foreground">{messages[order.id]}</p>}</div></td>
            </tr>;
          })}
        </tbody>
      </table>
      {visible.length === 0 && <p className="p-6 text-center text-sm text-muted-foreground">No jobs match these filters.</p>}
    </div>
  </div>;
}
