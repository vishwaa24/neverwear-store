import Link from "next/link";
import { Art } from "@/components/Art";
import { Photo } from "@/components/Photo";
import { Countdown } from "@/components/Countdown";
import { NewsletterForm } from "@/components/NewsletterForm";
import { ProductCard } from "@/components/ProductCard";
import { Arrow } from "@/components/icons";
import { listProducts, type ProductDTO } from "@/lib/catalog";
import { db } from "@/lib/db";
import { garmentArt } from "@/lib/garment-art";
import { formatINR } from "@/lib/money";
import { getHome } from "@/lib/settings";

const artOf = (p: ProductDTO) => ({ type: p.type, artKey: p.artKey, backLines: p.backLines, colors: p.colors });
const Svg = ({ p, ci = 0, cls }: { p: ProductDTO; ci?: number; cls: string }) => <div className={cls} aria-hidden="true" dangerouslySetInnerHTML={{ __html: garmentArt(artOf(p), ci) }} />;

function Shead({ eye, title, href, link }: { eye: string; title: string; href?: string; link?: string }) {
  return (
    <div className="shead"><div><span className="eyebrow">{eye}</span><h2 className="h2">{title}</h2></div>{href && <Link className="textlink" href={href}>{link} <Arrow /></Link>}</div>
  );
}

export default async function Home() {
  const [home, featured, limited, collections] = await Promise.all([
    getHome(), listProducts({ featured: true, limited: false }, 6), listProducts({ limited: true }, 1),
    db.collection.findMany({ orderBy: { sortOrder: "asc" }, take: 4, include: { products: { where: { active: true, variants: { some: { active: true } } }, select: { id: true } } } }),
  ]);
  const all = featured.length ? featured : await listProducts({}, 6);
  const [hero, left, right] = [all[0], all[1] ?? all[0], all[2] ?? all[0]];
  const lim = limited[0];
  const campaignArt = all[2] ?? all[0];
  const tick = home.ticker.length ? home.ticker : ["NEVER WEAR"];
  const catProducts = await Promise.all(collections.map((c) => listProducts({ collectionId: c.id }, 1)));

  return (
    <>
      <section className="hero grain" id="top" aria-labelledby="h1">
        <div className="scene" /><div className="cone" />
        {home.heroImage && <Photo src={home.heroImage} w={2200} eager />}
        <div className="shade" />
        {hero && <div className="stage"><Svg p={left} ci={0} cls="t t-l" /><Svg p={hero} ci={0} cls="t t-c" /><Svg p={right} ci={1} cls="t t-r" /></div>}
        <div className="hindex">DROP / 001</div>
        <div className="hcontent">
          <span className="pill glass"><i />{home.heroPill}</span>
          <h1 id="h1">{home.heroLine1}<br /><em>{home.heroAccent}</em> {home.heroLine2}</h1>
          <p className="hsub">{home.heroSub}</p>
          <div className="hcta"><a className="btn btn-main" href="#cats">Explore the drop <Arrow /></a><a className="btn btn-ghost" href="#best">Shop top collection</a></div>
        </div>
        {hero && <div className="hcard glass"><div><small>{hero.badge ?? "NEW"}</small><b>{hero.name}</b><small>{formatINR(hero.pricePaise)}</small></div><Link className="btn btn-lime btn-sm" href={`/products/${hero.slug}`}>View</Link></div>}
        <div className="hmeta"><span>{home.estLine}</span></div>
        <a className="cue" href="#cats"><i /> SCROLL TO DISCOVER</a>
      </section>

      <section className="ticker" aria-label="Brand values"><div>{[0, 1, 2, 3].map((n) => <span key={n}>{tick.map((t) => <span key={t}>{t} <b>✦</b> </span>)}</span>)}</div></section>

      {collections.length > 0 && (
        <section className="sec" id="cats" aria-labelledby="cats-h">
          <Shead eye="01 / Find your fit" title="Shop by category" href="/collections/collections" link="View all" />
          <div className="cats">
            {collections.map((c, i) => {
              const rep = catProducts[i][0]; const n = c.products.length; const img = c.image ?? rep?.images[0]?.url;
              return (
                <Link key={c.id} className="cat" href={`/collections/${c.slug}`}>
                  {rep && <Art p={artOf(rep)} />}{img && <Photo src={img} w={700} />}
                  <span className="ov" /><span className="num">0{i + 1}</span>
                  <span className="cp"><small>{n} {n === 1 ? "style" : "styles"}</small><h3>{c.name}</h3><span className="go">Shop now <Arrow /></span></span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <section className="campaign grain" aria-label="Campaign">
        {home.campaignImage && <Photo src={home.campaignImage} w={2200} />}
        {campaignArt && <Svg p={campaignArt} cls="cart-art" />}
        <div className="ov" />
        <div className="ccopy"><span>NEVER WEAR / MANIFESTO 001</span><h2>YOUR STYLE.<br /><em>YOUR RULES.</em></h2><p>Clothes that speak before you do.</p><Link className="btn btn-main" href="/collections/oversized">Shop the edit <Arrow /></Link></div>
        <div className="ccorner">UNAPOLOGETICALLY<br />YOURSELF</div>
      </section>

      <section className="sec paper" id="best" aria-labelledby="best-h">
        <Shead eye="03 / Community favourites" title="Top collection" href="/collections/collections" link="View all" />
        <div className="grid">{all.map((p) => <ProductCard key={p.id} p={p} />)}</div>
      </section>

      {lim && (
        <section className="limited" id="limited">
          <div className="lvis grain">{lim.images[0] && <Photo src={lim.images[0].url} w={1200} />}<Svg p={lim} cls="lart" /><span className="vlabel">ONLY 150 PIECES / NEVER RESTOCKED</span></div>
          <div className="lcopy">
            <span className="eyebrow">05 / Never again series</span><div className="lbl">LIMITED TO 150</div>
            <h2 className="h2" style={{ fontSize: "clamp(46px,5.2vw,80px)" }}>ONCE IT&apos;S GONE,<br /><em>IT&apos;S NEVER BACK.</em></h2>
            <p className="lead">Built for the ones who don&apos;t wait for permission. Cut in heavyweight cotton. Made once, worn forever.</p>
            {home.limitedDropAt && <div className="clockwrap"><small>{home.limitedDropLabel}</small><Countdown target={home.limitedDropAt} label="Time until the next drop" /></div>}
            <Link className="btn btn-main" style={{ alignSelf: "flex-start" }} href="/collections/limited">Discover limited drops <Arrow /></Link>
          </div>
        </section>
      )}

      {home.community.length >= 3 && (
        <section className="sec" id="community" aria-labelledby="com-h">
          <div className="shead"><div><span className="eyebrow">06 / Seen in the wild</span><h2 className="h2" id="com-h">#NeverBlendIn</h2></div></div>
          <div className="social">{home.community.map((c, i) => <a key={i} className="tile" href={c.href} rel="noopener noreferrer" target="_blank"><Photo src={c.image} w={600} /><span className="h glass">@neverwear.in</span></a>)}</div>
        </section>
      )}

      <section className="story grain" id="story">
        <span className="mark" aria-hidden="true">NW™</span>
        <div className="scopy"><span className="eyebrow">Born in India / built for everywhere</span><h2 className="h2">{home.storyHeading}</h2><p className="lead">{home.storyBody}</p></div>
        <div className="snote">{home.estLine}</div>
      </section>

      <section className="news" id="newsletter" aria-labelledby="news-h">
        <span className="idx">NW / ACCESS</span>
        <div><span className="eyebrow">No spam. Just drops.</span><h2 className="h2" id="news-h">GET FIRST ACCESS<br />TO THE <em>NEXT DROP.</em></h2></div>
        <NewsletterForm />
      </section>
    </>
  );
}
