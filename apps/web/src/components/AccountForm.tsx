"use client";

import { useEffect, useState } from "react";
import { register, login } from "@/lib/account";
import { getIdentity, clearIdentity, type Identity } from "@/lib/identity";

export function AccountForm() {
  const [identity, setIdentity] = useState<Identity | null>(null);
  const [mode, setMode] = useState<"register" | "login">("register");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setIdentity(getIdentity());
  }, []);

  async function submit() {
    setBusy(true);
    setMsg(null);
    const res =
      mode === "register"
        ? await register(email, password, username || undefined)
        : await login(email, password);
    setBusy(false);
    if (res.ok) {
      setMsg({ ok: true, text: `Hoş geldin, ${res.nick}! (${res.xp ?? 0} XP)` });
      setIdentity(getIdentity());
    } else {
      setMsg({ ok: false, text: res.error ?? "Hata" });
    }
  }

  function logout() {
    clearIdentity();
    setIdentity(null);
    setMsg(null);
    // sonraki oyun bağlantısı yeni bir misafir kimliği alır
  }

  if (identity?.type === "user") {
    return (
      <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-panel)] p-6">
        <div className="text-lg font-semibold">👤 {identity.nick}</div>
        <p className="mt-1 text-sm text-[var(--color-muted)]">
          Hesabınla giriş yaptın. İlerlemen ve XP'in kaydediliyor.
        </p>
        <button
          onClick={logout}
          className="mt-4 rounded-lg border border-[var(--color-line)] px-4 py-2 text-sm hover:border-[var(--color-p1)] hover:text-[var(--color-p1)]"
        >
          Çıkış Yap
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-panel)] p-6">
      <div className="mb-4 flex gap-2">
        {(["register", "login"] as const).map((m) => (
          <button
            key={m}
            onClick={() => {
              setMode(m);
              setMsg(null);
            }}
            className={`rounded-lg px-4 py-2 text-sm font-semibold ${
              mode === m
                ? "bg-[var(--color-accent)] text-[var(--color-accent-ink)]"
                : "border border-[var(--color-line)]"
            }`}
          >
            {m === "register" ? "Kayıt Ol" : "Giriş Yap"}
          </button>
        ))}
      </div>

      {mode === "register" && identity?.type === "guest" && (
        <p className="mb-3 rounded-lg bg-[var(--color-bg)] px-3 py-2 text-sm text-[var(--color-good)]">
          Misafir olarak kazandığın XP yeni hesabına taşınacak.
        </p>
      )}

      <div className="space-y-3">
        {mode === "register" && (
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Kullanıcı adı (opsiyonel)"
            maxLength={24}
            className="w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-bg)] px-3 py-2"
          />
        )}
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="E-posta"
          className="w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-bg)] px-3 py-2"
        />
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          placeholder="Şifre (en az 6 karakter)"
          className="w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-bg)] px-3 py-2"
        />
        <button
          onClick={submit}
          disabled={busy}
          className="w-full rounded-lg bg-[var(--color-accent)] py-2.5 font-semibold text-[var(--color-accent-ink)] disabled:opacity-50"
        >
          {busy ? "…" : mode === "register" ? "Hesap Oluştur" : "Giriş Yap"}
        </button>
      </div>

      {msg && (
        <p
          className={`mt-3 text-sm ${msg.ok ? "text-[var(--color-good)]" : "text-[var(--color-p1)]"}`}
        >
          {msg.text}
        </p>
      )}
    </div>
  );
}
