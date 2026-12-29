/**
 * 몬스터 그림을 도트 NPC와 어울리게 다듬은 사본: 칸마다 어두운 외곽선을 두르고 조금 밝게 한다.
 * 사실적인 몬스터와 굵은 선의 SD 인물이 한 화면에 설 때 생기는 이질감을 줄인다. 그림마다 한 번만 만든다.
 * (의존하는 모듈이 없어 어디서든 불러 쓸 수 있다)
 */
// 외곽선 두께(원본 px)마다 사본을 따로 둔다
const harmonized = new WeakMap<HTMLImageElement | HTMLCanvasElement, Map<number, HTMLCanvasElement>>();

/** 화면에 보이는 외곽선 두께. 보통 몸집은 0.5px이고 크게 그릴수록 가늘어진다 (맵을 확대하면 함께 굵어져 얇게 둔다) */
const outlineOnScreen = (drawn: number) => 0.5 * Math.pow(Math.min(1, 90 / drawn), 0.3);

export const harmonizeMonsterStrip = (img: HTMLImageElement | HTMLCanvasElement, frames = 12, drawn = 90): HTMLImageElement | HTMLCanvasElement => {
    // 원본 칸(높이 h)을 drawn 크기로 그릴 때 화면에서 원하는 두께가 되는 값. 0.25px 단위로 묶어 사본 수를 줄인다
    const r = Math.max(0.25, Math.round((outlineOnScreen(drawn) * img.height / drawn) * 4) / 4);
    let made = harmonized.get(img);
    const hit = made?.get(r);
    if (hit) return hit;
    try {
        const w = img.width;
        const h = img.height;
        const fw = w / frames;
        const make = () => {
            const c = document.createElement('canvas');
            c.width = w;
            c.height = h;
            return c;
        };
        const sil = make();
        const sctx = sil.getContext('2d')!;
        sctx.drawImage(img, 0, 0);
        sctx.globalCompositeOperation = 'source-in';
        sctx.fillStyle = '#0a0e1a';
        sctx.fillRect(0, 0, w, h);
        const out = make();
        const octx = out.getContext('2d')!;
        for (let f = 0; f < frames; f++) {
            octx.save();
            octx.beginPath();
            octx.rect(f * fw, 0, fw, h);
            octx.clip();
            for (const k of [r, r / 2]) {
                for (let a = 0; a < 8; a++) {
                    octx.drawImage(sil, Math.cos((a * Math.PI) / 4) * k, Math.sin((a * Math.PI) / 4) * k);
                }
            }
            octx.restore();
        }
        // 어두운 몬스터 그림을 도트 인물 쪽 밝기에 가깝게 (filter를 못 쓰는 브라우저는 외곽선만)
        if ('filter' in octx) octx.filter = 'brightness(1.1) saturate(1.08) contrast(1.04)';
        octx.drawImage(img, 0, 0);
        octx.filter = 'none';
        if (!made) harmonized.set(img, made = new Map());
        made.set(r, out);
        return out;
    } catch {
        return img;
    }
};
