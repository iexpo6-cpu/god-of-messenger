/**
 * 몬스터 그림을 도트 NPC와 어울리게 다듬은 사본: 칸마다 어두운 외곽선을 두르고 조금 밝게 한다.
 * 사실적인 몬스터와 굵은 선의 SD 인물이 한 화면에 설 때 생기는 이질감을 줄인다. 그림마다 한 번만 만든다.
 * (의존하는 모듈이 없어 어디서든 불러 쓸 수 있다)
 */
const harmonized = new WeakMap<HTMLImageElement, HTMLCanvasElement>();

export const harmonizeMonsterStrip = (img: HTMLImageElement, frames = 12): HTMLImageElement | HTMLCanvasElement => {
    const hit = harmonized.get(img);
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
        const r = Math.max(2, Math.round(h / 56));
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
        harmonized.set(img, out);
        return out;
    } catch {
        return img;
    }
};
