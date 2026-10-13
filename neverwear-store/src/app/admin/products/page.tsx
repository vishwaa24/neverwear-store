import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { formatINR } from "@/lib/money";
import { createProduct } from "../actions";

export default async function Products({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  await requireAdmin("products");
  const { e } = await searchParams;
  const [products, collections] = await Promise.all([
    db.product.findMany({ orderBy: { createdAt: "desc" }, include: { variants: true, collection: true } }),
    db.collection.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);
  return (
    <>
      <h1>Products</h1>
      {e && <p className="err" role="alert">{e}</p>}
      <div className="scroll"><table>
        <thead><tr><th>Name</th><th>Collection</th><th>Price</th><th>Stock</th><th>Status</th></tr></thead>
        <tbody>{products.map((p) => { const stock = p.variants.reduce((s, v) => s + v.stock, 0); const min = Math.min(...p.variants.map((v) => v.pricePaise), Infinity);
          return <tr key={p.id}><td><Link href={`/admin/products/${p.id}`}><b>{p.name}</b></Link></td><td>{p.collection?.name ?? "—"}</td><td>{Number.isFinite(min) ? formatINR(min) : "—"}</td><td>{stock} ({p.variants.length} variants)</td><td>{p.active ? "Live" : <span className="muted">Hidden</span>}{p.featured && " · Featured"}</td></tr>; })}</tbody>
      </table></div>
      <h2>Add product</h2>
      <form action={createProduct} className="card">
        <div className="row2">
          <label>Name<input name="name" required maxLength={120} /></label>
          <label>URL slug (optional, auto from name)<input name="slug" placeholder="no-signal-oversized-tee" /></label>
          <label>Type<select name="type"><option>tee</option><option>hoodie</option><option>tote</option></select></label>
          <label>Collection<select name="collection"><option value="">None</option>{collections.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}</select></label>
        </div>
        <p className="muted">New products start hidden. Add variants (sizes/colours/stock) and photos, then tick &ldquo;Live&rdquo; on the next screen.</p>
        <button type="submit">Create and continue</button>
      </form>
    </>
  );
}
