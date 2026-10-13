import { requireAdmin } from "@/lib/admin-auth";
import { getHome } from "@/lib/settings";
import { saveHomepage } from "../actions";

const local = (iso: string) => { if (!iso) return ""; const d = new Date(iso); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };

export default async function Homepage({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string }> }) {
  await requireAdmin("homepage");
  const { e, ok } = await searchParams; const h = await getHome();
  return (
    <>
      <h1>Homepage &amp; site content</h1>
      <p className="muted">Which products appear in &ldquo;Top collection&rdquo; is controlled by the <b>Featured</b> tick on each product.</p>
      {e && <p className="err" role="alert">{e}</p>}{ok && <p className="good">Saved. The storefront is updated.</p>}
      <form action={saveHomepage}>
        <div className="card"><b>Announcement bar</b>
          <label>Up to 4 lines, one per line (leave a line empty to skip)<textarea name="announcement" defaultValue={h.announcement.join("\n")} /></label></div>
        <div className="card"><b>Hero</b>
          <div className="row2"><label>Line 1<input name="heroLine1" defaultValue={h.heroLine1} /></label><label>Highlighted word<input name="heroAccent" defaultValue={h.heroAccent} /></label><label>Line 2<input name="heroLine2" defaultValue={h.heroLine2} /></label>
            <label>Pill text<input name="heroPill" defaultValue={h.heroPill} /></label></div>
          <label>Subtitle<input name="heroSub" defaultValue={h.heroSub} /></label>
          <div className="row2"><label>Hero background photo URL (optional)<input name="heroImage" defaultValue={h.heroImage} /></label><label>Campaign banner photo URL (optional)<input name="campaignImage" defaultValue={h.campaignImage} /></label></div></div>
        <div className="card"><b>Ticker</b><label>Phrases, one per line<textarea name="ticker" defaultValue={h.ticker.join("\n")} /></label></div>
        <div className="card"><b>Limited drop countdown</b>
          <div className="row2"><label>Label shown above the clock<input name="limitedDropLabel" defaultValue={h.limitedDropLabel} placeholder="Drop 08 opens 31 Oct, 6 PM IST" /></label><label>Opens at (empty = hide the clock)<input name="limitedDropAt" type="datetime-local" defaultValue={local(h.limitedDropAt)} /></label></div></div>
        <div className="card"><b>Brand story &amp; footer</b>
          <label>Heading<input name="storyHeading" defaultValue={h.storyHeading} /></label><label>Paragraph<textarea name="storyBody" defaultValue={h.storyBody} /></label>
          <label>Location line (hero, footer)<input name="estLine" defaultValue={h.estLine} /></label></div>
        <div className="card"><b>Support contact (used on policy pages)</b>
          <div className="row2"><label>Email<input name="supportEmail" type="email" defaultValue={h.supportEmail} /></label><label>Phone / WhatsApp<input name="supportPhone" defaultValue={h.supportPhone} /></label></div></div>
        <div className="card"><b>Community photos (real customer photos only; shown when 3 or more)</b>
          <label>One per line: imageUrl | link<textarea name="community" defaultValue={h.community.map((c) => `${c.image} | ${c.href}`).join("\n")} /></label></div>
        <button type="submit">Save homepage</button>
      </form>
    </>
  );
}
