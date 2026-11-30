"use client";

import { Fragment, useState } from "react";
import { Check, CheckCircle2, Circle, LoaderCircle, Send, WandSparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export interface AdminProofRecord {
  id: string;
  orderId: string;
  orderNumber: string;
  orderItemId: string;
  productName: string;
  version: number;
  status: string;
  orderStage: string;
  productionFilesUnlocked: boolean;
  createdAt: string;
  snapshotJson: string;
}

type GenerationState = {
  proofId: string;
  phase: "render" | "package" | "upload" | "unlock" | "ready" | "error";
  completed?: number;
  total?: number;
  error?: string;
  downloadUrl?: string;
  downloadFileName?: string;
};

type GenerationEvent =
  | { type: "progress"; phase: "render" | "package" | "upload" | "unlock"; completed?: number; total?: number }
  | { type: "done"; data: { downloadUrl?: string; downloadFileName?: string } }
  | { type: "error"; error: string };

export function PhaseFourControls({ proofs }: { proofs: AdminProofRecord[] }) {
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [snapshots, setSnapshots] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Record<string, string>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [generation, setGeneration] = useState<GenerationState | null>(null);
  const [completedOrders, setCompletedOrders] = useState(() => new Set(proofs.filter((proof) => proof.orderStage === "COMPLETED").map((proof) => proof.orderId)));
  const [generatedProofs, setGeneratedProofs] = useState(() => new Set(proofs.filter((proof) => proof.productionFilesUnlocked).map((proof) => proof.id)));
  const orderedProofs = [...proofs].sort((left, right) => {
    const statusOrder = proofStatusOrder(left.status) - proofStatusOrder(right.status);
    if (statusOrder !== 0) return statusOrder;
    const newestFirst = Date.parse(right.createdAt) - Date.parse(left.createdAt);
    if (Number.isFinite(newestFirst) && newestFirst !== 0) return newestFirst;
    return right.version - left.version;
  });
  const call = async (proof: AdminProofRecord, action: "version" | "generate" | "complete") => {
    setBusyId(proof.id);
    if (action === "generate") setGeneration({ proofId: proof.id, phase: "render", completed: 0, total: 0 });
    try {
      const endpoint = action === "version" ? "/api/admin/proofs/version" : action === "generate" ? "/api/admin/production/generate" : "/api/admin/orders/complete";
      let snapshotJson: unknown;
      if (action === "version") {
        try { snapshotJson = JSON.parse(snapshots[proof.id] ?? proof.snapshotJson); }
        catch { throw new Error("Updated proof JSON is invalid. Fix the JSON before issuing the next version."); }
      }
      const body = action === "version" ? { orderItemId: proof.orderItemId, notes: notes[proof.id] ?? "", snapshotJson } : action === "generate" ? { proofId: proof.id } : { orderId: proof.orderId };
      if (action === "generate") {
        const data = await generateWithProgress(proof.id, (event) => {
          setGeneration({ proofId: proof.id, phase: event.phase, completed: event.completed, total: event.total });
        });
        if (!data.downloadUrl) throw new Error("The print files were generated, but a download link could not be created.");
        setGeneratedProofs((current) => new Set(current).add(proof.id));
        setGeneration({ proofId: proof.id, phase: "ready", downloadUrl: data.downloadUrl, downloadFileName: data.downloadFileName });
        window.location.assign(data.downloadUrl);
        setMessages((current) => ({ ...current, [proof.id]: `Print files ready: ${data.downloadFileName ?? "bundle.zip"}.` }));
        return;
      }
      const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "The action could not be completed.");
      setMessages((current) => ({ ...current, [proof.id]: action === "version" ? "A new proof version was issued." : "Order marked complete and customer notified." }));
      if (action === "complete") setCompletedOrders((current) => new Set(current).add(proof.orderId));
      if (action === "version") setEditingId(null);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Action failed.";
      setMessages((current) => ({ ...current, [proof.id]: message }));
      if (action === "generate") setGeneration({ proofId: proof.id, phase: "error", error: message });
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
                  {completedOrders.has(proof.orderId) ? <span className="inline-flex items-center gap-1.5 text-sm font-medium text-workshop"><CheckCircle2 className="size-4" />Completed</span> : proof.status === "approved" ? <div className="flex flex-wrap justify-end gap-2">
                    {proof.productionFilesUnlocked || generatedProofs.has(proof.id)
                      ? <span className="self-center text-sm text-workshop">Files ready</span>
                      : <Button type="button" size="sm" disabled={busyId === proof.id} onClick={() => void call(proof, "generate")}><WandSparkles className="mr-2 size-4" />Generate files</Button>}
                    {proof.orderStage === "PRODUCTION" && (proof.productionFilesUnlocked || generatedProofs.has(proof.id)) && <Button type="button" size="sm" variant="outline" disabled={busyId === proof.id} onClick={() => void call(proof, "complete")}><Check className="mr-2 size-4" />Complete order</Button>}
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
      <Dialog open={Boolean(generation)} onOpenChange={(open) => {
        if (open) return;
        if (generation?.phase === "error" || generation?.phase === "ready") setGeneration(null);
      }}>
        <DialogContent showCloseButton={generation?.phase === "error" || generation?.phase === "ready"}>
          <DialogHeader>
            <DialogTitle>{generation?.phase === "error" ? "Print files need attention" : generation?.phase === "ready" ? "Print files are ready" : "Preparing print files"}</DialogTitle>
            <DialogDescription>
              {generation?.phase === "error" ? generation.error : generation?.phase === "ready" ? `${generation.downloadFileName ?? "Your print bundle"} is ready to download.` : "This order stays on this page while the artwork is rendered and saved."}
            </DialogDescription>
          </DialogHeader>
          {generation?.phase !== "error" && <ol className="space-y-4 py-1" aria-live="polite">
            <ProgressStep active={generation?.phase === "render"} complete={Boolean(generation && phaseRank(generation.phase) > 0)} title="Render artwork" detail={generation?.phase === "render" && generation.total ? `Design ${generation.completed ?? 0} of ${generation.total}` : undefined} />
            <ProgressStep active={generation?.phase === "package"} complete={Boolean(generation && phaseRank(generation.phase) > 1)} title="Package the files" />
            <ProgressStep active={generation?.phase === "upload"} complete={Boolean(generation && phaseRank(generation.phase) > 2)} title="Save production files" detail={generation?.phase === "upload" ? `File ${generation.completed ?? 0} of ${generation.total ?? 0}` : undefined} />
            <ProgressStep active={generation?.phase === "unlock" || generation?.phase === "ready"} complete={generation?.phase === "ready"} title="Make files available" />
          </ol>}
          {generation?.phase === "ready" && generation.downloadUrl && <Button asChild><a href={generation.downloadUrl}>Download {generation.downloadFileName ?? "print bundle"}</a></Button>}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ProgressStep({ active, complete, title, detail }: { active: boolean; complete: boolean; title: string; detail?: string }) {
  return <li className="flex items-start gap-3">
    <span className="mt-0.5 grid size-5 shrink-0 place-items-center">
      {complete ? <CheckCircle2 className="size-4 text-workshop" /> : active ? <LoaderCircle className="size-4 animate-spin text-primary" /> : <Circle className="size-3.5 text-muted-foreground/50" />}
    </span>
    <span className="min-w-0">
      <span className={`block text-sm ${active || complete ? "font-medium text-foreground" : "text-muted-foreground"}`}>{title}</span>
      {detail && <span className="mt-0.5 block text-xs text-muted-foreground">{detail}</span>}
    </span>
  </li>;
}

function phaseRank(phase: GenerationState["phase"]) {
  return phase === "render" ? 0 : phase === "package" ? 1 : phase === "upload" ? 2 : phase === "unlock" ? 3 : phase === "ready" ? 4 : -1;
}

async function generateWithProgress(proofId: string, onProgress: (event: Extract<GenerationEvent, { type: "progress" }>) => void) {
  const response = await fetch("/api/admin/production/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ proofId }),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({})) as { error?: string };
    throw new Error(data.error ?? "Could not start print file generation.");
  }
  if (!response.body) throw new Error("The progress connection closed before the files were ready. Please try again.");

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let result: { downloadUrl?: string; downloadFileName?: string } = {};
  let receivedResult = false;
  const processLines = (lines: string[]) => {
    for (const line of lines) {
      if (!line.trim()) continue;
      const event = JSON.parse(line) as GenerationEvent;
      if (event.type === "progress") onProgress(event);
      if (event.type === "error") throw new Error(event.error);
      if (event.type === "done") {
        result = event.data;
        receivedResult = true;
      }
    }
  };
  while (true) {
    const { value, done } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    processLines(lines);
    if (done) break;
  }
  if (buffer.trim()) processLines([buffer]);
  if (!receivedResult) throw new Error("The progress connection ended before the files were ready. Please try again.");
  return result;
}

function proofStatusOrder(status: string) {
  if (status === "approved") return 0;
  if (status === "pending_review") return 1;
  if (status === "changes_requested") return 2;
  return 3;
}
