/**
 * 유년 서당 교실. 훈장이 칠판 앞에서 가르치고, 등록한 아이들은 책상에서 배운다.
 * 아직 등록하지 않은 아이는 책상 없이 서서 구경한다. 아이를 누르면 선택된다.
 */
import React, { useEffect, useMemo, useRef } from 'react';
import { Character } from '../../types';
import { resolveEntityRpgSprite } from '../../services/rpgSpriteManifest';
import { clamp01, drawGlow, drawStageBackdrop, drawStageBar, drawStageBubble, drawStageGlow, drawStagePerson, drawStageText, getStageArt, StageView, useStageLoop } from '../../utils/stageCanvasKit';

export interface AcademyPupil {
    id: string;
    name: string;
    age: number;
    entity: any;
    enrolled: boolean;
    /** 배우는 능력치 이름 */
    stat?: string;
    /** 8시간 수련 진행도 (0~100) */
    percent: number;
}

interface Props {
    character: Character;
    pupils: AcademyPupil[];
    teacher: any | null;
    selectedId?: string;
    /** 방금 한 특별 지도 */
    lesson: { key: number; childId: string; text: string } | null;
    onSelect: (id: string) => void;
}

/** 아이들 자리 [x, y]. 왼쪽과 오른쪽이 가운데 훈장을 바라본다 */
const SEATS: Array<[number, number]> = [[-235, 652], [235, 652], [-375, 592], [375, 592], [-405, 694], [405, 694], [-520, 634], [520, 634]];
export const ACADEMY_SEATS = SEATS.length;

const TEACH: Record<string, string[]> = {
    STR: ['허리를 펴고, 한 번 더!', '힘은 다리에서 나온단다.'],
    DEF: ['버틸 줄 아는 것도 실력이다.', '팔을 올리고, 숨을 고르고.'],
    HP: ['잘 먹고 잘 뛰어야 튼튼해지지.', '교실 세 바퀴, 다 같이 출발!'],
    AGI: ['발끝으로 가볍게!', '눈보다 발이 먼저 움직여야 해.'],
    INT: ['이 문제, 풀어 볼 사람?', '외우지 말고 왜 그런지 생각해 보렴.'],
    WIS: ['마음을 가라앉히고 들어 보렴.', '옛 현자가 말하기를…'],
    CTRL: ['친구의 말을 끝까지 들어 주자.', '차례를 지키는 것도 공부란다.'],
    MP: ['숨을 천천히, 마나를 느껴 봐.', '손끝에 빛을 모아 보자.']
};
const ANSWER = ['저요, 저요!', '아하, 알겠다!', '조금 어려워요…', '한 번 더 해 볼게요!', '재밌다!', '다 썼어요!'];
const NO_TEACHER = ['선생님은 언제 오세요?', '심심해…', '우리끼리 놀까?'];
const WATCHING = ['나도 배우고 싶은데…', '안에서 뭐 하는 거지?'];

const LESSON_MS = 2600;

const ChildAcademyStage: React.FC<Props> = ({ character, pupils, teacher, selectedId, lesson, onSelect }) => {
    const boxRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const lessonAt = useRef(-1e9);
    const hitsRef = useRef<Array<{ id: string; x: number; y: number; r: number }>>([]);
    const viewRef = useRef<StageView | null>(null);
    const loc = character.currentLocation;

    const shown = useMemo(() => [...pupils].sort((a, b) => Number(b.enrolled) - Number(a.enrolled)).slice(0, SEATS.length), [pupils]);
    const urls = useMemo(() => shown.map(p => resolveEntityRpgSprite(p.entity, loc?.region, loc?.nation).url), [shown, loc?.region, loc?.nation]);
    const teacherUrl = useMemo(() => (teacher ? resolveEntityRpgSprite(teacher, loc?.region, loc?.nation).url : ''), [teacher, loc?.region, loc?.nation]);
    const hour = parseInt((character.currentTime || '08:00').split(':')[0], 10) || 0;
    const night = hour >= 22 || hour < 6;

    useEffect(() => {
        if (lesson) lessonAt.current = performance.now();
    }, [lesson]);

    useStageLoop(boxRef, canvasRef, (ctx, view, now) => {
        viewRef.current = view;
        drawStageBackdrop(ctx, view, 'scene_village_school.webp');
        if (night) {
            ctx.save();
            ctx.globalCompositeOperation = 'multiply';
            ctx.fillStyle = 'rgb(84, 92, 150)';
            ctx.fillRect(-view.hw, view.top, view.hw * 2, 720 - view.top);
            ctx.restore();
        }
        [[9, 33.5, 150], [37.2, 36, 130], [62.8, 36, 130], [91, 33.5, 150]].forEach(([x, y, s]) => drawStageGlow(ctx, view, x, y, s, now, night ? 1.3 : 0.6));

        const squeeze = Math.min(1, (view.hw - 62) / 540);
        const lt = now - lessonAt.current;
        const target = lesson && lt < LESSON_MS ? shown.findIndex(p => p.id === lesson.childId) : -1;
        const items: Array<{ y: number; paint: () => void }> = [];
        const desk = getStageArt('city_tiles/interior_props/school_desk.png');

        // 훈장: 칠판 앞을 오가다가, 특별 지도를 하면 그 아이 옆으로 간다
        const pace = Math.sin(now * 0.00042);
        let tx = pace * 96;
        let ty = 588;
        let walking = Math.abs(Math.cos(now * 0.00042)) > 0.45;
        let dir: 'left' | 'right' | 'down' = walking ? (Math.cos(now * 0.00042) > 0 ? 'right' : 'left') : 'down';
        if (target >= 0) {
            const [sx, sy] = SEATS[target];
            const side = sx < 0 ? 1 : -1;
            const go = clamp01(lt / 650) * (1 - clamp01((lt - 2050) / 550));
            tx += (sx * squeeze + side * 92 - tx) * go;
            ty += (sy - 4 - ty) * go;
            walking = lt < 650 || lt > 2050;
            dir = (lt > 2050 ? -side : side) > 0 ? 'left' : 'right';
        }
        if (teacherUrl) items.push({ y: ty, paint: () => drawStagePerson(ctx, teacherUrl, tx, ty, dir, walking, now, { size: 168 }) });

        const hits: typeof hitsRef.current = [];
        shown.forEach((p, i) => {
            const [sx, y] = SEATS[i];
            const x = sx * squeeze;
            const inward = sx < 0 ? 'right' : 'left';
            const size = 100 + Math.max(0, Math.min(12, p.age - 6)) * 3.6;
            const picked = p.id === selectedId;
            const taught = i === target && lt > 600 && lt < 2100;
            const hop = taught ? Math.abs(Math.sin((lt - 600) * 0.009)) * 20 : p.enrolled && teacher && !night ? Math.max(0, Math.sin(now * 0.0016 + i * 2.1)) * 3 : 0;
            hits.push({ id: p.id, x, y: y - size * 0.45, r: size * 0.6 });
            items.push({
                y,
                paint: () => {
                    if (picked) {
                        ctx.strokeStyle = '#ffcf5a';
                        ctx.lineWidth = 4;
                        ctx.beginPath();
                        ctx.ellipse(x, y, size * 0.42, size * 0.14, 0, 0, Math.PI * 2);
                        ctx.stroke();
                    }
                    drawStagePerson(ctx, urls[i], x, y, p.enrolled && (teacher || taught) ? inward : 'down', false, now, { size, lift: hop, alpha: p.enrolled ? 1 : 0.82 });
                    if (p.enrolled && desk) {
                        const w = 104;
                        ctx.save();
                        ctx.translate(x + (sx < 0 ? 46 : -46), y + 14);
                        if (sx > 0) ctx.scale(-1, 1);
                        ctx.drawImage(desk, -w / 2, -w * 0.88, w, w);
                        ctx.restore();
                    }
                    if (taught) drawGlow(ctx, x, y - size * 0.5, 130, now, 1.6, '255, 221, 120');
                }
            });
        });
        hitsRef.current = hits;
        items.sort((a, b) => a.y - b.y).forEach(i => i.paint());

        shown.forEach((p, i) => {
            const [sx, y] = SEATS[i];
            const x = sx * squeeze;
            const size = 100 + Math.max(0, Math.min(12, p.age - 6)) * 3.6;
            drawStageText(ctx, x, y + 22, p.name, { size: 17, color: p.id === selectedId ? '#ffcf5a' : p.enrolled ? '#fff7e6' : '#cfc6b4' });
            if (p.enrolled) drawStageBar(ctx, x, y - size - 12, 74, p.percent / 100, teacher ? '#7ecb5f' : '#9a9388');
        });

        // 번갈아 한마디씩
        if (target >= 0) {
            if (lt < 800) drawStageBubble(ctx, view, tx, ty - 172, '자, 천천히 같이 해 보자.');
            if (lt > 800) drawStageText(ctx, SEATS[target][0] * squeeze, SEATS[target][1] - 178 - clamp01((lt - 800) / 1800) * 40, lesson!.text, { size: 36, color: '#ffe27a', alpha: 1 - clamp01((lt - 2100) / 500) });
        } else if (shown.length && now % 3400 < 2500) {
            const turn = Math.floor(now / 3400);
            const enrolled = shown.map((p, i) => ({ p, i })).filter(e => e.p.enrolled);
            const speak = (i: number, text: string) => drawStageBubble(ctx, view, SEATS[i][0] * squeeze, SEATS[i][1] - 168, text, 19);
            if (night) {
                shown.forEach((p, i) => drawStageText(ctx, SEATS[i][0] * squeeze + 34, SEATS[i][1] - 120 - ((now / 30 + i * 20) % 34), 'Z z', { size: 20, color: '#dfe8ff' }));
            } else if (!teacher) {
                speak(turn % shown.length, NO_TEACHER[turn % NO_TEACHER.length]);
            } else if (!enrolled.length) {
                speak(turn % shown.length, WATCHING[turn % WATCHING.length]);
            } else if (turn % 2 === 0) {
                const lines = TEACH[enrolled[(turn / 2) % enrolled.length].p.stat || 'INT'] || TEACH.INT;
                drawStageBubble(ctx, view, tx, ty - 172, lines[(turn / 2) % lines.length]);
            } else {
                speak(enrolled[((turn - 1) / 2) % enrolled.length].i, ANSWER[turn % ANSWER.length]);
            }
        }
    });

    const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
        const view = viewRef.current;
        const rect = e.currentTarget.getBoundingClientRect();
        if (!view) return;
        const s = (view.hw * 2) / rect.width;
        const x = (e.clientX - rect.left) * s - view.hw;
        const y = (e.clientY - rect.top) * s + view.top;
        const hit = hitsRef.current
            .map(h => ({ id: h.id, d: Math.hypot(h.x - x, h.y - y) / h.r }))
            .filter(h => h.d < 1.15)
            .sort((a, b) => a.d - b.d)[0];
        if (hit) onSelect(hit.id);
    };

    return (
        <div ref={boxRef} className="absolute inset-0">
            <canvas ref={canvasRef} onClick={handleClick} className="block w-full h-full cursor-pointer" aria-label="유년 서당 교실" />
        </div>
    );
};

export default ChildAcademyStage;
