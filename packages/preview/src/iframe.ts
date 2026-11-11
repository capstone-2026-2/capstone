import source from '../runtime/almostnode.ts?worker-source';

/** Only scripts may run: omitting allow-same-origin gives srcdoc a unique opaque origin. */
export async function almostnodeDocument(allowedOrigins: string[], channel: string) {
  const origins = allowedOrigins.map((value) => {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol) || url.origin !== value)
      throw new Error('허용할 HTTP/HTTPS 출처를 확인하십시오.');
    // This string goes inside an HTML attribute and a CSP directive.
    if (/["'<>;\s]/.test(value)) throw new Error('출처 형식이 올바르지 않습니다.');
    return value;
  });
  const literal = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c');
  return `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; worker-src blob:; connect-src ${origins.join(' ') || "'none'"}; base-uri 'none'; form-action 'none'">
<script>
(() => {
  const channel = ${literal(channel)};
  const worker = new Worker(URL.createObjectURL(new Blob([${literal(source)}], {type:'text/javascript'})));
  const send = parent.postMessage.bind(parent);
  worker.onmessage = event => send({...event.data, channel}, '*');
  worker.onerror = () => send({channel, id:'boot', error:'almostnode Worker 실행에 실패했습니다.'}, '*');
  addEventListener('message', event => {
    if (event.source === parent && event.data?.channel === channel) worker.postMessage(event.data);
  });
})();
</script>`;
}
