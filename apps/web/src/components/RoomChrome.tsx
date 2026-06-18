"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { UseRoom } from "@/lib/useRoom";
import { getIdentity } from "@/lib/identity";

/**
 * Oyunlar arası ortak oda kabuğu: başlık, bağlantı durumu, davet linki, koltuklar,
 * lobby aksiyonları (hazır/bot/başlat) ve maç-sonu paneli. Oyuna özgü tahta `children`.
 */
export function RoomChrome({
  room,
  children,
  status,
}: {
  room: UseRoom;
  status: string | undefined;
  children: React.ReactNode;
}) {
  const { snap, me, result, connected, isHost, send, shareLink, clearResult, unlocked, dismissUnlocked } =
    room;
  const [copied, setCopied] = useState(false);
  const [isGuest, setIsGuest] = useState(false);
  useEffect(() => {
    setIsGuest(getIdentity()?.type !== "user");
  }, [result]);

  const playing = status === "playing";
  const finished = status === "finished" || result !== null;

  function copyLink() {
    if (!shareLink) return;
    navigator.clipboard?.writeText(shareLink).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }

  return (
    <div className="mx-auto max-w-md">
      <div className="flex items-center justify-between rounded-xl border border-[var(--color-line)] bg-[var(--color-panel)] px-4 py-3">
        <div className="text-sm">
          Oda{" "}
          <span className="rounded bg-[var(--color-bg)] px-2 py-0.5 font-mono text-[var(--color-accent)]">
            {snap?.code ?? "…"}
          </span>
        </div>
        <div className="text-sm text-[var(--color-muted)]">
          {connected ? (
            <span className="text-[var(--color-good)]">● bağlı</span>
          ) : (
            <span>○ bağlanıyor…</span>
          )}
        </div>
      </div>

      {snap?.code && !playing && !finished && (
        <div className="mt-3 flex gap-2">
          <input
            readOnly
            value={shareLink}
            className="flex-1 rounded-lg border border-[var(--color-line)] bg-[var(--color-bg)] px-3 py-2 text-sm text-[var(--color-muted)]"
          />
          <button
            onClick={copyLink}
            className="rounded-lg bg-[var(--color-accent)] px-4 py-2 text-sm font-semibold text-[var(--color-accent-ink)]"
          >
            {copied ? "Kopyalandı!" : "Linki Kopyala"}
          </button>
        </div>
      )}

      <div className="mt-3 flex gap-2">
        {snap?.seats.map((s) => (
          <div
            key={s.seat}
            className={`flex-1 rounded-lg border p-2 text-center text-sm ${
              s.playerId === me ? "border-[var(--color-accent)]" : "border-[var(--color-line)]"
            }`}
          >
            <span
              className={`mr-1 inline-block h-2 w-2 rounded-full ${
                s.connected ? "bg-[var(--color-good)]" : "bg-[var(--color-line)]"
              }`}
            />
            {s.avatar ? <span className="mr-1">{s.avatar}</span> : null}
            {s.isBot ? s.nickname : (s.nickname ?? "boş")} {s.ready ? "✓" : ""}
            {!s.isBot && s.playerId && !s.connected ? (
              <span className="ml-1 text-[var(--color-muted)]" title="bağlantı koptu, bekleniyor">
                ⏳
              </span>
            ) : null}
          </div>
        ))}
      </div>

      {!playing && !finished && (
        <div className="mt-3 flex gap-2">
          <button
            onClick={() => send({ t: "ready", value: true })}
            className="flex-1 rounded-lg border border-[var(--color-line)] bg-[var(--color-panel)] py-2 text-sm font-semibold"
          >
            Hazırım
          </button>
          {snap?.seats.some((s) => !s.playerId) && (
            <button
              onClick={() => send({ t: "add_bot", level: "hard" })}
              className="flex-1 rounded-lg border border-[var(--color-line)] bg-[var(--color-panel)] py-2 text-sm font-semibold"
            >
              Bot Ekle
            </button>
          )}
          <button
            onClick={() => send({ t: "start_game" })}
            disabled={!(isHost && status === "ready")}
            className="flex-1 rounded-lg bg-[var(--color-accent)] py-2 text-sm font-semibold text-[var(--color-accent-ink)] disabled:opacity-40"
          >
            Başlat
          </button>
        </div>
      )}

      {/* oyuna özgü tahta */}
      {children}

      {/* başarım bildirimi (toast) */}
      {unlocked.length > 0 && (
        <div className="mt-4 space-y-2">
          {unlocked.map((a) => (
            <div
              key={a.id}
              className="flex items-center gap-3 rounded-xl border border-[var(--color-accent)] bg-[var(--color-panel)] p-3"
            >
              <span className="text-2xl">{a.icon}</span>
              <div className="flex-1">
                <div className="text-sm font-semibold text-[var(--color-accent)]">
                  Başarım açıldı: {a.title}
                </div>
                <div className="text-xs text-[var(--color-muted)]">{a.description}</div>
              </div>
            </div>
          ))}
          <button
            onClick={dismissUnlocked}
            className="text-xs text-[var(--color-muted)] hover:text-[var(--color-txt)]"
          >
            kapat
          </button>
        </div>
      )}

      {result && (
        <div className="mt-4 rounded-xl border border-[var(--color-line)] bg-[var(--color-panel)] p-4 text-center">
          <div className="text-lg font-semibold">
            {result.winners.includes(me ?? "")
              ? "🏆 Kazandın!"
              : result.winners.length === 0
                ? "Berabere"
                : "Bu sefer olmadı"}
          </div>
          {me && result.xp[me] !== undefined && (
            <div className="mt-1 text-[var(--color-accent)]">+{result.xp[me]} XP</div>
          )}

          {isGuest && me && result.xp[me] ? (
            <Link
              href="/account"
              className="mt-3 block rounded-lg border border-[var(--color-accent)] px-4 py-2 text-sm font-medium text-[var(--color-accent)]"
            >
              Hesap oluştur, XP'ni kaydet →
            </Link>
          ) : null}

          <button
            onClick={() => {
              clearResult();
              send({ t: "rematch" });
            }}
            className="mt-3 rounded-lg bg-[var(--color-accent)] px-5 py-2 text-sm font-semibold text-[var(--color-accent-ink)]"
          >
            Yeniden Oyna
          </button>
        </div>
      )}
    </div>
  );
}
