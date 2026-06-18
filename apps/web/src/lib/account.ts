import { rtHttp } from "./rt";
import { getIdentity, storeIdentity, type Identity } from "./identity";

export interface AuthResult {
  ok: boolean;
  error?: string;
  nick?: string;
  xp?: number;
}

const ERROR_TR: Record<string, string> = {
  invalid_input: "Geçersiz e-posta veya şifre (en az 6 karakter).",
  email_taken: "Bu e-posta zaten kayıtlı.",
  bad_credentials: "E-posta veya şifre hatalı.",
  register_failed: "Kayıt başarısız, tekrar dene.",
  login_failed: "Giriş başarısız, tekrar dene.",
};

async function postAuth(path: string, body: Record<string, unknown>): Promise<AuthResult> {
  try {
    const res = await fetch(`${rtHttp()}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await res.json()) as {
      token?: string;
      nick?: string;
      sub?: string;
      xp?: number;
      error?: string;
    };
    if (!res.ok || !data.token) {
      return { ok: false, error: ERROR_TR[data.error ?? ""] ?? "Bir hata oluştu." };
    }
    const id: Identity = { token: data.token, nick: data.nick!, sub: data.sub!, type: "user" };
    storeIdentity(id);
    return { ok: true, nick: data.nick, xp: data.xp };
  } catch {
    return { ok: false, error: "Sunucuya ulaşılamadı." };
  }
}

/** Kayıt: mevcut misafir kimliği varsa XP'si hesaba taşınır. */
export async function register(
  email: string,
  password: string,
  username?: string,
): Promise<AuthResult> {
  const cur = getIdentity();
  const guestUuid = cur?.type === "guest" ? cur.sub : undefined;
  return postAuth("/register", { email, password, username, guestUuid });
}

export async function login(email: string, password: string): Promise<AuthResult> {
  return postAuth("/login", { email, password });
}
