"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SHOP_ITEMS } from "@yohu/protocol";
import { ensureIdentity } from "@/lib/identity";
import { fetchMe, type MeData } from "@/lib/profile";
import { buyItem, equipItem, SHOP_ERROR_TR } from "@/lib/shop";

export function ShopView() {
  const [me, setMe] = useState<MeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function refresh() {
    const id = await ensureIdentity();
    if (id) setMe(await fetchMe(id.token));
    setLoading(false);
  }
  useEffect(() => {
    refresh();
  }, []);

  async function onBuy(itemId: string) {
    setBusy(itemId);
    setMsg(null);
    const r = await buyItem(itemId);
    setBusy(null);
    if (r.ok) {
      setMsg({ ok: true, text: "Satın alındı!" });
      await refresh();
    } else setMsg({ ok: false, text: SHOP_ERROR_TR[r.error ?? ""] ?? "Hata" });
  }
  async function onEquip(itemId: string) {
    setBusy(itemId);
    setMsg(null);
    const r = await equipItem(itemId);
    setBusy(null);
    if (r.ok) {
      setMsg({ ok: true, text: "Kuşanıldı!" });
      await refresh();
    } else setMsg({ ok: false, text: SHOP_ERROR_TR[r.error ?? ""] ?? "Hata" });
  }

  if (loading) return <p className="text-[var(--color-muted)]">Yükleniyor…</p>;

  const owned = new Set(me?.inventory ?? []);
  const coins = me?.coins ?? 0;
  const equipped = me?.avatar ?? "av_smile";

  return (
    <div>
      <div className="mb-4 flex items-center justify-between rounded-xl border border-[var(--color-line)] bg-[var(--color-panel)] px-4 py-3">
        <span className="text-sm text-[var(--color-muted)]">Bakiyen</span>
        <span className="font-mono text-lg text-[var(--color-accent)]">🪙 {coins}</span>
      </div>

      {msg && (
        <p className={`mb-3 text-sm ${msg.ok ? "text-[var(--color-good)]" : "text-[var(--color-p1)]"}`}>
          {msg.text}
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {SHOP_ITEMS.map((item) => {
          const isOwned = item.price <= 0 || owned.has(item.id);
          const isEquipped = equipped === item.id;
          return (
            <div
              key={item.id}
              className={`rounded-xl border p-3 text-center ${
                isEquipped ? "border-[var(--color-accent)]" : "border-[var(--color-line)]"
              } bg-[var(--color-panel)]`}
            >
              <div className="text-4xl">{item.icon}</div>
              <div className="mt-1 text-sm font-medium">{item.name}</div>
              <div className="mt-2">
                {isEquipped ? (
                  <span className="text-xs font-semibold text-[var(--color-accent)]">✓ Kuşanıldı</span>
                ) : isOwned ? (
                  <button
                    onClick={() => onEquip(item.id)}
                    disabled={busy === item.id}
                    className="w-full rounded-lg border border-[var(--color-line)] py-1.5 text-xs font-semibold hover:border-[var(--color-accent)] disabled:opacity-50"
                  >
                    Kuşan
                  </button>
                ) : (
                  <button
                    onClick={() => onBuy(item.id)}
                    disabled={busy === item.id || coins < item.price}
                    className="w-full rounded-lg bg-[var(--color-accent)] py-1.5 text-xs font-semibold text-[var(--color-accent-ink)] disabled:opacity-40"
                  >
                    🪙 {item.price}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <p className="mt-5 text-center text-sm text-[var(--color-muted)]">
        Coin kazanmak için <Link href="/" className="text-[var(--color-accent)]">maç oyna</Link> —
        galibiyet +25, beraberlik +15, mağlubiyet +8.
      </p>
    </div>
  );
}
