/** 영원의 라이벌 창 맨 위: 라이벌과 결사대가 지금 있는 곳에 모여 서 있는 모습 */
import React, { useMemo, useRef } from 'react';
import { SimpleStudent } from '../../types';
import { resolveEntityRpgSprite } from '../../services/rpgSpriteManifest';
import { drawGlow, drawStageBackdrop, drawStageBubble, drawStagePerson, drawStageText, useStageLoop } from '../../utils/stageCanvasKit';

interface Props {
    rival: SimpleStudent;
    playerName: string;
    /** 지금 플레이어와 같은 도시에 있는지 */
    here: boolean;
}

const RivalPartyStage: React.FC<Props> = ({ rival, playerName, here }) => {
    const boxRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const evil = (rival.rivalData?.infamy || 0) > (rival.rivalData?.goodWill || 0);

    const cast = useMemo(() => {
        const url = (p: any) => resolveEntityRpgSprite(p, undefined, rival.nation).url;
        return {
            rival: url(rival),
            members: (rival.rivalData?.partyMembers || []).slice(0, 4).map(m => ({ name: m.name, url: url({ ...m, nation: rival.nation }) }))
        };
    }, [rival]);
    const quote = useMemo(() => {
        const list = here
            ? [`왔군, ${playerName}.`, '여기서 결판을 내자.', '기다리고 있었다.']
            : evil
                ? ['다음은 어디를 무너뜨릴까.', `${playerName}은 아직 멀었나?`, '힘이 곧 정의다.']
                : [`${playerName}보다 먼저 가야 한다.`, '쉬지 마라. 다음 마을로 간다.', '아직 부족해. 더 강해져야 해.'];
        return list[Math.floor(Math.random() * list.length)];
    }, [here, evil, playerName]);

    useStageLoop(boxRef, canvasRef, (ctx, view, now) => {
        drawStageBackdrop(ctx, view, `scene_${here ? 'mil_plaza' : evil ? 'merc_alley' : 'merc_road'}.webp`);
        const gap = Math.min(330, (view.hw * 2 - 200) / 4.6);
        const slots = [-1, 1, -2, 2];
        cast.members.forEach((m, i) => {
            const x = slots[i] * gap;
            drawStagePerson(ctx, m.url, x, 618, 'down', false, now, { size: 300, lift: Math.abs(Math.sin(now * 0.002 + i * 1.4)) * 5 });
            drawStageText(ctx, x, 660, m.name, { size: 34, color: '#ffe3d6' });
        });
        drawGlow(ctx, 0, 520, 320, now, 1.5, evil ? '226, 72, 60' : '255, 190, 90');
        drawStagePerson(ctx, cast.rival, 0, 648, 'down', false, now, { size: 390 });
        drawStageText(ctx, 0, 704, rival.name, { size: 46, color: '#ffcf5a' });
        drawStageBubble(ctx, view, 0, 282, quote, 42);
    });

    return (
        <div ref={boxRef} className="relative w-full aspect-[5/2] max-h-[34vh] shrink-0 bg-[#1b1714]">
            <canvas ref={canvasRef} className="block absolute inset-0 w-full h-full" aria-label={`${rival.name}과 결사대`} />
        </div>
    );
};

export default RivalPartyStage;
