"use client";

import { useMemo, useState } from "react";
import { Download, LoaderCircle, LockKeyhole } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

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
  const [orderRows, setOrderRows] = useState(orders);
  const [query, setQuery] = useState("");
  const [stage, setStage] = useState("all");
  const [division, setDivision] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [includeArchived, setIncludeArchived] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [messages, setMessages] = useState<Record<string, string>>({});
  const divisions = [...new Set(orderRows.map((order) => order.division).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const visible = useMemo(() => orderRows.filter((order) => {
    const needle = query.trim().toLowerCase();
    return (!needle || [order.orderNumber, order.customerName, order.customerEmail, order.product, order.division].some((value) => value.toLowerCase().includes(needle)))
      && (stage === "all" || order.stage === stage)
      && (division === "all" || order.division === division)
      && (!from || order.createdAt.slice(0, 10) >= from)
      && (!to || order.createdAt.slice(0, 10) <= to)
      && (includeArchived || !order.archived);
  }).sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt)), [orderRows, query, stage, division, from, to, includeArchived]);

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
      setOrderRows((current) => current.map((row) => row.id === order.id
        ? { ...row, ...(nextStage ? { stage: nextStage } : {}), ...(archive !== undefined ? { archived: archive } : {}) }
        : row));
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
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
      <Input aria-label="Search jobs" placeholder="Order, customer, email, product" value={query} onChange={(event) => setQuery(event.target.value)} className="xl:col-span-2" />
      <Select value={stage} onValueChange={setStage}><SelectTrigger aria-label="Filter by stage"><SelectValue placeholder="All stages" /></SelectTrigger><SelectContent><SelectItem value="all">All stages</SelectItem>{STAGES.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}</SelectContent></Select>
      <Select value={division} onValueChange={setDivision}><SelectTrigger aria-label="Filter by product family"><SelectValue placeholder="All product families" /></SelectTrigger><SelectContent><SelectItem value="all">All product families</SelectItem>{divisions.map((item) => <SelectItem key={item} value={item}>{item.replaceAll("-", " ")}</SelectItem>)}</SelectContent></Select>
      <div className="grid grid-cols-2 gap-2"><Input type="date" aria-label="Created from" value={from} onChange={(event) => setFrom(event.target.value)} /><Input type="date" aria-label="Created through" value={to} onChange={(event) => setTo(event.target.value)} /></div>
    </div>
    <label className="flex w-fit items-center gap-2 text-sm text-muted-foreground"><input type="checkbox" checked={includeArchived} onChange={(event) => setIncludeArchived(event.target.checked)} className="size-4 accent-primary" />Show archived jobs</label>
    <div className="rounded-md border">
      <Table className="min-w-[1100px]">
        <TableHeader className="bg-muted/40"><TableRow><TableHead>Order</TableHead><TableHead>Customer</TableHead><TableHead>Product</TableHead><TableHead>Created</TableHead><TableHead>Payment</TableHead><TableHead>Stage</TableHead><TableHead>Production files</TableHead><TableHead>Actions</TableHead></TableRow></TableHeader>
        <TableBody>
          {visible.map((order) => {
            const filesUnlocked = order.files.length > 0 && order.files.every((file) => file.unlocked);
            const canComplete = order.stage === "PRODUCTION" && order.approvedProof && filesUnlocked;
            const nextStage = STAGES[STAGES.indexOf(order.stage) + 1];
            return <TableRow key={order.id} className="align-top">
              <TableCell className="whitespace-normal font-medium">{order.orderNumber}<div className="mt-1 text-xs font-normal text-muted-foreground">{order.currency} {order.total.toFixed(2)}</div></TableCell>
              <TableCell className="whitespace-normal">{order.customerName}<div className="text-xs text-muted-foreground">{order.customerEmail}</div></TableCell>
              <TableCell className="whitespace-normal">{order.product}<div className="text-xs capitalize text-muted-foreground">{order.division.replaceAll("-", " ")}</div></TableCell>
              <TableCell>{new Date(order.createdAt).toLocaleDateString("en-GB")}</TableCell>
              <TableCell><Badge variant="outline">{order.paymentStatus}</Badge></TableCell>
              <TableCell>{order.stage === "COMPLETED" ? <Badge>{order.stage}</Badge> : <Select disabled={busy === order.id} value={order.stage} onValueChange={(value) => void mutate(order, value)}><SelectTrigger size="sm" aria-label={`Stage for ${order.orderNumber}`}><SelectValue /></SelectTrigger><SelectContent><SelectItem value={order.stage}>{order.stage}</SelectItem>{nextStage && nextStage !== "COMPLETED" && <SelectItem value={nextStage}>{nextStage}</SelectItem>}</SelectContent></Select>}</TableCell>
              <TableCell>
                <div className="flex flex-col items-start gap-2">
                  {order.approvedProof ? <Badge>Approved</Badge> : <Badge variant="outline"><LockKeyhole className="mr-1 size-3" />Locked</Badge>}
                  {order.files.length > 0 && <Dialog>
                    <DialogTrigger asChild><Button variant="link" size="sm" className="h-auto p-0 text-xs">{order.files.length} {order.files.length === 1 ? "file" : "files"}</Button></DialogTrigger>
                    <DialogContent className="sm:max-w-2xl">
                      <DialogHeader><DialogTitle>Production files</DialogTitle><DialogDescription>{order.orderNumber} · {order.files.length} {order.files.length === 1 ? "file" : "files"}</DialogDescription></DialogHeader>
                      <div className="max-h-[60vh] space-y-1 overflow-y-auto pr-2">
                        {order.files.map((file) => <div key={file.id} className="flex min-w-0 items-center justify-between gap-4 border-b py-2 last:border-0">
                          <span className="min-w-0 truncate text-sm" title={file.name}>{file.name}</span>
                          <Button variant="outline" size="sm" disabled={!file.unlocked || busy === file.id} onClick={() => void download(file.id, order.id)} className="shrink-0">
                            {busy === file.id ? <LoaderCircle className="animate-spin" /> : <Download />}{file.unlocked ? "Download" : "Locked"}
                          </Button>
                        </div>)}
                      </div>
                    </DialogContent>
                  </Dialog>}
                  {order.files.length === 0 && <span className="text-xs text-muted-foreground">No files</span>}
                </div>
              </TableCell>
              <TableCell className="whitespace-normal"><div className="flex min-w-32 flex-col items-start gap-2">{order.stage === "COMPLETED" ? <Button variant="outline" size="sm" disabled={busy === order.id} onClick={() => void mutate(order, undefined, !order.archived)}>{order.archived ? "Restore order" : "Archive order"}</Button> : canComplete ? <Button size="sm" disabled={busy === order.id} onClick={() => void mutate(order, "COMPLETED")}>{busy === order.id ? "Completing…" : "Mark complete"}</Button> : order.stage === "PRODUCTION" && order.approvedProof ? <Button asChild variant="outline" size="sm"><a href="#proofs-heading">Generate print bundle</a></Button> : order.stage === "PROOF" ? <Button asChild variant="outline" size="sm"><a href="#proofs-heading">Review proof controls</a></Button> : <span className="text-xs text-muted-foreground">Advance using the stage menu.</span>}{busy === order.id && !canComplete && <span className="text-xs text-muted-foreground">Saving…</span>}{messages[order.id] && <p role="status" className="max-w-52 text-xs text-muted-foreground">{messages[order.id]}</p>}</div></TableCell>
            </TableRow>;
          })}
        </TableBody>
      </Table>
      {visible.length === 0 && <p className="p-6 text-center text-sm text-muted-foreground">No jobs match these filters.</p>}
    </div>
  </div>;
}
