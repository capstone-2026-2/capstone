/** Recognizes both current hashed assets and the legacy preview worker URL. */
export function isPreviewWorker(scriptURL: string | undefined, origin: string) {
  if (!scriptURL) return false;
  const url = new URL(scriptURL, origin);
  return (
    url.origin === origin &&
    (url.pathname === '/preview-sw.js' ||
      /^\/_next\/static\/media\/service-worker[._-][^/]+\.(?:js|ts)$/.test(url.pathname))
  );
}
