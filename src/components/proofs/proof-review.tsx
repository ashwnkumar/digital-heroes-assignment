"use client";

import { useState } from "react";
import { CheckCircle2, FileCheck2, LoaderCircle, MessageSquareText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";

export interface CustomerProof {
  id: string;
  orderNumber: string;
  productName: string;
  version: number;
  status: string;
  notes: string | null;
  createdAt: string;
}

export function ProofReview({ proofs }: { proofs: CustomerProof[] }) {
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [previewUrls, setPreviewUrls] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Record<string, string>>({});

  const loadPreview = async (proofId: string) => {
    setBusyId(proofId);
    try {
      const response = await fetch(`/api/proofs/${proofId}/preview`);
      const data = await response.json() as { url?: string; error?: string };
      if (!response.ok || !data.url) throw new Error(data.error ?? "Could not open proof preview.");
      setPreviewUrls((current) => ({ ...current, [proofId]: data.url! }));
      setMessages((current) => ({ ...current, [proofId]: "Preview ready. Links expire after 10 minutes." }));
    } catch (error) {
      setMessages((current) => ({ ...current, [proofId]: error instanceof Error ? error.message : "Could not open preview." }));
    } finally { setBusyId(null); }
  };

  const respond = async (proof: CustomerProof, action: "approved" | "changes_requested") => {
    setBusyId(proof.id);
    try {
      const response = await fetch("/api/proofs/respond", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ proofId: proof.id, action, notes: notes[proof.id] ?? "" }),
      });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Could not save your response.");
      setMessages((current) => ({ ...current, [proof.id]: action === "approved" ? "Proof approved. The order is cleared for production." : "Change request recorded." }));
      window.location.reload();
    } catch (error) {
      setMessages((current) => ({ ...current, [proof.id]: error instanceof Error ? error.message : "Could not save your response." }));
    } finally { setBusyId(null); }
  };

  if (proofs.length === 0) return <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">No proofs are awaiting review.</p>;
  return <div className="space-y-4">{proofs.map((proof) => (
    <Card key={proof.id} className="border-border/90 bg-card">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 font-heading text-base"><FileCheck2 className="size-4 text-[var(--brand)]" />{proof.productName || "Order proof"} · {proof.orderNumber}</CardTitle>
          <Badge variant="outline" className="font-mono text-[10px]">v{proof.version} · {proof.status.replaceAll("_", " ")}</Badge>
        </div>
        <CardDescription>Issued {new Date(proof.createdAt).toLocaleDateString()}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {proof.notes && <p className="rounded-md bg-secondary/50 p-3 text-sm">Review notes: {proof.notes}</p>}
        {!previewUrls[proof.id] ? <Button type="button" variant="outline" size="sm" disabled={busyId === proof.id} onClick={() => void loadPreview(proof.id)}>{busyId === proof.id && <LoaderCircle className="mr-2 size-4 animate-spin" />}Open proof preview</Button> : <iframe title={`Proof v${proof.version} preview`} src={previewUrls[proof.id]} className="h-[420px] w-full rounded-md border bg-white" />}
        {proof.status === "pending_review" && <>
          <label htmlFor={`proof-notes-${proof.id}`} className="flex items-center gap-2 text-sm font-medium"><MessageSquareText className="size-4" />Change request notes</label>
          <Textarea id={`proof-notes-${proof.id}`} value={notes[proof.id] ?? ""} onChange={(event) => setNotes((current) => ({ ...current, [proof.id]: event.target.value }))} placeholder="Describe what should be changed" maxLength={2000} />
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={busyId === proof.id} onClick={() => void respond(proof, "approved")}><CheckCircle2 className="mr-2 size-4" />Approve proof</Button>
            <Button type="button" variant="outline" disabled={busyId === proof.id || !(notes[proof.id] ?? "").trim()} onClick={() => void respond(proof, "changes_requested")}>Request changes</Button>
          </div>
        </>}
        {messages[proof.id] && <p role="status" className="text-sm text-muted-foreground">{messages[proof.id]}</p>}
      </CardContent>
    </Card>
  ))}</div>;
}
