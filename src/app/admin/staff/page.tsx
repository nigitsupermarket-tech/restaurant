"use client";
import { useState } from "react";
import { Plus, Pencil, UserMinus } from "lucide-react";
import { get, post, put, del, rs, MASTER_TTL } from "@/lib/api";
import { friendlyError } from "@/lib/errors";
import { useLoad } from "@/lib/useLoad";
import { ROLE_LABEL } from "@/lib/menu";
import { STATION_LABEL } from "@/lib/stations";
import { fmtDateTime } from "@/lib/time";
import { toast } from "@/store/toast";
import { Badge, Button, Card, ErrorBox, Field, Input, Modal, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";

interface U { id: string; name: string; email: string; phone: string | null; role: string; lastLogin: string | null; restaurantStation?: "KITCHEN" | "BAR" | null }
const ROLES = ["WAITER", "KITCHEN", "MANAGER", "ACCOUNTANT"];
export default function Staff() {
  const { data, loading, error, reload } = useLoad(() => get<U[]>(rs("/staff"), undefined, { ttl: MASTER_TTL }), [], "staff");
  const [edit, setEdit] = useState<(Partial<U> & { password?: string }) | null>(null); const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!edit) return; setBusy(true);
    try {
      if (edit.id) await put(rs(`/staff/${edit.id}`), { name: edit.name, phone: edit.phone ?? "", role: edit.role, station: edit.role === "KITCHEN" ? edit.restaurantStation ?? "" : "", ...(edit.password ? { password: edit.password } : {}) });
      else await post(rs("/staff"), { name: edit.name, email: edit.email, phone: edit.phone, role: edit.role ?? "WAITER", station: edit.role === "KITCHEN" ? edit.restaurantStation ?? "" : "", password: edit.password });
      setEdit(null); toast.ok("Saved"); reload();
    } catch (e) { toast.err(friendlyError(e)); } finally { setBusy(false); }
  };
  const remove = async (u: U) => { if (!confirm(`Remove ${u.name}'s access to the restaurant? Their account and history are kept.`)) return; try { await del(rs(`/staff/${u.id}`)); reload(); } catch (e) { toast.err(friendlyError(e)); } };
  return (
    <>
      <PageHeader title="Staff" sub="Only an admin can add people. Each person signs in at the staff login with their own email." actions={<Button onClick={() => setEdit({ role: "WAITER" })}><Plus className="h-4 w-4" />Add staff</Button>} />
      {error && <ErrorBox text={error} retry={reload} />}
      <Card>{loading && !data ? <Spinner /> : (
        <Table head={["Name", "Email", "Role", "Last sign-in", ""]} empty={!data?.length}>
          {data?.map((u) => <tr key={u.id}><Td className="font-semibold">{u.name}</Td><Td>{u.email}</Td><Td><Badge tone={u.role === "ADMIN" ? "blue" : "green"}>{ROLE_LABEL[u.role] ?? u.role}</Badge>{u.role === "KITCHEN" && <span className="ml-2 text-xs text-ink-variant">{u.restaurantStation ? `${STATION_LABEL[u.restaurantStation]} only` : "Kitchen and bar"}</span>}</Td><Td>{fmtDateTime(u.lastLogin)}</Td>
            <Td className="text-right">{u.role !== "ADMIN" && <><button aria-label="Edit" onClick={() => setEdit({ ...u })} className="rounded p-1.5 hover:bg-gray-100"><Pencil className="h-4 w-4" /></button><button aria-label="Remove access" onClick={() => remove(u)} className="rounded p-1.5 text-error hover:bg-error-soft"><UserMinus className="h-4 w-4" /></button></>}</Td></tr>)}
        </Table>)}</Card>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? "Edit staff member" : "Add staff member"} footer={<><Button variant="ghost" onClick={() => setEdit(null)}>Cancel</Button><Button loading={busy} onClick={save}>Save</Button></>}>
        {edit && <div className="space-y-3">
          <Field label="Full name"><Input value={edit.name ?? ""} onChange={(e) => setEdit({ ...edit, name: e.target.value })} autoFocus /></Field>
          <Field label="Email"><Input type="email" disabled={!!edit.id} value={edit.email ?? ""} onChange={(e) => setEdit({ ...edit, email: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3"><Field label="Phone"><Input value={edit.phone ?? ""} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} /></Field>
            <Field label="Role"><Select value={edit.role ?? "WAITER"} onChange={(e) => setEdit({ ...edit, role: e.target.value })}>{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</Select></Field></div>
          {edit.role === "KITCHEN" && <Field label="Works at" hint="A bar person sees and updates only the bar's tickets. Leave on both for someone who covers the kitchen and the bar."><Select value={edit.restaurantStation ?? ""} onChange={(e) => setEdit({ ...edit, restaurantStation: (e.target.value || null) as U["restaurantStation"] })}><option value="">Kitchen and bar</option><option value="KITCHEN">Kitchen only</option><option value="BAR">Bar only</option></Select></Field>}
          <Field label={edit.id ? "New password (leave empty to keep)" : "Password"} hint="At least 8 characters with upper and lower case, a number and a symbol"><Input type="password" autoComplete="new-password" value={edit.password ?? ""} onChange={(e) => setEdit({ ...edit, password: e.target.value })} /></Field>
        </div>}
      </Modal>
    </>
  );
}
