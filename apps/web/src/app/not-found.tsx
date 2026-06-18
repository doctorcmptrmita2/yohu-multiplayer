import Link from "next/link";

export default function NotFound() {
  return (
    <div className="py-16 text-center">
      <div className="text-5xl">🎲</div>
      <h1 className="mt-4 text-2xl font-bold">Bulunamadı</h1>
      <p className="mt-2 text-[var(--color-muted)]">Aradığın oyun ya da sayfa burada değil.</p>
      <Link
        href="/"
        className="mt-6 inline-block rounded-lg bg-[var(--color-accent)] px-5 py-2.5 font-semibold text-[var(--color-accent-ink)]"
      >
        Oyunlara dön
      </Link>
    </div>
  );
}
