/**
 * 개발자 도구(DevTools) 접근 제어.
 *
 * - `npm run dev`(개발 서버)에서는 항상 허용.
 * - 배포 빌드에서는 기본 차단. 필요하면 .env에 아래를 넣고 빌드한다.
 *     VITE_ENABLE_DEV_TOOLS=true
 *     VITE_DEV_PASSWORD=원하는비밀번호
 *   (클라이언트 코드에 들어가는 값이므로 진짜 비밀은 아님. 일반 유저가 우연히 여는 것만 막는 용도)
 */
const env = (import.meta as any).env ?? {};

export const isDevToolsAllowed = (): boolean =>
    Boolean(env.DEV) || env.VITE_ENABLE_DEV_TOOLS === 'true';

export const checkDevPassword = (password: string): boolean => {
    if (!isDevToolsAllowed()) return false;
    const expected = (env.VITE_DEV_PASSWORD as string | undefined)?.trim();
    // 개발 서버에서 비밀번호를 따로 정하지 않았으면 아무 값이나 통과
    if (!expected) return Boolean(env.DEV);
    return password.trim() === expected;
};
