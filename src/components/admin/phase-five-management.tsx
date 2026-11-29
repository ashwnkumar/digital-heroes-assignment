"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

type AccountRow = { id: string; name: string; email: string; role: string };
type CatalogueRow = { id: string; name: string; active: boolean };

async function saveRecord(type: string, id: string, values: Record<string, unknown>) {
  const response = await fetch("/api/admin/manage", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type, id, values }) });
  const data = await response.json() as { error?: string };
  if (!response.ok) throw new Error(data.error ?? "Could not save this record.");
}

export function PhaseFiveManagement({ accounts, products, templates }: { accounts: AccountRow[]; products: CatalogueRow[]; templates: CatalogueRow[] }) {
  const [busyId, setBusyId] = useState<string | null>(null); const [message, setMessage] = useState<string | null>(null);
  const save = async (type: string, id: string, values: Record<string, unknown>) => {
    setBusyId(id); setMessage(null);
    try { await saveRecord(type, id, values); setMessage("Saved. Refreshing the management list…"); window.location.reload(); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Could not save this change."); }
    finally { setBusyId(null); }
  };
  return <div className="space-y-8">
    <section className="space-y-3" aria-labelledby="account-management-heading"><div><h3 id="account-management-heading" className="font-heading text-lg font-semibold">Customer accounts</h3><p className="text-sm text-muted-foreground">Manage account roles. Avoid removing your own administrator access.</p></div><div className="overflow-x-auto rounded-lg border"><table className="w-full min-w-[620px] text-left text-sm"><thead className="bg-secondary/50 font-mono text-[10px] uppercase"><tr><th className="p-3">Name</th><th className="p-3">Email</th><th className="p-3">Role</th><th className="p-3">Action</th></tr></thead><tbody>{accounts.map((account) => <AccountEditor key={account.id} account={account} busy={busyId === account.id} save={(values) => void save("profile", account.id, values)} />)}</tbody></table></div></section>
    <div className="grid gap-8 xl:grid-cols-2"><CatalogueEditor title="Products" type="product" records={products} busyId={busyId} save={save} /><CatalogueEditor title="Templates" type="template" records={templates} busyId={busyId} save={save} /></div>
    {message && <p role="status" className="text-sm text-muted-foreground">{message}</p>}
  </div>;
}

function AccountEditor({ account, busy, save }: { account: AccountRow; busy: boolean; save: (values: Record<string, unknown>) => void }) {
  const [role, setRole] = useState(account.role);
  return <tr className="border-t"><td className="p-3">{account.name}</td><td className="p-3">{account.email}</td><td className="p-3"><select aria-label={`Role for ${account.email}`} className="h-8 rounded-md border bg-background px-2" value={role} onChange={(event) => setRole(event.target.value)}><option value="customer">Customer</option><option value="admin">Admin</option></select></td><td className="p-3"><Button size="sm" variant="outline" disabled={busy || role === account.role} onClick={() => save({ role })}>{busy ? "Saving…" : "Save"}</Button></td></tr>;
}

function CatalogueEditor({ title, type, records, busyId, save }: { title: string; type: string; records: CatalogueRow[]; busyId: string | null; save: (type: string, id: string, values: Record<string, unknown>) => Promise<void> }) {
  return <section className="space-y-3"><div><h3 className="font-heading text-lg font-semibold">{title}</h3><p className="text-sm text-muted-foreground">Edit display names and control storefront availability.</p></div><div className="space-y-2">{records.map((record) => <CatalogueRecord key={record.id} record={record} type={type} busy={busyId === record.id} save={(values) => void save(type, record.id, values)} />)}</div>{records.length === 0 && <p className="text-sm text-muted-foreground">No {title.toLowerCase()} found.</p>}</section>;
}

function CatalogueRecord({ record, type, busy, save }: { record: CatalogueRow; type: string; busy: boolean; save: (values: Record<string, unknown>) => void }) {
  const [name, setName] = useState(record.name); const [active, setActive] = useState(record.active);
  return <div className="flex flex-wrap items-center gap-2 rounded-md border p-3"><input aria-label={`${type} name`} maxLength={120} className="h-8 min-w-40 flex-1 rounded-md border bg-background px-2 text-sm" value={name} onChange={(event) => setName(event.target.value)} /><label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} />Active</label><Button size="sm" variant="outline" disabled={busy || !name.trim() || (name === record.name && active === record.active)} onClick={() => save({ name, is_active: active })}>{busy ? "Saving…" : "Save"}</Button></div>;
}
