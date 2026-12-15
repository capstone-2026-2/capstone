const encoder = new TextEncoder();

async function sha256(text) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(text)));
}

async function passwordMatches(input, expected) {
  const [a, b] = await Promise.all([sha256(input), sha256(expected)]);
  return crypto.subtle.timingSafeEqual(a, b);
}

function readPassword(request) {
  const header = request.headers.get('Authorization') || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Basic' || !token) return null;
  try {
    const decoded = new TextDecoder().decode(Uint8Array.from(atob(token), (c) => c.charCodeAt(0)));
    const i = decoded.indexOf(':');
    return i < 0 ? null : decoded.slice(i + 1);
  } catch {
    return null;
  }
}

function challenge() {
  return new Response('인증이 필요합니다.', {
    status: 401,
    headers: {
      'WWW-Authenticate': 'Basic realm="Slides", charset="UTF-8"',
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export async function onRequest({ request, env, next }) {
  if (!env.PASSWORD) return new Response('서버 설정 오류', { status: 500 });

  const given = readPassword(request);
  if (given === null || !(await passwordMatches(given, env.PASSWORD))) return challenge();

  return next();
}
