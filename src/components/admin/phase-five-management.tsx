"use client";

import { useState } from "react";
import { Check, Pencil, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Switch } from "@/components/ui/switch";

type AccountRow = { id: string; name: string; email: string; role: string };
type CatalogueRow = { id: string; name: string; active: boolean };
type View = "people" | "products" | "templates";

async function saveRecord(type: string, id: string, values: Record<string, unknown>) {
  const response = await fetch("/api/admin/manage", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type, id, values }) });
  const data = await response.json() as { error?: string };
  if (!response.ok) throw new Error(data.error ?? "Could not save this record.");
}

const viewCopy: Record<View, { title: string; description: string }> = {
  people: { title: "Customer accounts", description: "Manage access for the people who use your store." },
  products: { title: "Products", description: "Manage the products customers can order." },
  templates: { title: "Design templates", description: "Manage the artwork starting points available to customers." },
};

export function PhaseFiveManagement({ accounts, products, templates }: { accounts: AccountRow[]; products: CatalogueRow[]; templates: CatalogueRow[] }) {
  const [view, setView] = useState<View>("people");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const save = async (type: string, id: string, values: Record<string, unknown>): Promise<boolean> => {
    setBusyId(id); setMessage(null);
    try { await saveRecord(type, id, values); setMessage("Saved. Refreshing the list…"); window.location.reload(); return true; }
    catch (error) { setMessage(error instanceof Error ? error.message : "Could not save this change."); return false; }
    finally { setBusyId(null); }
  };
  const catalogue = view === "products" ? products : templates;
  const activeView = viewCopy[view];

  return <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
    <nav aria-label="People and catalogue sections" className="flex gap-1 overflow-x-auto border-b pb-3 lg:flex-col lg:gap-1 lg:overflow-visible lg:border-b-0 lg:border-r lg:pb-0 lg:pr-4">
      <NavButton active={view === "people"} count={accounts.length} onClick={() => setView("people")}>People</NavButton>
      <NavButton active={view === "products"} count={products.length} onClick={() => setView("products")}>Products</NavButton>
      <NavButton active={view === "templates"} count={templates.length} onClick={() => setView("templates")}>Templates</NavButton>
    </nav>

    <section className="min-w-0" aria-live="polite">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3 border-b pb-4">
        <div><h3 className="text-xl font-semibold tracking-tight">{activeView.title}</h3><p className="mt-1 text-sm text-muted-foreground">{activeView.description}</p></div>
        <p className="text-sm tabular-nums text-muted-foreground">{(view === "people" ? accounts.length : catalogue.length).toLocaleString("en-GB")} total</p>
      </header>

      {view === "people" ? <div className="rounded-md border">
        <Table>
          <TableHeader className="bg-muted/40"><TableRow><TableHead>Name</TableHead><TableHead>Email</TableHead><TableHead>Access</TableHead><TableHead><span className="sr-only">Save</span></TableHead></TableRow></TableHeader>
          <TableBody>{accounts.map((account) => <AccountEditor key={account.id} account={account} busy={busyId === account.id} save={(values) => void save("profile", account.id, values)} />)}</TableBody>
        </Table>
        {accounts.length === 0 && <p className="p-5 text-sm text-muted-foreground">No customer accounts found.</p>}
      </div> : <div className="rounded-md border">
        <Table>
          <TableHeader className="bg-muted/40"><TableRow><TableHead>{view === "products" ? "Product name" : "Template name"}</TableHead><TableHead>Storefront</TableHead><TableHead><span className="sr-only">Edit</span></TableHead></TableRow></TableHeader>
          <TableBody>{catalogue.map((record) => <CatalogueRecord key={record.id} record={record} type={view === "products" ? "product" : "template"} busy={busyId === record.id} save={(values) => save(view === "products" ? "product" : "template", record.id, values)} />)}</TableBody>
        </Table>
        {catalogue.length === 0 && <p className="p-5 text-sm text-muted-foreground">No {activeView.title.toLowerCase()} found.</p>}
      </div>}
      {message && <p role="status" className="mt-3 text-sm text-muted-foreground">{message}</p>}
    </section>
  </div>;
}

function NavButton({ children, active, count, onClick }: { children: string; active: boolean; count: number; onClick: () => void }) {
  return <Button type="button" variant={active ? "secondary" : "ghost"} aria-current={active ? "page" : undefined} onClick={onClick} className="h-10 shrink-0 justify-between px-3 lg:w-full">
    <span>{children}</span><span className="ml-5 font-mono text-xs tabular-nums text-muted-foreground">{count}</span>
  </Button>;
}

function AccountEditor({ account, busy, save }: { account: AccountRow; busy: boolean; save: (values: Record<string, unknown>) => void }) {
  const [role, setRole] = useState(account.role);
  return <TableRow>
    <TableCell className="font-medium">{account.name}</TableCell><TableCell className="text-muted-foreground">{account.email}</TableCell>
    <TableCell><Select value={role} onValueChange={setRole}><SelectTrigger size="sm" aria-label={`Role for ${account.email}`}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="customer">Customer</SelectItem><SelectItem value="admin">Admin</SelectItem></SelectContent></Select></TableCell>
    <TableCell className="text-right"><Button size="sm" variant="outline" disabled={busy || role === account.role} onClick={() => save({ role })}>{busy ? "Saving…" : "Save"}</Button></TableCell>
  </TableRow>;
}

function CatalogueRecord({ record, type, busy, save }: { record: CatalogueRow; type: string; busy: boolean; save: (values: Record<string, unknown>) => Promise<boolean> }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(record.name);
  const [active, setActive] = useState(record.active);
  const beginEdit = () => { setName(record.name); setActive(record.active); setEditing(true); };
  const cancelEdit = () => { setName(record.name); setActive(record.active); setEditing(false); };
  const saveEdit = async () => { if (await save({ name, is_active: active })) setEditing(false); };
  return <TableRow>
    <TableCell className="min-w-[280px] font-medium">
      {editing ? <Input autoFocus aria-label={`${type} name`} maxLength={120} value={name} onChange={(event) => setName(event.target.value)} /> : <span className="block truncate">{record.name}</span>}
    </TableCell>
    <TableCell className="w-44">
      {editing ? <label className="inline-flex items-center gap-2 whitespace-nowrap text-sm"><Switch checked={active} onCheckedChange={setActive} aria-label={`Availability for ${record.name}`} />{active ? "Available" : "Hidden"}</label> : <span className="inline-flex items-center gap-2 text-sm text-muted-foreground"><span aria-hidden="true" className={`size-2 rounded-full ${record.active ? "bg-primary" : "bg-muted-foreground/40"}`} />{record.active ? "Available" : "Hidden"}</span>}
    </TableCell>
    <TableCell className="w-36 text-right">
      {editing ? <div className="flex justify-end gap-1"><Button size="sm" variant="ghost" aria-label={`Cancel editing ${record.name}`} disabled={busy} onClick={cancelEdit}><X />Cancel</Button><Button size="sm" aria-label={`Save ${record.name}`} disabled={busy || !name.trim() || (name === record.name && active === record.active)} onClick={() => void saveEdit()}>{busy ? "Saving…" : <><Check />Save</>}</Button></div> : <Button size="sm" variant="ghost" onClick={beginEdit}><Pencil />Edit</Button>}
    </TableCell>
  </TableRow>;
}
