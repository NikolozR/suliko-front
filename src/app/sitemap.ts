import { MetadataRoute } from "next";
import { getAllPosts } from "@/lib/blog";
import { canonicalFor, languagesFor, SITE_LOCALES, type SiteLocale } from "@/shared/utils/legalPageMeta";

/**
 * Every public page, once per language it is written in, at the address that
 * answers 200 itself (see canonicalFor), with its hreflang siblings.
 *
 * The legal pages are listed so a card processor's review (and a search
 * engine) can find them without walking the footer.
 *
 * No lastModified on the static pages: the date of the build is not the date
 * the page changed, and a search engine that sees every page "changed" on every
 * deploy stops trusting the field. Blog posts carry their real change date.
 */
const ALL = SITE_LOCALES;
/** Polish has no landing page, and its Office page is the English copy. */
const NO_PL: readonly SiteLocale[] = ["ka", "en", "hy"];

const staticPages: { path: string; locales: readonly SiteLocale[] }[] = [
  { path: "", locales: NO_PL },
  { path: "/office", locales: NO_PL },
  { path: "/translate", locales: ALL },
  { path: "/price", locales: ALL },
  { path: "/blog", locales: ALL },
  { path: "/about", locales: ALL },
  { path: "/terms", locales: ALL },
  { path: "/privacy", locales: ALL },
  { path: "/refund-policy", locales: ALL },
];

/** The landing pages are the entry points; the legal pages are reference material. */
function priorityFor(path: string): number {
  if (path === "" || path === "/office" || path === "/translate") return 1.0;
  if (path === "/blog" || path === "/price") return 0.8;
  return 0.4;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages: MetadataRoute.Sitemap = staticPages.flatMap(({ path, locales }) =>
    locales.map((locale) => ({
      url: canonicalFor(locale, path),
      changeFrequency: priorityFor(path) >= 0.8 ? ("weekly" as const) : ("yearly" as const),
      priority: priorityFor(path),
      alternates: { languages: languagesFor(path, locales) },
    })),
  );

  // The posts come from the API. If it cannot be read, the static pages, the
  // legal ones among them, still get listed rather than the whole sitemap
  // returning a 500 (getAllPosts already reads a failure as no posts).
  const posts = await getAllPosts("en");
  const blogPosts: MetadataRoute.Sitemap = posts.flatMap((post) => {
    const versions = post.translations.filter((t) =>
      (SITE_LOCALES as readonly string[]).includes(t.locale),
    );
    const languages: Record<string, string> = {};
    for (const t of versions) languages[t.locale] = canonicalFor(t.locale, `/blog/${t.slug}`);
    languages["x-default"] = languages.en ?? Object.values(languages)[0];

    return versions.map((t) => ({
      url: canonicalFor(t.locale, `/blog/${t.slug}`),
      lastModified: new Date(post.updatedAt),
      changeFrequency: "monthly" as const,
      priority: 0.6,
      alternates: { languages },
    }));
  });

  return [...pages, ...blogPosts];
}
