import Link from "next/link";
export default function NotFound() {
  return (
    <div className="upage paper"><div className="empty2"><h2>404 / Nothing here</h2><p>That page doesn&apos;t exist. Maybe it never wore.</p><Link className="btn btn-main" href="/collections/collections">Explore collection</Link></div></div>
  );
}
