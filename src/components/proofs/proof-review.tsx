"use client";

import { useState } from "react";
import { CheckCircle2, LoaderCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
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
  const [previews, setPreviews] = useState<Record<string, { url: string; isPdf: boolean }>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Record<string, string>>({});

  const loadPreview = async (proofId: string) => {
    setBusyId(proofId);
    try {
      const response = await fetch(`/api/proofs/${proofId}/preview`);
      const data = await response.json() as { url?: string; isPdf?: boolean; error?: string };
      if (!response.ok || !data.url) throw new Error(data.error ?? "Could not open proof preview.");
      setPreviews((current) => ({ ...current, [proofId]: { url: data.url!, isPdf: Boolean(data.isPdf) } }));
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
        {!previews[proof.id] ? <Button type="button" variant="outline" className="self-start" disabled={busyId === proof.id} onClick={() => void loadPreview(proof.id)}>{busyId === proof.id && <LoaderCircle className="mr-2 size-4 animate-spin" />}View proof</Button> : <Dialog>
          <DialogTrigger asChild>
            <button type="button" className="group block w-full overflow-hidden rounded-md border bg-muted/30 p-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2" aria-label={`Open full-size proof preview for ${proof.productName}`}>
              {previews[proof.id].isPdf ? <iframe title={`Proof version ${proof.version} preview`} src={previews[proof.id].url} className="pointer-events-none h-[320px] w-full rounded-sm bg-white" /> : <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={previews[proof.id].url} alt={`Print artwork for ${proof.productName}, order ${proof.orderNumber}`} className="mx-auto max-h-[360px] max-w-full object-contain" />
              </>}
              <span className="mt-2 block text-center text-xs text-muted-foreground group-hover:text-foreground">Select artwork to view it full size</span>
            </button>
          </DialogTrigger>
          <DialogContent className="flex max-h-[94vh] w-[calc(100vw-2rem)] max-w-6xl flex-col gap-3 overflow-hidden p-4 sm:p-6">
            <DialogHeader>
              <DialogTitle>{proof.productName}</DialogTitle>
              <DialogDescription>Order {proof.orderNumber} · Version {proof.version}</DialogDescription>
            </DialogHeader>
            <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto rounded-md border bg-muted/20 p-2 sm:p-4">
              {previews[proof.id].isPdf ? <iframe title={`Full-size proof version ${proof.version}`} src={previews[proof.id].url} className="h-[76vh] w-full bg-white" /> : <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={previews[proof.id].url} alt={`Full-size print artwork for ${proof.productName}, order ${proof.orderNumber}`} className="max-h-[76vh] max-w-full object-contain" />
              </>}
            </div>
          </DialogContent>
        </Dialog>}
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
