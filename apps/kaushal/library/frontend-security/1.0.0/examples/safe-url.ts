const ALLOWED = new Set(["https:", "http:", "mailto:", "tel:"]);

/** For href values from users, a CMS or a model. Returns null when the link must not be rendered. */
export function safeHref(untrusted: string, base: string): string | null {
  try {
    const url = new URL(untrusted, base); // resolves tricks such as "java\nscript:" the way the browser does
    return ALLOWED.has(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

/** For "?next=" after login. Stays on this site, whatever the input says. */
export function safeRedirect(untrusted: string | null, origin: string, fallback = "/"): string {
  if (!untrusted) return fallback;
  try {
    const url = new URL(untrusted, origin);
    return url.origin === origin ? url.pathname + url.search + url.hash : fallback; // "//evil.example" has another origin
  } catch {
    return fallback;
  }
}
