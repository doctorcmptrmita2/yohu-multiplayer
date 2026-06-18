"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function JoinByCode({ slug }: { slug: string }) {
  const router = useRouter();
  const [code, setCode] = useState("");

  function join() {
    const c = code.trim().toUpperCase();
    if (c.length >= 4) router.push(`/play?room=${c}&game=${slug}`);
  }

  return (
    <div className="flex gap-2">
      <input
        value={code}
        onChange={(e) => setCode(e.target.value.toUpperCase())}
        onKeyDown={(e) => e.key === "Enter" && join()}
        placeholder="ODA KODU"
        maxLength={6}
        className="w-32 rounded-lg border border-[var(--color-line)] bg-[var(--color-bg)] px-3 py-2 font-mono uppercase tracking-wider"
      />
      <button
        onClick={join}
        className="rounded-lg border border-[var(--color-line)] bg-[var(--color-panel)] px-4 py-2 font-semibold hover:border-[var(--color-accent)]"
      >
        Kodla Katıl
      </button>
    </div>
  );
}
