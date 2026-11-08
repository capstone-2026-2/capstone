const simpleTypes = ['application/x-www-form-urlencoded', 'multipart/form-data', 'text/plain'];
// eslint-disable-next-line no-control-regex
const unsafe = /[\u0000-\u0008\u000a-\u001f"():<>?@[\\\]{}\u007f]/;

/**
 * Keeps only CORS-safelisted request headers. Registries such as PyPI and npm allow simple
 * cross-origin requests but reject the preflight that pip and npm headers cause.
 */
export function safelistedHeaders(init: HeadersInit | Record<string, unknown> | undefined) {
  const headers = new Headers();
  const entries: [string, unknown][] = [];
  if (init instanceof Headers) init.forEach((value, key) => entries.push([key, value]));
  else entries.push(...(Array.isArray(init) ? init : Object.entries(init ?? {})));
  for (const [key, raw] of entries) {
    const name = String(key).toLowerCase();
    const value = (Array.isArray(raw) ? raw.join(', ') : String(raw)).trim();
    if (name === 'range') {
      if (/^bytes=\d+-\d*$/.test(value)) headers.set(name, value);
      continue;
    }
    if (!['accept', 'accept-language', 'content-language', 'content-type'].includes(name)) continue;
    if (value.length > 128 || unsafe.test(value)) continue;
    if (name.endsWith('-language') && !/^[0-9A-Za-z *,\-.;=]*$/.test(value)) continue;
    if (name === 'content-type' && !simpleTypes.includes(value.split(';')[0]!.trim().toLowerCase()))
      continue;
    headers.set(name, value);
  }
  return headers;
}

export function networkFetch(
  allowedOrigins: readonly string[],
  fetcher: typeof fetch,
): typeof fetch {
  const allowed = new Set(allowedOrigins);
  return async (input, options) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    if (
      !['http:', 'https:'].includes(url.protocol) ||
      !allowed.has(url.origin) ||
      url.username ||
      url.password
    )
      throw new Error('네트워크 정책이 출처를 차단했습니다.');
    return fetcher(url, {
      ...options,
      headers: safelistedHeaders(options?.headers),
      credentials: 'omit',
      redirect: 'error',
      mode: 'cors',
      signal: AbortSignal.timeout(30_000),
    });
  };
}
