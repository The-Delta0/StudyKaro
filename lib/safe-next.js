// Only allow redirects to a page on this site ("/x"), never "//evil.com" or "/\evil.com".
export function safeNext(value) {
  const next = String(value || "/");
  return /^\/(?![\/\\])[^\\\u0000-\u001f]*$/.test(next) ? next : "/";
}
