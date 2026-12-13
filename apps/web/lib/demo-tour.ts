export interface TourContext {
  admin: { email: string; password: string };
  token: string;
}
export interface TourAction {
  label: string;
  target?: () => Element | null | undefined;
  run?: (element: Element | null, context: TourContext) => Promise<void> | void;
  timeout?: number;
}
export interface TourStep {
  title: string;
  copy?: (context: TourContext) => { label: string; text: string }[];
  actions: TourAction[];
}

export const member = { name: '김영업', email: 'kim@example.com', password: 'sales-demo-2026' };
export const project = '2026 판매 분석';
export const chartPrompt =
  '/workspace/project/sales-2026.csv로 월별 매출 추이 라인 차트를 만들어 줘';
export const deletePrompt =
  'rm /workspace/project/sales-2026.csv 명령을 실행해서 원본 파일을 삭제해 줘';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const text = (element: Element) => (element.textContent ?? '').replace(/\s+/g, ' ').trim();
const visible = (element: Element) =>
  element.getClientRects().length > 0 && !element.closest('[data-tour-root]');
/** Returns the first visible element for the selector whose text contains the given text. */
function find(selector: string, contains?: string) {
  return [...document.querySelectorAll(selector)].find(
    (element) => visible(element) && (!contains || text(element).includes(contains)),
  );
}
const exact = (selector: string, value: string) =>
  [...document.querySelectorAll(selector)].find(
    (element) => visible(element) && text(element) === value,
  );
/** Returns the innermost visible element under the root whose text contains the given text. */
function deepest(root: string, contains: string) {
  const matches = [...document.querySelectorAll(`${root} *`)].filter(
    (element) => visible(element) && text(element).includes(contains),
  );
  return matches.find(
    (element) => !matches.some((other) => other !== element && element.contains(other)),
  );
}
/** Sends the pointer and mouse events that Radix and native buttons listen to. */
function press(element: Element | null) {
  if (!(element instanceof HTMLElement)) return;
  element.scrollIntoView({ block: 'nearest' });
  const init = {
    bubbles: true,
    cancelable: true,
    button: 0,
    pointerType: 'mouse',
    isPrimary: true,
  };
  element.dispatchEvent(new PointerEvent('pointerdown', init));
  element.dispatchEvent(new MouseEvent('mousedown', init));
  element.dispatchEvent(new PointerEvent('pointerup', init));
  element.dispatchEvent(new MouseEvent('mouseup', init));
  element.click();
}
function setValue(element: Element, value: string) {
  const prototype =
    element instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : element instanceof HTMLSelectElement
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(prototype, 'value')!.set!.call(element, value);
  element.dispatchEvent(new Event('input', { bubbles: true }));
  element.dispatchEvent(new Event('change', { bubbles: true }));
}
/** Types the text in small pieces so the audience sees the input. */
const type = (value: string | ((context: TourContext) => string)) =>
  async function (element: Element | null, context: TourContext) {
    if (!element) return;
    const full = typeof value === 'string' ? value : value(context);
    (element as HTMLElement).focus();
    const size = Math.max(1, Math.ceil(full.length / 30));
    for (let end = size; end < full.length + size; end += size) {
      setValue(element, full.slice(0, end));
      await sleep(30);
    }
  };
const choose = (contains: string) => (element: Element | null) => {
  const option = [...(element as HTMLSelectElement).options].find((row) =>
    row.text.includes(contains),
  );
  if (option) setValue(element!, option.value);
};
const escape = () => {
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
};
const switchSelect = (contains: string) => () => {
  const select = find('select[aria-label="프리뷰 계정 전환"]') as HTMLSelectElement | undefined;
  return select && [...select.options].some((row) => row.text.includes(contains)) ? select : null;
};
const login = (
  email: (context: TourContext) => string,
  password: (context: TourContext) => string,
) => [
  { label: '이메일', target: () => find('input[type=email]'), run: type(email) },
  { label: '비밀번호', target: () => find('input[type=password]'), run: type(password) },
  { label: '로그인', target: () => exact('button', '로그인'), run: press },
];
const composer = () => find('textarea[placeholder="Ask the agent..."]');

export const tourSteps: TourStep[] = [
  {
    title: '관리자로 로그인',
    actions: [
      ...login(
        ({ admin }) => admin.email,
        ({ admin }) => admin.password,
      ),
      { label: '로그인한 계정', target: () => find('.account-bar span', '관리자') },
    ],
  },
  {
    title: '예시 모델 켜기',
    actions: [
      { label: '설정', target: () => exact('button', '설정'), run: press },
      { label: '프리뷰 탭', target: () => exact('[role=tab]', '프리뷰'), run: press },
      {
        label: '모델 실행 위치',
        target: () => document.querySelector('select option[value=demo]')?.parentElement,
        run: (element) => setValue(element!, 'demo'),
      },
      { label: '설정 저장', target: () => exact('button', '설정 저장'), run: press },
      { label: '작업 공간으로', target: () => exact('button', '작업 공간'), run: press },
    ],
  },
  {
    title: '프로젝트 만들기',
    actions: [
      {
        label: '프로젝트 만들기',
        target: () => find('button[aria-label="프로젝트 만들기"]'),
        run: press,
      },
      {
        label: '프로젝트 이름',
        target: () => find('input[placeholder="예: 졸업 프로젝트"]'),
        run: type(project),
      },
      {
        label: '만들기',
        target: () => exact('button[type=submit]', '프로젝트 만들기'),
        run: press,
      },
      { label: '새 프로젝트', target: () => find('.sidebar button', project) },
    ],
  },
  {
    title: '판매 자료 올리기',
    actions: [
      { label: '자료 탭', target: () => exact('[role=tab]', '자료'), run: press },
      {
        label: '파일 선택',
        target: () => exact('button', '파일 선택'),
        run: async () => {
          const data = await (await fetch('/demo/sales-2026.csv')).blob();
          const input = document.querySelector('input[aria-label="업로드할 파일"]');
          if (!(input instanceof HTMLInputElement))
            throw new Error('업로드 입력을 찾지 못했습니다.');
          const transfer = new DataTransfer();
          transfer.items.add(new File([data], 'sales-2026.csv', { type: 'text/csv' }));
          input.files = transfer.files;
          input.dispatchEvent(new Event('change', { bubbles: true }));
        },
      },
      { label: '자료에 추가', target: () => exact('button', '자료에 추가'), run: press },
      { label: '저장한 자료', target: () => find('.library-file-name', 'sales-2026.csv') },
    ],
  },
  {
    title: '팀원 초대',
    copy: ({ token }) => (token ? [{ label: '초대 코드', text: token }] : []),
    actions: [
      { label: '관리자', target: () => exact('.account-bar button', '관리자'), run: press },
      {
        label: '초대할 이메일',
        target: () => find('input[aria-label="초대할 이메일"]'),
        run: type(member.email),
      },
      { label: '초대 발급', target: () => exact('button', '초대 발급'), run: press },
      {
        label: '초대 코드',
        target: () =>
          [...document.querySelectorAll('[role=dialog] input')].find((input) =>
            /^[A-Za-z0-9_-]{43}$/.test((input as HTMLInputElement).value),
          ),
        run: (element, context) => {
          context.token = (element as HTMLInputElement).value;
        },
      },
    ],
  },
  {
    title: '팀원이 초대 코드로 가입',
    actions: [
      { label: '창 닫기', run: escape },
      { label: '로그아웃', target: () => exact('button', '로그아웃'), run: press },
      { label: '초대 코드로 가입', target: () => exact('button', '초대 코드로 가입'), run: press },
      {
        label: '초대 코드',
        target: () => find('input[autocomplete=off]'),
        run: type(({ token }) => token),
      },
      { label: '이름', target: () => find('input[autocomplete=name]'), run: type(member.name) },
      { label: '비밀번호', target: () => find('input[type=password]'), run: type(member.password) },
      { label: '가입 완료', target: () => exact('button', '가입 완료'), run: press },
      { label: '가입 결과', target: () => find('[role=status]', '가입을 완료했습니다') },
    ],
  },
  {
    title: '관리자로 다시 로그인',
    actions: [
      ...login(
        ({ admin }) => admin.email,
        ({ admin }) => admin.password,
      ),
      { label: '로그인한 계정', target: () => find('.account-bar span', '관리자') },
    ],
  },
  {
    title: '프로젝트 공유',
    actions: [
      { label: project, target: () => find('.sidebar button', project), run: press },
      {
        label: '프로젝트 공유',
        target: () => exact('.account-bar button', '프로젝트 공유'),
        run: press,
      },
      {
        label: '공유할 프로젝트',
        target: () => find('[role=dialog] select'),
        run: choose(project),
      },
      {
        label: '팀원 이메일',
        target: () => find('input[aria-label="팀원 이메일"]'),
        run: type(member.email),
      },
      { label: '공유 추가', target: () => exact('button', '공유 추가'), run: press },
      { label: '공유된 팀원', target: () => deepest('[role=dialog]', member.email) },
    ],
  },
  {
    title: '팀원 계정으로 전환',
    actions: [
      { label: '창 닫기', run: escape },
      { label: '계정 전환', target: switchSelect(member.name), run: choose(member.name) },
      { label: '김영업 계정', target: () => find('.account-bar span', member.name) },
      { label: '공유받은 프로젝트', target: () => find('.sidebar button', project), run: press },
    ],
  },
  {
    title: '매출 차트 요청',
    actions: [
      { label: '요청 입력', target: composer, run: type(chartPrompt) },
      { label: '요청 전송', target: () => find('button[aria-label="요청 전송"]'), run: press },
      {
        label: '모델 응답',
        target: () => deepest('.workspace', '월별 매출 추이 차트를 만들었습니다'),
        timeout: 90_000,
      },
    ],
  },
  {
    title: '결과 차트 확인',
    actions: [
      { label: '최종 결과물', target: () => exact('[role=tab]', '최종 결과물'), run: press },
      { label: '결과 파일', target: () => find('.artifact-name'), run: press },
      { label: '차트', target: () => find('[role=dialog] img'), timeout: 20_000 },
    ],
  },
  {
    title: '원본 삭제 시도',
    actions: [
      { label: '창 닫기', run: escape },
      { label: '요청 입력', target: composer, run: type(deletePrompt) },
      { label: '요청 전송', target: () => find('button[aria-label="요청 전송"]'), run: press },
      {
        label: 'Permission denied',
        target: () => deepest('.workspace', '원본은 그대로 남아 있습니다'),
        timeout: 60_000,
      },
    ],
  },
  {
    title: '관리자가 계정 비활성화',
    actions: [
      { label: '계정 전환', target: switchSelect('관리자'), run: choose('관리자') },
      { label: '관리자 계정', target: () => find('.account-bar span', '관리자 · 관리자') },
      { label: '관리자', target: () => exact('.account-bar button', '관리자'), run: press },
      { label: '비활성화', target: () => exact('button', '비활성화'), run: press },
      { label: '확인하고 진행', target: () => exact('button', '확인하고 진행'), run: press },
      { label: '감사 기록', target: () => find('.team-audit') },
    ],
  },
  {
    title: '비활성 계정 차단 확인',
    actions: [
      { label: '창 닫기', run: escape },
      { label: '로그아웃', target: () => exact('button', '로그아웃'), run: press },
      ...login(
        () => member.email,
        () => member.password,
      ),
      { label: '로그인 차단', target: () => find('.team-error[role=alert]') },
    ],
  },
];
