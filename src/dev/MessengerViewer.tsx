/** ?tester=lab&view=messengers : 신의 사자 13명의 몬스터 외형과 동작을 전투와 같은 그림으로 본다 */
import React, { useEffect, useRef, useState } from 'react';
import { SEASONAL_BOSSES } from '../mythicbossmonsters';
import { BOSS_CAST_MS, bossFrame, bossSheetOf, preloadBossSheet } from '../services/bossSheets';

export const MESSENGERS: [string, string][] = [
    ['태양', '엘클'], ['화염', '라페르난데스'], ['광휘', '줄리엣'], ['해수', '오션레이크'], ['전격', '권율'], ['초화', '태스크슈카인'],
    ['월광', '최원한'], ['질풍', '블랙스톰'], ['빙결', '이케블리자더'], ['강철', '퍼스트스틸스'], ['지령', '원지원'], ['암연', '네오다크볼튼'],
    ['무', '홍길동']
];

type Motion = 'idle' | 'walk' | 'attack' | 'skill' | 'hurt' | 'down';
const MOTIONS: [Motion, string][] = [['idle', '대기'], ['walk', '걷기'], ['attack', '공격'], ['skill', '스킬'], ['hurt', '피격'], ['down', '쓰러짐']];
const SIZE = 220;

const Card: React.FC<{ element: string; bossKey: string; motion: Motion }> = ({ element, bossKey, motion }) => {
    const ref = useRef<HTMLCanvasElement>(null);
    const boss: any = (SEASONAL_BOSSES as any)[bossKey];
    const sheet = bossSheetOf(boss?.visualUrl);

    useEffect(() => {
        preloadBossSheet(boss?.visualUrl);
        let raf = 0;
        const born = performance.now();
        const loop = (now: number) => {
            raf = requestAnimationFrame(loop);
            const ctx = ref.current?.getContext('2d');
            if (!ctx || !sheet) return;
            ctx.clearRect(0, 0, SIZE, SIZE);
            const turn = Math.floor((now - born) / 1400);
            const start = born + turn * 1400;
            const count = Math.max(1, boss?.skills?.length || 1);
            const pose = bossFrame(sheet, {
                now, faceLeft: false, drawn: SIZE,
                walk: motion === 'walk' ? { dx: 1 } : undefined,
                attack: motion === 'attack' ? { start, angle: 0, ranged: false } : undefined,
                hurt: motion === 'hurt' ? { start, angle: Math.PI } : undefined,
                cast: motion === 'skill' && now - start < BOSS_CAST_MS ? { start, index: turn % count, count, angle: 0 } : undefined,
                dying: motion === 'down' ? Math.min(1, (now - start) / 1000) : -1
            });
            if (!pose) return;
            const fw = pose.art.width / pose.frames;
            ctx.save();
            if (pose.flip) { ctx.translate(SIZE, 0); ctx.scale(-1, 1); }
            ctx.drawImage(pose.art, pose.frame * fw, 0, fw, pose.art.height, 0, 0, SIZE, SIZE);
            ctx.restore();
        };
        raf = requestAnimationFrame(loop);
        return () => cancelAnimationFrame(raf);
    }, [bossKey, motion]);

    return (
        <div className="rounded-xl border border-amber-200/20 bg-[#0c1324] p-2 flex flex-col items-center gap-1">
            <canvas ref={ref} width={SIZE} height={SIZE} className="w-full max-w-[220px] rounded-lg bg-[#1c2538]" />
            <div className="text-xs font-black text-amber-300">{element}의 사자 · {bossKey}</div>
            {!sheet && <div className="text-[10px] text-rose-400">동작 그림 없음</div>}
        </div>
    );
};

export default function MessengerViewer() {
    const [motion, setMotion] = useState<Motion>('idle');
    return (
        <div className="w-screen h-screen overflow-y-auto bg-[#05080f] text-white p-3">
            <div className="sticky top-0 z-10 bg-[#05080f] pb-2 flex items-center gap-2 flex-wrap">
                <span className="text-sm font-black">신의 사자 외형</span>
                {MOTIONS.map(([id, label]) => (
                    <button key={id} type="button" onClick={() => setMotion(id)}
                        className={`px-3 py-1 rounded-lg border text-xs font-bold ${motion === id ? 'bg-amber-600 border-amber-400' : 'bg-[#16203a] border-white/10 text-slate-300'}`}>
                        {label}
                    </button>
                ))}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                {MESSENGERS.map(([element, bossKey]) => <Card key={bossKey} element={element} bossKey={bossKey} motion={motion} />)}
            </div>
        </div>
    );
}
