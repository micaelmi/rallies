import { headers } from "next/headers";
import { redirect } from "next/navigation";

export default async function RootPage() {
  const headerStore = await headers();
  const acceptLanguage = headerStore.get("accept-language") ?? "";
  const targetLocale = /\bpt\b/i.test(acceptLanguage) ? "pt-BR" : "en";
  redirect(`/${targetLocale}`);
}
