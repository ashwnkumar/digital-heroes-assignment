"use client";

import { Fragment, useState } from "react";
import { Check, LoaderCircle, Send, WandSparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export interface AdminProofRecord {
  id: string;
  orderId: string;
  orderNumber: string;
  orderItemId: string;
  productName: string;
  version: number;
  status: string;
  createdAt: string;
  snapshotJson: string;
}

export function PhaseFourControls({ proofs }: { proofs: AdminProofRecord[] }) {
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [snapshots, setSnapshots] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Record<string, string>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const orderedProofs = [...proofs].sort((left, right) => {
    const statusOrder = proofStatusOrder(left.status) - proofStatusOrder(right.status);
    if (statusOrder !== 0) return statusOrder;
    const newestFirst = Date.parse(right.createdAt) - Date.parse(left.createdAt);
    if (Number.isFinite(newestFirst) && newestFirst !== 0) return newestFirst;
    return right.version - left.version;
  });
  const call = async (proof: AdminProofRecord, action: "version" | "generate" | "complete") => {
    setBusyId(proof.id);
    try {
      const endpoint = action === "version" ? "/api/admin/proofs/version" : action === "generate" ? "/api/admin/production/generate" : "/api/admin/orders/complete";
      let snapshotJson: unknown;
      if (action === "version") {
        try { snapshotJson = JSON.parse(snapshots[proof.id] ?? proof.snapshotJson); }
        catch { throw new Error("Updated proof JSON is invalid. Fix the JSON before issuing the next version."); }
      }
      const body = action === "version" ? { orderItemId: proof.orderItemId, notes: notes[proof.id] ?? "", snapshotJson } : action === "generate" ? { proofId: proof.id } : { orderId: proof.orderId };
      const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await response.json() as { error?: string; proofId?: string; downloadUrl?: string; downloadFileName?: string; folderName?: string; fileCount?: number };
      if (!response.ok) throw new Error(data.error ?? "The action could not be completed.");
      if (action === "generate") {
        if (!data.downloadUrl) throw new Error("The print files were generated, but the download link could not be created. Check the production-outputs storage configuration and try again.");
        window.location.assign(data.downloadUrl);
      }
      setMessages((current) => ({ ...current, [proof.id]: action === "version" ? "A new proof version was issued." : action === "generate" ? `Print files ready: ${data.downloadFileName ?? "bundle.zip"}.` : "Order marked complete and customer notified." }));
      if (action === "complete") window.location.reload();
      if (action === "version") setEditingId(null);
    } catch (error) {
      setMessages((current) => ({ ...current, [proof.id]: error instanceof Error ? error.message : "Action failed." }));
    } finally { setBusyId(null); }
  };

  if (!proofs.length) return <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">No paid orders have proofs yet.</p>;
  return (
    <div className="overflow-hidden rounded-lg border bg-card">
      <Table className="min-w-[760px]">
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="pl-4">Product and order</TableHead>
            <TableHead>Version</TableHead>
            <TableHead>Received</TableHead>
            <TableHead className="pr-4 text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {orderedProofs.map((proof) => (
            <Fragment key={proof.id}>
              <TableRow>
                <TableCell className="min-w-56 whitespace-normal pl-4">
                  <p className="font-medium">{proof.productName}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{proof.orderNumber}</p>
                </TableCell>
                <TableCell>
                  <div className="flex flex-col items-start gap-1.5">
                    <span className="text-sm">Version {proof.version}</span>
                    <span className="inline-flex items-center gap-2 text-xs capitalize text-muted-foreground"><span aria-hidden="true" className={`size-2 rounded-full ${proof.status === "approved" ? "bg-emerald-600" : proof.status === "changes_requested" ? "bg-amber-600" : "bg-primary"}`} />{proof.status.replaceAll("_", " ")}</span>
                  </div>
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  <time dateTime={proof.createdAt}>{new Date(proof.createdAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</time>
                </TableCell>
                <TableCell className="pr-4 text-right">
                  {proof.status === "approved" ? <div className="flex justify-end gap-2">
                    <Button type="button" size="sm" disabled={busyId === proof.id} onClick={() => void call(proof, "generate")}><WandSparkles className="mr-2 size-4" />Generate files</Button>
                    <Button type="button" size="sm" variant="outline" disabled={busyId === proof.id} onClick={() => void call(proof, "complete")}><Check className="mr-2 size-4" />Complete order</Button>
                  </div> : proof.status === "changes_requested" ? <Button type="button" size="sm" variant="outline" onClick={() => setEditingId(editingId === proof.id ? null : proof.id)}>{editingId === proof.id ? "Close revision" : "Edit revision"}</Button> : <span className="text-sm text-muted-foreground">Awaiting review</span>}
                </TableCell>
              </TableRow>
              {editingId === proof.id && proof.status === "changes_requested" && <TableRow>
                <TableCell colSpan={4} className="whitespace-normal bg-muted/30 p-4 sm:p-6">
                  <div className="mx-auto max-w-4xl space-y-3">
                    <div><label className="text-sm font-medium" htmlFor={`version-notes-${proof.id}`}>Revision summary</label><Textarea id={`version-notes-${proof.id}`} value={notes[proof.id] ?? ""} onChange={(event) => setNotes((current) => ({ ...current, [proof.id]: event.target.value }))} placeholder="Describe what changed in this proof" maxLength={2000} className="mt-1.5" /></div>
                    <div><label className="text-sm font-medium" htmlFor={`version-snapshot-${proof.id}`}>Updated artwork data</label><Textarea id={`version-snapshot-${proof.id}`} className="mt-1.5 min-h-40 font-mono text-xs" value={snapshots[proof.id] ?? proof.snapshotJson} onChange={(event) => setSnapshots((current) => ({ ...current, [proof.id]: event.target.value }))} spellCheck={false} /></div>
                    <p className="text-xs text-muted-foreground">Existing uploaded images remain attached to the revised proof.</p>
                    <Button type="button" variant="outline" size="sm" disabled={busyId === proof.id} onClick={() => void call(proof, "version")}><Send className="mr-2 size-4" />Issue next version</Button>
                  </div>
                </TableCell>
              </TableRow>}
              {messages[proof.id] && <TableRow><TableCell colSpan={4} className="whitespace-normal pl-4 text-sm text-muted-foreground" role="status">{busyId === proof.id && <LoaderCircle className="mr-2 inline size-3 animate-spin" />}{messages[proof.id]}</TableCell></TableRow>}
            </Fragment>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function proofStatusOrder(status: string) {
  if (status === "approved") return 0;
  if (status === "pending_review") return 1;
  if (status === "changes_requested") return 2;
  return 3;
}
