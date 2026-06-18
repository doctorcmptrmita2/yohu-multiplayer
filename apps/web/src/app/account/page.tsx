import type { Metadata } from "next";
import { AccountForm } from "@/components/AccountForm";

export const metadata: Metadata = {
  title: "Hesap",
  description: "YoHU hesabını oluştur ya da giriş yap. Misafir XP'ini kalıcı hesabına taşı.",
  robots: { index: false, follow: true },
};

export default function AccountPage() {
  return (
    <div className="mx-auto max-w-md">
      <h1 className="mb-1 text-2xl font-bold">Hesap</h1>
      <p className="mb-6 text-[var(--color-muted)]">
        İlerlemeni kaydet. Misafir olarak topladığın XP hesabına taşınır.
      </p>
      <AccountForm />
    </div>
  );
}
