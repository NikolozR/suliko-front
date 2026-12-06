import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getPostBySlug } from '@/lib/blog';
import { BlogPost } from '@/components/blog';
import LandingHeader from '@/shared/components/LandingHeader';
import LandingFooter from '@/shared/components/LandingFooter';
import { canonicalFor, SITE_LOCALES } from '@/shared/utils/legalPageMeta';
import type { BlogPost as BlogPostData } from '@/lib/blog';

/**
 * A post's own address is the one in the language it is shown in, with that
 * language's slug: /ka/blog/<georgian slug>. Every language it is written in is
 * an hreflang alternate. A locale with no translation shows the English text,
 * so it points its canonical at the English post.
 */
function postUrl(post: BlogPostData): string {
  return canonicalFor(post.contentLocale, `/blog/${post.slug}`);
}

function postLanguages(post: BlogPostData): Record<string, string> {
  const languages: Record<string, string> = {};
  for (const t of post.translations) {
    if ((SITE_LOCALES as readonly string[]).includes(t.locale)) {
      languages[t.locale] = canonicalFor(t.locale, `/blog/${t.slug}`);
    }
  }
  languages['x-default'] = languages.en ?? languages.ka ?? postUrl(post);
  return languages;
}

export const revalidate = 3600;

// Rendered on request, not ahead of time: every page reads the request's headers
// (src/i18n/request.ts), which a pre-built page may not do. With slugs listed here,
// a build that found none (the API unreachable, or the blog empty) left the route
// static, and every post then failed with DYNAMIC_SERVER_USAGE (a 500).

interface BlogPostPageProps {
  params: Promise<{ slug: string; locale: string }>;
}

export async function generateMetadata({ params }: BlogPostPageProps): Promise<Metadata> {
  try {
    const { slug, locale } = await params;
    const post = await getPostBySlug(slug, locale);

    if (!post) {
      return {
        title: 'Post Not Found',
      };
    }
    return {
      title: { absolute: `${post.title} | Suliko Blog` },
      description: post.excerpt,
      alternates: {
        canonical: postUrl(post),
        languages: postLanguages(post),
      },
      openGraph: {
        title: post.title,
        description: post.excerpt,
        type: 'article',
        publishedTime: post.date,
        authors: [post.author],
        ...(post.coverImage && {
          images: [
            {
              url: post.coverImage,
              width: 1200,
              height: 630,
              alt: post.title,
            },
          ],
        }),
      },
      twitter: {
        card: 'summary_large_image',
        title: post.title,
        description: post.excerpt,
        ...(post.coverImage && {
          images: [post.coverImage],
        }),
      },
    };
  } catch (error) {
    console.error('Error in generateMetadata:', error);
    return {
      title: 'Error',
    };
  }
}

export default async function BlogPostPage({ params }: BlogPostPageProps) {
  try {
    const { slug, locale } = await params;
    const post = await getPostBySlug(slug, locale);

    if (!post) {
      notFound();
    }

  const articleSchema = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.excerpt,
    datePublished: post.date,
    author: { "@type": "Person", name: post.author },
    ...(post.coverImage && { image: post.coverImage }),
    publisher: {
      "@type": "Organization",
      name: "Suliko",
      logo: { "@type": "ImageObject", url: "https://www.suliko.ge/Suliko_logo_black.svg" },
    },
    mainEntityOfPage: { "@type": "WebPage", "@id": postUrl(post) },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleSchema) }}
      />
      {/* Header */}
      <LandingHeader />
      
      {/* Main Blog Post Page with Stars Background */}
      <main id="main-content" className="min-h-screen blog-stars-background">
        {/* Stars Background Layer */}
        <div className="fixed inset-0 -z-10">
          <div className="absolute inset-0 stars-layer-1" />
          <div className="absolute inset-0 stars-layer-2" />
        </div>

        {/* Content Layer */}
        <div className="relative z-10">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12 mt-16">
            <BlogPost post={post} />
          </div>
        </div>
      </main>

      {/* Footer */}
      <LandingFooter />
    </>
  );
  } catch (error) {
    console.error('Error in BlogPostPage:', error);
    notFound();
  }
}


{/* Commit ovverride */}