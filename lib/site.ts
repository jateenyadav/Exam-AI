/** The public address of the site, for the sitemap, robots and share previews. */
export function siteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_APP_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "https://exam-ai-tau-bay.vercel.app");
  return raw.replace(/\/$/, "");
}
