/**
 * 스프라이트 얼굴 초상화: 쯔꾸르 스프라이트 시트(3열 × 4행)의 정면 서 있는 칸에서
 * 머리~상반신을 잘라 작은 초상화 이미지(data URL)로 만든다.
 *
 * 학생처럼 일반 초상화 묶음(나이 구분 없음)으로는 나이에 맞는 얼굴을 고를 수 없는 인물에게,
 * 맵을 걸어 다니는 그 인물의 모습을 그대로 초상화로 쓰기 위해 사용한다.
 */
import { DIRECTION_ROW_MAP, loadRpgSpriteImage } from './rpgSpriteManifest';

/** 저장 데이터에 들어가므로 작게 만든다 (64×64, 단색 배경이라 PNG가 몇 KB 수준) */
const PORTRAIT_SIZE = 64;
const PORTRAIT_BG = '#1e293b';

const portraitCache = new Map<string, string>();
const pending = new Map<string, Promise<string | null>>();

/** 이 주소가 스프라이트 얼굴 초상화(data URL)인지 */
export const isSpriteFacePortrait = (url?: string | null): boolean =>
    typeof url === 'string' && url.startsWith('data:image/png') && url.length < 40000;

/** 이미 만들어 둔 초상화가 있으면 바로 돌려준다 */
export const getCachedSpriteFacePortrait = (spriteUrl: string): string | null => portraitCache.get(spriteUrl) || null;

/** 스프라이트 시트에서 정면 얼굴 초상화를 만든다. 실패하면 null */
export const makeSpriteFacePortrait = (spriteUrl: string): Promise<string | null> => {
    if (!spriteUrl) return Promise.resolve(null);
    const cached = portraitCache.get(spriteUrl);
    if (cached) return Promise.resolve(cached);
    const existing = pending.get(spriteUrl);
    if (existing) return existing;

    const p = loadRpgSpriteImage(spriteUrl).then(img => {
        pending.delete(spriteUrl);
        if (!img || !img.width || !img.height) return null;
        try {
            const fw = img.width / 3;
            const fh = img.height / 4;
            // 정면(아래 방향) 행의 가운데(서 있는) 칸
            const fx = fw * 1;
            const fy = fh * (DIRECTION_ROW_MAP.down ?? 0);
            // 칸의 가로 가운데 절반, 위쪽에서 살짝 내려온 정사각형 = 머리~어깨
            const side = Math.min(fw * 0.62, fh * 0.62);
            const sx = fx + (fw - side) / 2;
            const sy = fy + fh * 0.04;

            const canvas = document.createElement('canvas');
            canvas.width = PORTRAIT_SIZE;
            canvas.height = PORTRAIT_SIZE;
            const ctx = canvas.getContext('2d');
            if (!ctx) return null;
            ctx.imageSmoothingEnabled = false;
            ctx.fillStyle = PORTRAIT_BG;
            ctx.fillRect(0, 0, PORTRAIT_SIZE, PORTRAIT_SIZE);
            ctx.drawImage(img, sx, sy, side, side, 0, 0, PORTRAIT_SIZE, PORTRAIT_SIZE);
            const dataUrl = canvas.toDataURL('image/png');
            portraitCache.set(spriteUrl, dataUrl);
            return dataUrl;
        } catch {
            // 다른 출처 이미지라 캔버스가 막힌 경우 등
            return null;
        }
    });
    pending.set(spriteUrl, p);
    return p;
};
