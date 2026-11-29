"use client";

import { useState } from "react";
import { Download, LoaderCircle, Send, WandSparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";

export interface AdminProofRecord {
  id: string;
  orderId: string;
  orderNumber: string;
  orderItemId: string;
  productName: string;
  version: number;
  status: string;
  snapshotJson: string;
}

export function PhaseFourControls({ proofs }: { proofs: AdminProofRecord[] }) {
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [snapshots, setSnapshots] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Record<string, string>>({});
  const call = async (proof: AdminProofRecord, action: "version" | "generate" | "complete") => {
    // Open the tab during the button click. Browsers block window.open after an
    // awaited request because it is no longer tied to the user's gesture.
    const downloadWindow = action === "generate" ? window.open("about:blank", "_blank") : null;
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
      const data = await response.json() as { error?: string; proofId?: string; downloadUrl?: string; folderName?: string; fileCount?: number };
      if (!response.ok) throw new Error(data.error ?? "The action could not be completed.");
      if (action === "generate") {
        if (!data.downloadUrl) throw new Error("The print files were generated, but the download link could not be created. Check the production-outputs storage configuration and try again.");
        if (downloadWindow) downloadWindow.location.href = data.downloadUrl;
        else window.location.href = data.downloadUrl;
      }
      setMessages((current) => ({ ...current, [proof.id]: action === "version" ? "A new proof version was issued." : action === "generate" ? `Generated ${data.fileCount} print files in ${data.folderName}.` : "Order marked complete and customer notified." }));
      if (action === "complete") window.location.reload();
    } catch (error) {
      downloadWindow?.close();
      setMessages((current) => ({ ...current, [proof.id]: error instanceof Error ? error.message : "Action failed." }));
    } finally { setBusyId(null); }
  };

  if (!proofs.length) return <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">No paid orders have proofs yet.</p>;
  return <div className="grid gap-4 lg:grid-cols-2">{proofs.map((proof) => (
    <Card key={proof.id} className="border-border/90 bg-card">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2"><div><CardTitle className="font-heading text-base">{proof.productName}</CardTitle><CardDescription>{proof.orderNumber}</CardDescription></div><Badge variant="outline" className="font-mono text-[10px]">v{proof.version} · {proof.status.replaceAll("_", " ")}</Badge></div>
      </CardHeader>
      <CardContent className="space-y-3">
        {proof.status === "changes_requested" && <>
          <label className="text-sm font-medium" htmlFor={`version-notes-${proof.id}`}>Revision summary</label>
          <Textarea id={`version-notes-${proof.id}`} value={notes[proof.id] ?? ""} onChange={(event) => setNotes((current) => ({ ...current, [proof.id]: event.target.value }))} placeholder="Describe what changed in this proof" maxLength={2000} />
          <label className="text-sm font-medium" htmlFor={`version-snapshot-${proof.id}`}>Updated proof artwork data (JSON)</label>
          <Textarea id={`version-snapshot-${proof.id}`} className="min-h-40 font-mono text-xs" value={snapshots[proof.id] ?? proof.snapshotJson} onChange={(event) => setSnapshots((current) => ({ ...current, [proof.id]: event.target.value }))} spellCheck={false} />
          <p className="text-xs text-muted-foreground">Edit the text/image element state to prepare the revised proof. Existing private image uploads remain attached by storage path.</p>
          <Button type="button" variant="outline" size="sm" disabled={busyId === proof.id} onClick={() => void call(proof, "version")}><Send className="mr-2 size-4" />Issue next version</Button>
        </>}
        {proof.status === "approved" && <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" disabled={busyId === proof.id} onClick={() => void call(proof, "generate")}><WandSparkles className="mr-2 size-4" />Generate print bundle</Button>
          <Button type="button" size="sm" variant="outline" disabled={busyId === proof.id} onClick={() => void call(proof, "complete")}><Download className="mr-2 size-4" />Mark order complete</Button>
        </div>}
        {busyId === proof.id && <p className="flex items-center gap-2 text-xs text-muted-foreground"><LoaderCircle className="size-3 animate-spin" />Working…</p>}
        {messages[proof.id] && <p role="status" className="text-sm text-muted-foreground">{messages[proof.id]}</p>}
      </CardContent>
    </Card>
  ))}</div>;
}
