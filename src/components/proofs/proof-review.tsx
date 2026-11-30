"use client";

import { useState } from "react";
import { CheckCircle2, LoaderCircle } from "lucide-react";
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
      setMessages((current) => ({ ...current, [proofId]: "Proof preview is ready." }));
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

  if (proofs.length === 0) return <p className="border-y py-6 text-sm text-muted-foreground">No artwork proofs need your attention right now.</p>;
  return <div className="max-w-3xl space-y-4">{proofs.map((proof) => (
    <Card key={proof.id} className="rounded-md border shadow-none">
      <CardHeader className="border-b px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base font-semibold">{proof.productName || "Artwork proof"}</CardTitle>
          <Badge variant="outline" className="font-normal">{formatProofStatus(proof.status)}</Badge>
        </div>
        <CardDescription>Order {proof.orderNumber} · Version {proof.version} · {new Date(proof.createdAt).toLocaleDateString("en-GB")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 px-5 py-5">
        {proof.notes && <p className="border-l-2 border-primary pl-3 text-sm leading-6">{proof.notes}</p>}
        {!previewUrls[proof.id] ? <Button type="button" variant="outline" className="self-start" disabled={busyId === proof.id} onClick={() => void loadPreview(proof.id)}>{busyId === proof.id && <LoaderCircle className="mr-2 size-4 animate-spin" />}View proof</Button> : <iframe title={`Proof version ${proof.version} preview`} src={previewUrls[proof.id]} className="h-[420px] w-full rounded-sm border bg-white" />}
        {proof.status === "pending_review" && <>
          <div className="space-y-2">
            <label htmlFor={`proof-notes-${proof.id}`} className="text-sm font-medium">Would you like anything changed?</label>
            <Textarea id={`proof-notes-${proof.id}`} value={notes[proof.id] ?? ""} onChange={(event) => setNotes((current) => ({ ...current, [proof.id]: event.target.value }))} placeholder="Tell us what to update" maxLength={2000} />
          </div>
          <div className="flex flex-wrap gap-2 border-t pt-4">
            <Button type="button" disabled={busyId === proof.id} onClick={() => void respond(proof, "approved")}><CheckCircle2 className="mr-2 size-4" />Approve for production</Button>
            <Button type="button" variant="outline" disabled={busyId === proof.id || !(notes[proof.id] ?? "").trim()} onClick={() => void respond(proof, "changes_requested")}>Request a change</Button>
          </div>
        </>}
        {messages[proof.id] && <p role="status" className="text-sm text-muted-foreground">{messages[proof.id]}</p>}
      </CardContent>
    </Card>
  ))}</div>;
}

function formatProofStatus(status: string) {
  if (status === "pending_review") return "Needs your review";
  if (status === "changes_requested") return "Changes requested";
  if (status === "approved") return "Approved";
  return status.replaceAll("_", " ");
}
