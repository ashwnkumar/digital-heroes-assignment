"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, Eye, LoaderCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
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
  const [activePreviewId, setActivePreviewId] = useState<string | null>(null);
  const orderedProofs = useMemo(() => [...proofs].sort((left, right) => {
    const rank = (status: string) => status === "pending_review" ? 0 : status === "changes_requested" ? 1 : status === "approved" ? 2 : status === "superseded" ? 3 : 4;
    return rank(left.status) - rank(right.status)
      || Date.parse(right.createdAt) - Date.parse(left.createdAt)
      || right.version - left.version;
  }), [proofs]);
  const activeProof = orderedProofs.find((proof) => proof.id === activePreviewId);
  const activePreview = activePreviewId ? previews[activePreviewId] : null;

  const loadPreview = async (proof: CustomerProof) => {
    setBusyId(proof.id);
    try {
      const response = await fetch(`/api/proofs/${proof.id}/preview`);
      const data = await response.json() as { url?: string; isPdf?: boolean; error?: string };
      if (!response.ok || !data.url) throw new Error(data.error ?? "Could not open proof preview.");
      setPreviews((current) => ({ ...current, [proof.id]: { url: data.url!, isPdf: Boolean(data.isPdf) } }));
      setActivePreviewId(proof.id);
    } catch (error) {
      setMessages((current) => ({ ...current, [proof.id]: error instanceof Error ? error.message : "Could not open preview." }));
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
  return <>
    <div className="max-w-full overflow-x-auto rounded-md border bg-card">
      <Table className="w-full min-w-[760px]">
        <TableHeader className="bg-muted/40">
          <TableRow className="hover:bg-transparent">
            <TableHead className="pl-4">Order</TableHead>
            <TableHead>Proof</TableHead>
            <TableHead>Updated and notes</TableHead>
            <TableHead className="pr-4">Action</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {orderedProofs.map((proof) => <TableRow key={proof.id}>
            <TableCell className="min-w-48 whitespace-normal py-4 pl-4">
              <p className="font-medium">{proof.productName || "Artwork proof"}</p>
              <p className="mt-1 text-xs text-muted-foreground">{proof.orderNumber}</p>
            </TableCell>
            <TableCell className="min-w-40 py-4">
              <div className="flex flex-col items-start gap-1.5">
                <ProofStatusBadge status={proof.status} />
                <span className="text-xs text-muted-foreground">Version {proof.version}</span>
              </div>
            </TableCell>
            <TableCell className="min-w-52 whitespace-normal py-4">
              <time className="block whitespace-nowrap text-sm text-muted-foreground" dateTime={proof.createdAt}>{new Date(proof.createdAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</time>
              <p className="mt-1 line-clamp-2 text-sm leading-5 text-muted-foreground">{proof.notes || "No notes"}</p>
            </TableCell>
            <TableCell className="min-w-36 py-4 pr-4">
              <Button type="button" size="sm" variant={proof.status === "pending_review" ? "default" : "outline"} disabled={busyId === proof.id} onClick={() => previews[proof.id] ? setActivePreviewId(proof.id) : void loadPreview(proof)}>
                {busyId === proof.id ? <LoaderCircle className="mr-2 size-4 animate-spin" /> : <Eye className="mr-2 size-4" />}
                {busyId === proof.id ? "Loading" : proof.status === "pending_review" ? "Review proof" : "View proof"}
              </Button>
              {messages[proof.id] && <p role="status" className="mt-2 max-w-44 text-xs text-destructive">{messages[proof.id]}</p>}
            </TableCell>
          </TableRow>)}
        </TableBody>
      </Table>
    </div>
    <Dialog open={Boolean(activePreview && activeProof)} onOpenChange={(open) => { if (!open) setActivePreviewId(null); }}>
      {activePreview && activeProof && <DialogContent className="flex max-h-[94vh] w-[calc(100vw-2rem)] max-w-6xl flex-col gap-5 overflow-y-auto p-4 sm:max-w-6xl sm:p-6">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 pr-8">
            <DialogTitle className="text-lg">{activeProof.productName}</DialogTitle>
            <ProofStatusBadge status={activeProof.status} />
          </div>
          <DialogDescription>Order {activeProof.orderNumber} · Version {activeProof.version}</DialogDescription>
        </DialogHeader>
        <div className="grid min-h-0 min-w-0 gap-5 xl:grid-cols-[minmax(0,1fr)_21rem]">
          <div className="flex h-[min(68vh,48rem)] min-h-[24rem] min-w-0 items-center justify-center overflow-hidden rounded-lg border bg-muted/20 p-4 sm:p-8">
            {activePreview.isPdf ? <iframe title={`Full-size proof version ${activeProof.version}`} src={activePreview.url} className="h-full min-h-[24rem] w-full bg-white" /> : <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={activePreview.url} alt={`Artwork proof for ${activeProof.productName}, order ${activeProof.orderNumber}`} className="h-full w-full object-contain" />
            </>}
          </div>
          <div className="space-y-5 rounded-lg border bg-muted/20 p-5 sm:p-6">
            <div>
              <h3 className="font-medium">Review this proof</h3>
              <p className="mt-1 text-sm text-muted-foreground">Check the artwork and notes before choosing how to proceed.</p>
            </div>
            <div className="rounded-md bg-background p-4">
              <h4 className="text-sm font-medium">Notes from the print team</h4>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-5">{activeProof.notes || "No notes provided."}</p>
            </div>
            {activeProof.status === "pending_review" ? <div className="space-y-3 border-t pt-5">
              <label htmlFor={`proof-response-${activeProof.id}`} className="text-sm font-medium">Your response</label>
              <Textarea id={`proof-response-${activeProof.id}`} value={notes[activeProof.id] ?? ""} onChange={(event) => setNotes((current) => ({ ...current, [activeProof.id]: event.target.value }))} placeholder="Describe any changes you need" maxLength={2000} />
              <div className="grid gap-2">
                <Button type="button" disabled={busyId === activeProof.id} onClick={() => void respond(activeProof, "approved")}><CheckCircle2 className="mr-2 size-4" />Approve proof</Button>
                <Button type="button" variant="outline" disabled={busyId === activeProof.id || !(notes[activeProof.id] ?? "").trim()} onClick={() => void respond(activeProof, "changes_requested")}>Request changes</Button>
              </div>
            </div> : <p className="border-t pt-5 text-sm text-muted-foreground">{activeProof.status === "changes_requested" ? "Your change request has been sent to the print team." : activeProof.status === "approved" ? "This proof is approved for production." : activeProof.status === "superseded" ? "A newer version replaced this proof." : formatProofStatus(activeProof.status)}</p>}
            {messages[activeProof.id] && <p role="status" className="text-sm text-destructive">{messages[activeProof.id]}</p>}
          </div>
        </div>
      </DialogContent>}
    </Dialog>
  </>;
}

function formatProofStatus(status: string) {
  if (status === "pending_review") return "Needs your review";
  if (status === "changes_requested") return "Changes requested";
  if (status === "approved") return "Approved";
  if (status === "superseded") return "Previous version";
  return status.replaceAll("_", " ");
}

function ProofStatusBadge({ status }: { status: string }) {
  if (status === "pending_review") return <Badge className="border-transparent bg-primary text-primary-foreground">Needs your review</Badge>;
  if (status === "approved") return <Badge className="border-transparent bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200">Approved</Badge>;
  if (status === "changes_requested") return <Badge className="border-transparent bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200">Changes requested</Badge>;
  if (status === "superseded") return <Badge variant="secondary">Previous version</Badge>;
  return <Badge variant="outline">{formatProofStatus(status)}</Badge>;
}
