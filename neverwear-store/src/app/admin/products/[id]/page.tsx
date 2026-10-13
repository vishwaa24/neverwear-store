import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { SIZES, VIBES } from "@/lib/shop";
import { addImage, addVariants, deleteImage, updateProduct, updateVariant } from "../../actions";

const BADGES = ["", "NEW DROP", "NEW", "BESTSELLER", "LIMITED", "RESTOCKED", "SALE", "ESSENTIAL"];
const toLocal = (d: Date | null) => (d ? new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "");

export default async function EditProduct({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ e?: string; ok?: string }> }) {
  await requireAdmin("products");
  const { id } = await params; const { e, ok } = await searchParams;
  const [p, collections] = await Promise.all([
    db.product.findUnique({ where: { id }, include: { images: { orderBy: { position: "asc" } }, variants: { orderBy: [{ colorPos: "asc" }, { id: "asc" }] }, collection: true } }),
    db.collection.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);
  if (!p) return notFound();
  const chart = (Array.isArray(p.sizeChart) ? p.sizeChart : []) as { size: string; chest: number; length: number; sleeve: number }[];
  return (
    <>
      <h1>{p.name}</h1>
      {e && <p className="err" role="alert">{e}</p>}{ok && <p className="good">Saved.</p>}

      <form action={updateProduct} className="card"><input type="hidden" name="id" value={p.id} />
        <div className="row2">
          <label>Name<input name="name" defaultValue={p.name} required /></label>
          <label>URL slug<input name="slug" defaultValue={p.slug} required /></label>
          <label>Type<select name="type" defaultValue={p.type}><option>tee</option><option>hoodie</option><option>tote</option></select></label>
          <label>Collection<select name="collection" defaultValue={p.collection?.slug ?? ""}><option value="">None</option>{collections.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}</select></label>
          <label>Badge (SALE shows the real % off)<select name="badge" defaultValue={p.badge ?? ""}>{BADGES.map((b) => <option key={b} value={b}>{b || "None"}</option>)}</select></label>
          <label>Vibe<select name="vibe" defaultValue={p.vibe ?? ""}><option value="">None</option>{VIBES.map((v) => <option key={v.k} value={v.k}>{v.t}</option>)}</select></label>
          <label>Placeholder art style (when no photo)<input name="artKey" defaultValue={p.artKey} /></label>
          <label>HSN code (confirm with your CA)<input name="hsnCode" defaultValue={p.hsnCode} /></label>
        </div>
        <label>Description<textarea name="description" defaultValue={p.description ?? ""} /></label>
        <div className="row2">
          <label>Fit<input name="fit" defaultValue={p.fit ?? ""} placeholder="Drop-shoulder oversized fit. Size down for regular." /></label>
          <label>Fabric<input name="fabric" defaultValue={p.fabric ?? ""} placeholder="260 GSM, 100% combed cotton." /></label>
          <label>Care<input name="careNotes" defaultValue={p.careNotes ?? ""} /></label>
          <label>Launch date/time (future = &ldquo;Notify me&rdquo;, can&apos;t be bought)<input name="launchAt" type="datetime-local" defaultValue={toLocal(p.launchAt)} /></label>
        </div>
        <div className="row2">
          <label>Back-print lines (one per line, max 4)<textarea name="backLines" defaultValue={p.backLines.join("\n")} /></label>
          <label>Size chart in inches, one row per line: size,chest,length,sleeve<textarea name="sizeChart" defaultValue={chart.map((r) => `${r.size},${r.chest},${r.length},${r.sleeve}`).join("\n")} placeholder={"M,40,27,19\nL,42,28,20"} /></label>
        </div>
        <p><label style={{ display: "inline", marginRight: 18 }}><input type="checkbox" name="active" defaultChecked={p.active} />Live on store</label>
          <label style={{ display: "inline", marginRight: 18 }}><input type="checkbox" name="featured" defaultChecked={p.featured} />Featured on homepage</label>
          <label style={{ display: "inline" }}><input type="checkbox" name="limited" defaultChecked={p.limited} />Limited drop</label></p>
        <button type="submit">Save product</button>
      </form>

      <h2>Variants &amp; stock</h2>
      <div className="scroll"><table>
        <thead><tr><th>Colour / size</th><th>SKU</th><th>Price ₹</th><th>Original ₹</th><th>Stock</th><th>Active</th><th /></tr></thead>
        <tbody>{p.variants.map((v) => (
          <tr key={v.id}>
            <td><span style={{ display: "inline-block", width: 12, height: 12, borderRadius: 99, background: v.colorHex, border: "1px solid #ccc", marginRight: 6 }} />{v.color} / {v.size}</td>
            <td className="muted">{v.sku}</td>
            <td><input form={`vf-${v.id}`} name="price" defaultValue={v.pricePaise / 100} style={{ width: 90 }} /></td>
            <td><input form={`vf-${v.id}`} name="compare" defaultValue={v.comparePaise ? v.comparePaise / 100 : ""} style={{ width: 90 }} /></td>
            <td><input form={`vf-${v.id}`} name="stock" type="number" min={0} defaultValue={v.stock} style={{ width: 80 }} /></td>
            <td><input form={`vf-${v.id}`} type="checkbox" name="active" defaultChecked={v.active} /></td>
            <td><form id={`vf-${v.id}`} action={updateVariant}><input type="hidden" name="id" value={v.id} /><input type="hidden" name="productId" value={p.id} /><button type="submit">Save</button></form></td>
          </tr>))}
        </tbody></table></div>
      <form action={addVariants} className="card" style={{ marginTop: 16 }}><input type="hidden" name="productId" value={p.id} />
        <b>Add a colour (creates one variant per size ticked)</b>
        <div className="row2" style={{ marginTop: 10 }}>
          <label>Colour name<input name="color" required placeholder="Black" /></label>
          <label>Swatch colour<input name="colorHex" required defaultValue="#161616" /></label>
          <label>Print colour (placeholder art)<input name="inkHex" required defaultValue="#c8ff2e" /></label>
          <label>Price ₹<input name="price" required placeholder="1499" /></label>
          <label>Original price ₹ (optional)<input name="compare" placeholder="1899" /></label>
          <label>Stock per size<input name="stock" type="number" min={0} defaultValue={10} /></label>
        </div>
        <p>{[...SIZES, "One size"].map((s) => <label key={s} style={{ display: "inline", marginRight: 14 }}><input type="checkbox" name="sizes" value={s} defaultChecked={s !== "One size" && s !== "XS" && s !== "XXL"} />{s}</label>)}</p>
        <button type="submit">Add variants</button>
      </form>

      <h2>Photos</h2>
      <div className="card">
        <div className="actions" style={{ marginBottom: 14 }}>{p.images.map((im) => (
          <form action={deleteImage} key={im.id} style={{ width: 130 }}><input type="hidden" name="id" value={im.id} /><input type="hidden" name="productId" value={p.id} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={im.url} alt={im.alt} style={{ width: 130, height: 160, objectFit: "cover", borderRadius: 8 }} /><small className="muted">{im.color ?? "all colours"}</small><br /><button type="submit" className="danger">Remove</button></form>))}
          {!p.images.length && <p className="muted">No photos yet. The illustrated placeholder is shown.</p>}
        </div>
        <form action={addImage}><input type="hidden" name="productId" value={p.id} />
          <div className="row2">
            <label>Image URL (Cloudinary or Unsplash, https)<input name="url" required placeholder="https://res.cloudinary.com/your-cloud/image/upload/..." /></label>
            <label>Alt text (describe the photo)<input name="alt" required /></label>
            <label>Only for colour (optional, exact name)<input name="color" /></label>
          </div>
          <button type="submit">Add photo</button>
        </form>
      </div>
    </>
  );
}
