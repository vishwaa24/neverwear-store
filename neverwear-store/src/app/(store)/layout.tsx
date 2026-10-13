import { Providers } from "@/components/Providers";
import { Shell } from "@/components/Shell";
import { getHome } from "@/lib/settings";

export const dynamic = "force-dynamic"; // CSP nonce is per-request, so pages render per request

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const home = await getHome();
  return <Providers><Shell announcement={home.announcement} estLine={home.estLine}>{children}</Shell></Providers>;
}
