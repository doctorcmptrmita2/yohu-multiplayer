"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ACHIEVEMENTS, avatarEmoji } from "@yohu/protocol";
import { ensureIdentity, type Identity } from "@/lib/identity";
import { fetchMe, type MeData } from "@/lib/profile";
import { levelInfo } from "@/lib/level";
import { GAMES } from "@/lib/games";

const GAME_LABEL: Record<string, { emoji: string; title: string }> = Object.fromEntries(
  GAMES.map((g) => [g.slug, { emoji: g.emoji, title: g.title }]),
);

const RESULT = {
  win: { label: "Galibiyet", cls: "text-[var(--color-good)]" },
  loss: { label: "Mağlubiyet", cls: "text-[var(--color-p1)]" },
  draw: { label: "Berabere", cls: "text-[var(--color-muted)]" },
};

export function ProfileView() {
  const [identity, setIdentity] = useState<Identity | null>(null);
  const [me, setMe] = useState<MeData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      const id = await ensureIdentity();
      if (!alive) return;
      setIdentity(id);
      if (id) setMe(await fetchMe(id.token));
      setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, []);

  if (loading) return <p className="text-[var(--color-muted)]">Yükleniyor…</p>;
  if (!me) return <p className="text-[var(--color-muted)]">Profil yüklenemedi.</p>;

  const lv = levelInfo(me.xp);

  return (
    <div className="space-y-5">
      {/* kimlik + seviye */}
      <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-panel)] p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--color-bg)] text-3xl">
              {avatarEmoji(me.avatar)}
            </div>
            <div>
              <div className="text-xl font-bold">{me.nick}</div>
              <div className="text-sm text-[var(--color-muted)]">
                {me.type === "user" ? "Kayıtlı hesap" : "Misafir"} · 🪙 {me.coins}
              </div>
            </div>
          </div>
          <div className="flex h-14 w-14 flex-col items-center justify-center rounded-full bg-[var(--color-accent)] text-[var(--color-accent-ink)]">
            <span className="text-[10px] leading-none">LV</span>
            <span className="text-lg font-bold leading-none">{lv.level}</span>
          </div>
        </div>

        <Link
          href="/shop"
          className="mt-3 inline-block text-sm text-[var(--color-accent)] hover:underline"
        >
          🛍️ Dükkâna git →
        </Link>

        <div className="mt-4">
          <div className="mb-1 flex justify-between text-xs text-[var(--color-muted)]">
            <span>{me.xp} XP</span>
            <span>Sonraki seviye: {lv.toNext} XP</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-[var(--color-bg)]">
            <div
              className="h-full rounded-full bg-[var(--color-accent)]"
              style={{ width: `${Math.round(lv.progress * 100)}%` }}
            />
          </div>
        </div>
      </div>

      {/* misafir → hesap CTA */}
      {identity?.type === "guest" && (
        <Link
          href="/account"
          className="block rounded-xl border border-[var(--color-accent)] bg-[var(--color-panel)] p-4 text-center"
        >
          <span className="font-semibold text-[var(--color-accent)]">
            Hesabını oluştur, {me.xp} XP'ni kalıcı yap →
          </span>
          <p className="mt-1 text-sm text-[var(--color-muted)]">
            Misafir ilerlemen tarayıcına bağlı; kaydet, kaybetme.
          </p>
        </Link>
      )}

      {/* başarımlar */}
      <div>
        <h2 className="mb-3 text-lg font-semibold">
          Başarımlar{" "}
          <span className="text-sm font-normal text-[var(--color-muted)]">
            ({me.achievements.length}/{ACHIEVEMENTS.length})
          </span>
        </h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {ACHIEVEMENTS.map((a) => {
            const got = me.achievements.includes(a.id);
            return (
              <div
                key={a.id}
                title={a.description}
                className={`rounded-lg border p-3 text-center ${
                  got
                    ? "border-[var(--color-accent)] bg-[var(--color-panel)]"
                    : "border-[var(--color-line)] opacity-50"
                }`}
              >
                <div className={`text-2xl ${got ? "" : "grayscale"}`}>{a.icon}</div>
                <div className="mt-1 text-xs font-medium">{a.title}</div>
                <div className="mt-0.5 text-[10px] text-[var(--color-muted)]">{a.description}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* maç geçmişi */}
      <div>
        <h2 className="mb-3 text-lg font-semibold">Maç Geçmişi</h2>
        {me.matches.length === 0 ? (
          <p className="text-sm text-[var(--color-muted)]">
            Henüz maç yok.{" "}
            <Link href="/" className="text-[var(--color-accent)]">
              Bir oyun oyna →
            </Link>
          </p>
        ) : (
          <ul className="space-y-2">
            {me.matches.map((m, i) => {
              const g = GAME_LABEL[m.gameId] ?? { emoji: "🎮", title: m.gameId };
              const r = RESULT[m.result];
              return (
                <li
                  key={i}
                  className="flex items-center justify-between rounded-lg border border-[var(--color-line)] bg-[var(--color-panel)] px-3 py-2 text-sm"
                >
                  <span>
                    {g.emoji} {g.title}
                  </span>
                  <span className="flex items-center gap-3">
                    <span className={r.cls}>{r.label}</span>
                    {m.xpEarned > 0 && (
                      <span className="font-mono text-[var(--color-accent)]">+{m.xpEarned}</span>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
