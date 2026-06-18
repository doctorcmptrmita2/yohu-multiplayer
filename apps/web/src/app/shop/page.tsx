import type { Metadata } from "next";
import { ShopView } from "@/components/ShopView";

export const metadata: Metadata = {
  title: "Dükkân",
  description: "Coin'lerinle avatar al ve kuşan. Maç oyna, coin kazan.",
  robots: { index: false, follow: true },
};

export default function ShopPage() {
  return (
    <div className="mx-auto max-w-lg">
      <h1 className="mb-1 text-2xl font-bold">Dükkân</h1>
      <p className="mb-6 text-[var(--color-muted)]">Avatarını seç, oyunda ve profilinde görün.</p>
      <ShopView />
    </div>
  );
}
