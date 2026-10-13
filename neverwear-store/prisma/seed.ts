// Demo data taken from the v3 design. Photos are Unsplash PLACEHOLDERS: replace with your own in Admin > Products.
import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
const U = (id: string, w = 1200) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=85`;
const C = {
  black: ["Black", "#161616", "#c8ff2e"], blackW: ["Black", "#161616", "#f1f1ee"], ash: ["Ash", "#8d9096", "#101010"], bone: ["Bone", "#e6e3da", "#111111"],
  maroon: ["Maroon", "#5a1520", "#f2e6c9"], slate: ["Slate", "#2b3138", "#cfe9ff"], white: ["White", "#f1f1ee", "#111111"], olive: ["Olive", "#3b4230", "#e9efd8"],
  ice: ["Ice", "#bfe3f5", "#0b1a22"], forest: ["Forest", "#1f2e26", "#e8dfc8"], blue: ["Cobalt", "#315d87", "#f1f1ee"], stone: ["Stone", "#716b62", "#f1ede4"], moss: ["Moss", "#3d4437", "#e6ecd3"],
} as const;
type Col = readonly [string, string, string];
const FIT: Record<string, string> = { oversized: "Drop-shoulder oversized fit. Size down for a regular fit.", graphic: "Relaxed fit with a slightly boxy cut.", minimal: "Boxy, cropped-leaning cut. True to size.", hoodies: "Roomy fit with dropped shoulders. True to size for a relaxed look.", accessories: "One size. 38 cm wide and 42 cm tall." };
const FAB: Record<string, string> = { tee: "260 GSM, 100% combed cotton. Pre-shrunk and enzyme washed.", hoodie: "400 GSM brushed fleece, 80% cotton and 20% polyester. Double-lined hood.", tote: "12 oz natural canvas with a reinforced base and an inner pocket." };
const DESC: Record<string, string> = { tee: "An everyday essential with signature NEVER WEAR attitude. Designed for structure without sacrificing comfort.", hoodie: "A heavyweight layer built for late nights and colder streets.", tote: "A sturdy everyday carry with a reinforced base." };

// [slug, name, type, collection, vibe, priceRs, mrpRs, badge, artKey, backLines, colors, photoId|null, limited, featured]
type Row = [string, string, string, string, string, number, number, string | null, string, string[], Col[], string | null, boolean, boolean];
const rows: Row[] = [
  ["no-signal-oversized-tee", "No Signal Oversized Tee", "tee", "oversized", "minimal", 1499, 1899, "NEW DROP", "signal", ["NO", "SIGNAL"], [C.black, C.ash, C.bone], "photo-1661110546797-d86cc72a2765", false, true],
  ["afterdark-graphic-tee", "Afterdark Graphic Tee", "tee", "graphic", "dark", 1299, 0, "BESTSELLER", "eye", ["STAY", "AWAKE"], [C.bone, C.blackW, C.slate], "photo-1615903040611-e599dfaa6752", false, true],
  ["static-noise-heavy-tee", "Static Noise Heavy Tee", "tee", "oversized", "minimal", 1599, 0, "LIMITED", "noise", ["NO", "SIGNAL"], [C.blue, C.blackW, C.ash], "photo-1700585560126-beb156752da1", false, true],
  ["off-grid-oversized-tee", "Off Grid Oversized Tee", "tee", "oversized", "essentials", 1399, 1699, "SALE", "grid", ["OFF", "GRID"], [C.stone, C.blackW, C.bone], "photo-1654076698795-a9f6c4c691f2", false, true],
  ["void-culture-tee", "Void Culture Tee", "tee", "graphic", "dark", 1299, 0, "RESTOCKED", "void", ["VOID"], [C.white, C.blackW], "photo-1595188525947-4ba148279529", false, true],
  ["midnight-utility-hoodie", "Midnight Utility Hoodie", "hoodie", "hoodies", "minimal", 2799, 0, "NEW", "mini", [], [C.moss, C.blackW, C.ash], "photo-1564099982275-376c4057d42a", false, true],
  ["naan-graphic-tee", "Naan Graphic Tee", "tee", "graphic", "tamil", 999, 1299, "SALE", "tamil", ["NAAN"], [C.blackW, C.maroon, C.bone], "photo-1518590713842-629f89f09c9f", false, false],
  ["panel-burst-graphic-tee", "Panel Burst Graphic Tee", "tee", "graphic", "anime", 1099, 1499, "SALE", "burst", ["GO", "GO", "GO"], [C.blackW, C.ice, C.bone], "photo-1535487958887-032fb5767ade", false, false],
  ["core-boxy-tee", "Core Boxy Tee", "tee", "minimal", "essentials", 799, 999, "ESSENTIAL", "mini", [], [C.white, C.blackW, C.olive], null, false, false],
  ["after-hours-hoodie", "After Hours Hoodie", "hoodie", "hoodies", "dark", 2399, 3199, "SALE", "acad", ["LIBRARY", "CLUB"], [C.forest, C.blackW], null, false, false],
  ["everyday-canvas-tote", "Everyday Canvas Tote", "tote", "accessories", "essentials", 599, 0, "ESSENTIAL", "tote", [], [C.blackW, C.bone], null, false, false],
  ["glow-ink-static-tee", "Glow Ink Static Tee", "tee", "oversized", "minimal", 1799, 0, "LIMITED", "noise", ["NO", "SIGNAL"], [C.black], "photo-1759853900057-bd622dd45028", true, false],
  ["tamil-script-hoodie", "Tamil Script Hoodie", "hoodie", "hoodies", "tamil", 2899, 0, "LIMITED", "tamil", ["NAAN"], [C.maroon], null, true, false],
  ["collab-wave-tee", "Collab Wave Tee", "tee", "graphic", "anime", 1599, 0, "LIMITED", "wave", ["KEEP", "MOVING"], [C.ice], null, true, false],
];
const collections = [["oversized", "Oversized", 1], ["graphic", "Graphic Tees", 2], ["minimal", "Minimal", 3], ["hoodies", "Hoodies", 4], ["accessories", "Accessories", 5]] as const;

async function main() {
  const ids: Record<string, string> = {};
  for (const [slug, name, sortOrder] of collections) ids[slug] = (await db.collection.upsert({ where: { slug }, update: {}, create: { slug, name, sortOrder } })).id;
  for (const [slug, name, type, col, vibe, price, mrp, badge, artKey, back, colors, photo, limited, featured] of rows) {
    const launchAt = slug === "collab-wave-tee" ? new Date("2026-10-31T12:30:00Z") : null; // shows "Notify me" until then
    const p = await db.product.upsert({
      where: { slug }, update: {},
      create: { slug, name, type, vibe, badge, artKey, backLines: back, limited, featured, launchAt, collectionId: ids[col], description: DESC[type], fit: FIT[col], fabric: FAB[type], careNotes: "Machine wash cold, inside out.",
        images: photo ? { create: [{ url: U(photo), alt: name, position: 0 }] } : undefined },
    });
    const sizes = type === "tote" ? ["One size"] : ["XS", "S", "M", "L", "XL", "XXL"];
    let pos = 0;
    for (const [cn, hex, ink] of colors) {
      for (const size of sizes) {
        const sku = `${slug}-${cn}-${size}`.toUpperCase().replace(/[^A-Z0-9]+/g, "-");
        const stock = limited ? 12 : size === "XXL" ? 0 : 25;
        await db.variant.upsert({ where: { sku }, update: {}, create: { productId: p.id, sku, size, color: cn, colorHex: hex, inkHex: ink, colorPos: pos, pricePaise: price * 100, comparePaise: mrp ? mrp * 100 : null, stock } });
      }
      pos++;
    }
  }
  await db.coupon.upsert({ where: { code: "NW10" }, update: {}, create: { code: "NW10", percentOff: 10, firstOrderOnly: true } });
  await db.siteSetting.upsert({ where: { key: "home" }, update: {}, create: { key: "home", value: {
    announcement: ["Free shipping above ₹1,499", "New drop is live", "10% off your first order NW10"], limitedDropLabel: "Drop 08 opens 31 Oct, 6 PM IST", limitedDropAt: "2026-10-31T12:30:00.000Z",
    storyHeading: "WE DON'T MAKE CLOTHES FOR EVERYONE.", estLine: "CHENNAI, INDIA", supportEmail: "support@yourdomain.com" } } });
  console.log("Seeded 14 demo products, 5 collections, coupon NW10.");
}
main().finally(() => db.$disconnect());
