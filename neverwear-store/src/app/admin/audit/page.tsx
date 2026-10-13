import { requireAdmin } from "@/lib/admin-auth";
import { db } from "@/lib/db";

export default async function Audit() {
  await requireAdmin("audit");
  const rows = await db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 200, include: { admin: { select: { name: true } } } });
  return (
    <>
      <h1>Audit log</h1>
      <div className="scroll"><table><thead><tr><th>When</th><th>Who</th><th>Action</th><th>Entity</th><th>Details</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.id}><td>{r.createdAt.toLocaleString("en-IN")}</td><td>{r.admin.name}</td><td>{r.action}</td><td>{r.entity} <small className="muted">{r.entityId.slice(0, 8)}</small></td><td className="muted" style={{ maxWidth: 360, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.diff ? JSON.stringify(r.diff) : ""}</td></tr>)}</tbody></table></div>
    </>
  );
}
