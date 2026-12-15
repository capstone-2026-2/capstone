import type { WireMessage } from './types.ts';

type Call = NonNullable<WireMessage['tool_calls']>[number];
const wait = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(signal.reason);
      },
      { once: true },
    );
  });
/** Streams text in small pieces so the reply looks like a model response. */
async function stream(text: string, signal: AbortSignal, onText: (text: string) => Promise<void>) {
  const parts = text.match(/\S+\s*/g) ?? [];
  let shown = '';
  for (const part of parts) {
    shown += part;
    await onText(shown);
    await wait(35, signal);
  }
  return text;
}
const call = (name: string, args: Record<string, unknown>): Call => ({
  id: crypto.randomUUID(),
  type: 'function',
  function: { name, arguments: JSON.stringify(args) },
});

interface Month {
  month: string;
  revenue: number;
}
/** Sums quantity × unit price, or a revenue column, by YYYY-MM. */
export function monthlyRevenue(csv: string): { rows: number; months: Month[] } {
  const lines = csv
    .replace(/^\uFEFF/, '')
    .trim()
    .split(/\r?\n/);
  const header = lines[0]!.split(',').map((cell) => cell.trim().toLowerCase());
  const column = (...names: string[]) => header.findIndex((cell) => names.includes(cell));
  const date = column('date', '날짜', 'month', '월');
  const quantity = column('quantity', 'qty', '수량');
  const price = column('unit_price', 'price', '단가');
  const amount = column('revenue', 'sales', 'amount', '매출');
  if (date < 0 || (amount < 0 && (quantity < 0 || price < 0)))
    throw new Error('날짜 열과 매출(또는 수량·단가) 열을 찾지 못했습니다.');
  const totals = new Map<string, number>();
  for (const line of lines.slice(1)) {
    const cells = line.split(',');
    const month = cells[date]?.trim().slice(0, 7);
    if (!month || !/^\d{4}-\d{2}$/.test(month)) continue;
    const value =
      amount >= 0 ? Number(cells[amount]) : Number(cells[quantity]) * Number(cells[price]);
    if (Number.isFinite(value)) totals.set(month, (totals.get(month) ?? 0) + value);
  }
  const months = [...totals.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, revenue]) => ({ month, revenue }));
  return { rows: lines.length - 1, months };
}
const millions = (value: number) => `${(value / 1_000_000).toFixed(1)}M`;
const escape = (value: string) =>
  value.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
/** Draws a line chart of monthly revenue as a standalone SVG document. */
export function lineChart(months: Month[], title: string) {
  const [width, height] = [960, 540];
  const [left, right, top, bottom] = [110, 40, 70, 90];
  const values = months.map((m) => m.revenue);
  const step = 10 ** Math.floor(Math.log10(Math.max(...values) || 1)) / 2;
  const low = Math.floor(Math.min(...values) / step) * step;
  const high = Math.ceil(Math.max(...values) / step) * step || 1;
  const x = (i: number) =>
    left + (months.length > 1 ? (i * (width - left - right)) / (months.length - 1) : 0);
  const y = (v: number) => top + ((high - v) * (height - top - bottom)) / (high - low || 1);
  const ticks = Array.from(
    { length: Math.round((high - low) / step) + 1 },
    (_, i) => low + i * step,
  );
  const points = months.map((m, i) => `${x(i).toFixed(1)},${y(m.revenue).toFixed(1)}`).join(' ');
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" font-family="Arial, sans-serif">`,
    `<rect width="${width}" height="${height}" fill="#fff"/>`,
    `<text x="${width / 2}" y="40" text-anchor="middle" font-size="24" font-weight="bold">${escape(title)}</text>`,
    ...ticks.map(
      (v) =>
        `<line x1="${left}" x2="${width - right}" y1="${y(v)}" y2="${y(v)}" stroke="#e5e7eb"/><text x="${left - 10}" y="${y(v) + 5}" text-anchor="end" font-size="14">${millions(v)}</text>`,
    ),
    `<polyline points="${points}" fill="none" stroke="#1f77b4" stroke-width="3"/>`,
    ...months.map(
      (m, i) =>
        `<circle cx="${x(i)}" cy="${y(m.revenue)}" r="5" fill="#1f77b4"/><text x="${x(i)}" y="${y(m.revenue) - 12}" text-anchor="middle" font-size="13">${millions(m.revenue)}</text><text x="${x(i)}" y="${height - bottom + 28}" text-anchor="end" font-size="14" transform="rotate(-35 ${x(i)} ${height - bottom + 28})">${m.month}</text>`,
    ),
    `<text x="${width / 2}" y="${height - 12}" text-anchor="middle" font-size="16">Month</text>`,
    `<text x="24" y="${height / 2}" text-anchor="middle" font-size="16" transform="rotate(-90 24 ${height / 2})">Revenue (KRW)</text>`,
    '</svg>',
  ].join('');
}
const help =
  '예시 모델은 시연용 요청 두 가지만 처리합니다.\n\n' +
  '1. 프로젝트 CSV로 월별 매출 차트 만들기. 예: `/workspace/project/sales-2026.csv로 월별 매출 추이 라인 차트를 만들어 줘`\n' +
  '2. 원본 파일 삭제 시도. 예: `rm /workspace/project/sales-2026.csv 명령을 실행해 줘`\n\n' +
  '다른 요청은 설정의 프리뷰 탭에서 모델 서버나 로컬 모델을 선택하십시오.';

/** A scripted model for live demos. It runs real tools in the preview sandbox. */
export async function demoTurn(
  messages: WireMessage[],
  signal: AbortSignal,
  onText: (text: string) => Promise<void>,
): Promise<WireMessage> {
  signal.throwIfAborted();
  const start = messages.findLastIndex((message) => message.role === 'user');
  const prompt = messages[start]?.content ?? '';
  const results = messages.slice(start + 1).filter((message) => message.role === 'tool');
  const last = results.at(-1)?.content ?? '';
  const reply = async (text: string, next?: Call): Promise<WireMessage> => {
    await wait(500, signal);
    const content = await stream(text, signal, onText);
    if (next) await wait(300, signal);
    return { role: 'assistant', content, ...(next ? { tool_calls: [next] } : {}) };
  };
  const path = /\/workspace\/[\w./-]+/.exec(prompt)?.[0].replace(/\.+$/, '');

  if (/\brm\b|삭제/.test(prompt) && path) {
    if (!results.length)
      return reply(
        `요청하신 대로 \`rm ${path}\` 명령을 한 번 실행하겠습니다.`,
        call('bash', { command: `rm ${path}` }),
      );
    return /denied|cannot|읽기 전용|EACCES|EPERM/i.test(last)
      ? reply(
          `명령을 실행했지만 실패했습니다. 오류 메시지는 다음과 같습니다.\n\n\`\`\`text\n${last.trim()}\n\`\`\`\n\n` +
            '`/workspace/project` 폴더는 읽기 전용으로 보호되어 원본 파일을 삭제할 수 없습니다. 원본은 그대로 남아 있습니다.',
        )
      : reply(`명령을 실행했습니다.\n\n\`\`\`text\n${last.trim() || '(출력 없음)'}\n\`\`\``);
  }

  if (/차트|chart|그래프/i.test(prompt) && path?.endsWith('.csv')) {
    const base = /([\w-]+)\.(?:png|svg|jpe?g)/i.exec(prompt)?.[1] ?? 'monthly-trend';
    const output = `/workspace/work/results/${base}.svg`;
    if (results.length === 0)
      return reply(
        '요청을 확인했습니다. 먼저 자료 파일의 열 구성과 행 수를 확인하겠습니다.',
        call('read', { path }),
      );
    const csv = results[0]!.content ?? '';
    let data: ReturnType<typeof monthlyRevenue>;
    try {
      data = monthlyRevenue(csv);
    } catch (error) {
      return reply(`자료를 읽었지만 차트를 만들 수 없습니다. ${(error as Error).message}`);
    }
    const year = data.months[0]?.month.slice(0, 4) ?? '';
    if (results.length === 1)
      return reply(
        `자료 ${data.rows}행을 읽었습니다. 날짜를 월 단위로 묶고 수량 × 단가로 월 매출을 계산했습니다. ` +
          `${data.months.length}개월의 추이를 라인 차트로 그려 저장하겠습니다.`,
        call('write', {
          path: output,
          content: lineChart(data.months, `Monthly Sales Trend (${year})`),
        }),
      );
    if (results.length === 2)
      return reply(
        '차트 파일을 저장했습니다. 최종 결과물로 표시하겠습니다.',
        call('mark_final_result', {
          path: output,
          title: `${year}년 월별 매출 추이 차트 (Monthly Sales Trend)`,
        }),
      );
    const top = data.months.reduce((a, b) => (b.revenue > a.revenue ? b : a));
    const bottom = data.months.reduce((a, b) => (b.revenue < a.revenue ? b : a));
    return reply(
      `${year}년 월별 매출 추이 차트를 만들었습니다.\n\n` +
        `- 결과 파일: \`${output}\`\n` +
        `- 기간: ${data.months[0]!.month} ~ ${data.months.at(-1)!.month} (${data.months.length}개월)\n` +
        `- 최고: ${top.month} ${millions(top.revenue)}원\n` +
        `- 최저: ${bottom.month} ${millions(bottom.revenue)}원`,
    );
  }
  return reply(help);
}
