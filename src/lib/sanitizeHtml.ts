import sanitizeHtml from 'sanitize-html';

/**
 * Cleans HTML that comes from outside this app (blog posts from the API, a
 * visitor's Word file turned into HTML) before it is put into the page with
 * dangerouslySetInnerHTML. Scripts, event handlers, inline styles and
 * `javascript:` links are dropped; ordinary rich text, tables, images and
 * YouTube/Vimeo embeds stay.
 */
const OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [
    ...sanitizeHtml.defaults.allowedTags,
    'img', 'h1', 'h2', 'figure', 'figcaption', 'u', 's', 'sub', 'sup', 'mark', 'iframe',
    'caption', 'colgroup', 'col', 'span', 'div', 'del', 'ins',
  ],
  allowedAttributes: {
    a: ['href', 'name', 'target', 'rel', 'title', 'id'],
    img: ['src', 'alt', 'title', 'width', 'height', 'loading'],
    iframe: ['src', 'width', 'height', 'title', 'allowfullscreen', 'frameborder'],
    td: ['colspan', 'rowspan', 'align'],
    th: ['colspan', 'rowspan', 'align', 'scope'],
    ol: ['start', 'type'],
    '*': ['class', 'id', 'lang', 'dir'],
  },
  allowedSchemes: ['http', 'https', 'mailto', 'tel'],
  // Images from a Word file are data URIs.
  allowedSchemesByTag: { img: ['http', 'https', 'data'] },
  allowedIframeHostnames: ['www.youtube.com', 'www.youtube-nocookie.com', 'player.vimeo.com'],
  transformTags: {
    a: (tagName, attribs) => ({
      tagName,
      attribs: attribs.target === '_blank' ? { ...attribs, rel: 'noopener noreferrer' } : attribs,
    }),
  },
};

export function sanitizeRichHtml(html: string): string {
  return sanitizeHtml(html, OPTIONS);
}
