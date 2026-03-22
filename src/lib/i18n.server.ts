import { cookies } from "next/headers";
import { LOCALES, type LocaleConfig } from "./i18n";

const COOKIE_KEY = "NEXT_LOCALE";

// Server-side function to read locale from cookies
export async function getServerLocale(): Promise<LocaleConfig> {
  const cookieStore = await cookies();
  const localeCookie = cookieStore.get(COOKIE_KEY);

  if (localeCookie) {
    const found = LOCALES.find((l) => l.id === localeCookie.value);
    if (found) return found;
  }

  return LOCALES[0]; // fallback to English
}
