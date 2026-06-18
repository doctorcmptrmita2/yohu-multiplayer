"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getIdentity } from "@/lib/identity";

/** Header'da kimlik göstergesi: kullanıcıysa adı, değilse "Giriş Yap". */
export function AccountBadge() {
  const [label, setLabel] = useState<string | null>(null);

  useEffect(() => {
    const id = getIdentity();
    setLabel(id?.type === "user" ? id.nick : null);
  }, []);

  return (
    <Link href={label ? "/profile" : "/account"} className="hover:text-[var(--color-txt)]">
      {label ? `👤 ${label}` : "Giriş Yap"}
    </Link>
  );
}
