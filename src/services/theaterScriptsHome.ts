/**
 * TheaterScene 대본: 나의 집 · 기지 숙소에서 함께 보내는 시간.
 * 이미 정해진 결과를 보여 주기만 하고, 게임 수치는 다루지 않는다.
 * 잠자리 제안은 성인끼리만, 인사 · 소등 · 아침으로 끝나는 휴식 장면이다.
 */
import type { Character } from '../types';
import type { TheaterActor, TheaterPaint, TheaterProp, TheaterScript } from '../components/stage/TheaterScene';
import { drawGlow } from '../utils/stageCanvasKit';
import { areBothAdults, isAdult } from './romanceEthicsService';
import { being, hereArt, hero, motes, pick } from './theaterScripts';
import { findPerson } from './theaterScriptsLife';
import { petals } from './theaterScriptsWorld';

export type HomeAct = 'talk' | 'date' | 'party' | 'strategy' | 'chore' | 'sleep' | 'chat' | 'gift';

export type HomeTheaterRequest = {
    kind: 'home';
    act: HomeAct;
    partnerId: string;
    /** chat: 주인공이 건넨 말머리와 상대의 대답 */
    topic?: string;
    reply?: string;
    /** gift: 건넨 물건 이름 */
    item?: string;
};

const INTERIOR = 'city_tiles/interior_props/';
const ROOM = 'scene_dorm_room.webp';
const prop = (name: string, x: number, y: number, w: number, glow?: string): TheaterProp => ({ path: `${INTERIOR}${name}.png`, x, y, w, glow });
const hearth = (p: TheaterPaint, x: number) => drawGlow(p.ctx, x, 560, 130, p.now, 1.4, '255, 160, 70');

/** 두 사람 사이에서 천천히 떠오르는 하트 */
const hearts = (p: TheaterPaint, n: number) => {
    const { ctx, now } = p;
    ctx.save();
    ctx.textAlign = 'center';
    for (let i = 0; i < n; i++) {
        const q = (now * 0.00016 + i / n) % 1;
        const x = Math.sin(i * 2.4 + now * 0.0011) * (50 + (i % 5) * 34) * p.s;
        ctx.globalAlpha = Math.sin(q * Math.PI) * 0.9;
        ctx.font = `${22 + (i % 3) * 9}px sans-serif`;
        ctx.fillStyle = i % 2 ? '#ff7fa4' : '#ffb3c6';
        ctx.fillText('♥', x, 560 - q * 320);
    }
    ctx.restore();
};

export const buildHomeTheater = (c: Character, r: HomeTheaterRequest): TheaterScript => {
    const mate: any = findPerson(c, r.partnerId);
    const year = Number((c.currentDate || '').slice(0, 4)) || undefined;
    const me = (x: number, extra: Partial<TheaterActor> = {}) => hero(c, { x, y: 680, dir: x < 0 ? 'right' : 'left', ...extra }, 214);
    const you = (x: number, extra: Partial<TheaterActor> = {}) =>
        being(c, 'mate', mate, { x, y: 680, dir: x < 0 ? 'right' : 'left', nameColor: '#ffe0b0', ...extra }, 210);
    const base = { sub: `${mate?.name || '동료'}와(과) 함께`, bg: ROOM, captionY: 200 };
    const talk = (): TheaterScript => ({
        ...base,
        title: '진솔한 대화',
        props: [prop('house_tea_table', 0, 665, 190), prop('house_fireplace', 360, 610, 210)],
        actors: [me(-170), you(170)],
        beats: [
            { who: 'me', text: '오늘은 어땠어?', ms: 2200 },
            { who: 'mate', text: pick(['별일 아닌데, 들어 줄래?', '좋은 하루였어. 너는?', '이렇게 이야기하니까 마음이 편해.']), ms: 2800 },
            { who: 'me', text: '천천히 얘기해. 시간은 많으니까.', ms: 2400 },
            { caption: '편안한 시간을 보냈습니다', ms: 2600 }
        ],
        paintBack: p => hearth(p, 360 * p.s)
    });

    switch (r.act) {
        case 'talk':
            return talk();
        case 'date': {
            // 연인 분위기는 두 사람 모두 성인일 때만. 아니면 평범한 나들이
            const sweet = areBothAdults(c, mate, year);
            return {
                ...base,
                title: sweet ? '데이트' : '나들이',
                bg: hereArt(c),
                ground: true,
                actors: [me(-420), you(-300, { dir: 'right' })],
                beats: [
                    { ms: 2000, moveMs: 1900, move: { me: { x: -90 }, mate: { x: 50 } } },
                    { who: 'mate', text: pick(['저기 좀 봐! 같이 가 보자.', '오늘 나오길 잘했다.']), ms: 2600, move: { mate: { dir: 'left' } } },
                    { who: 'me', text: pick(['또 오자.', '네가 좋아하니까 나도 좋네.']), ms: 2400 },
                    { caption: '즐거운 하루였습니다', flash: true, ms: 3000 }
                ],
                paintFront: p => (sweet ? petals(p, 22) : motes(p, 0, 660, 380 * p.s, 420, 18, '#ffe7a8'))
            };
        }
        case 'party': {
            const guests = [...(c.companions || []), ...(c.inactiveCompanions || [])]
                .filter((g: any) => g.id !== r.partnerId)
                .slice(0, 3);
            const spots = [-360, 360, -250];
            const actors = guests.map((g: any, i) => being(c, `g${i}`, g, { x: spots[i], y: 650, dir: spots[i] < 0 ? 'right' : 'left' }, 188));
            return {
                ...base,
                title: '홈파티',
                props: [prop('house_fireplace', 0, 570, 200), prop('house_dining_table', 0, 700, 330)],
                actors: [...actors, me(-235, { y: 690 }), you(235, { y: 690 })],
                beats: [
                    { who: 'me', text: '자, 다들 많이 먹어!', ms: 2400 },
                    { who: 'mate', text: pick(['우와, 이걸 다 준비한 거야?', '냄새부터 끝내준다!']), ms: 2600, move: { me: { lift: 0 } } },
                    { who: guests.length ? 'g0' : 'mate', text: pick(['건배! 다음에도 또 모이자.', '오늘은 웃음이 끊이질 않네.']), ms: 2600, shake: true },
                    { caption: '집안 가득 웃음꽃이 피었습니다', flash: true, ms: 3200 }
                ],
                paintBack: p => hearth(p, 0),
                paintFront: p => (p.beat >= 2 ? petals(p, 30) : undefined)
            };
        }
        case 'strategy':
            return {
                ...base,
                title: '영지 경영 담소',
                bg: 'scene_old_library.webp',
                props: [prop('house_tea_table', 0, 665, 200)],
                actors: [me(-170), you(170)],
                beats: [
                    { who: 'me', text: '요즘 영지 사정은 어떤 것 같아?', ms: 2600 },
                    { who: 'mate', text: pick(['창고와 성벽부터 살피는 게 좋겠어.', '사람들 표정이 한결 밝아졌어.']), ms: 2800 },
                    { who: 'me', text: '좋아, 그렇게 해 보자.', ms: 2200 },
                    { caption: '신뢰가 깊어졌습니다', ms: 2600 }
                ]
            };
        case 'chore':
            return {
                ...base,
                title: '대청소',
                props: [prop('crate', -370, 680, 110), prop('house_wardrobe', 370, 640, 170)],
                actors: [
                    me(-160, { act: (b, t) => (b < 3 ? { x: Math.sin(t * 0.004) * 60, walk: true } : null) }),
                    you(160, { act: (b, t) => (b < 3 ? { x: Math.sin(t * 0.004 + 2) * 60, walk: true } : null) })
                ],
                beats: [
                    { who: 'me', text: '오늘은 구석까지 싹 치우자!', ms: 2400 },
                    { who: 'mate', text: pick(['먼지가 이만큼이나 쌓였었네.', '그쪽 좀 잡아 줄래?']), ms: 2600 },
                    { who: 'me', text: '둘이 하니까 금방이네.', ms: 2200 },
                    { caption: '집이 반짝반짝해졌습니다', flash: true, ms: 3000 }
                ],
                paintFront: p => motes(p, 0, 660, 420 * p.s, 420, p.beat >= 3 ? 36 : 14, p.beat >= 3 ? '#ffffff' : '#c9b79a')
            };
        case 'sleep': {
            if (!isAdult(c, year) || !areBothAdults(c, mate, year)) return talk();
            // 가까이 다가서고 마음을 전한 뒤 불이 꺼지는 데까지만 보여 준다
            return {
                ...base,
                title: '사랑이 깊어지는 밤',
                props: [prop('house_bed_king', 0, 630, 300), prop('house_fireplace', 370, 610, 190)],
                actors: [me(-250), you(250)],
                beats: [
                    { who: 'me', text: '오늘 밤은… 곁에 있어 줄래?', ms: 2600, moveMs: 1300, move: { me: { x: -130 }, mate: { x: 130 } } },
                    { who: 'mate', text: pick(['…나도 그 말 기다렸어.', '응. 오늘은 떨어지기 싫어.']), ms: 2600 },
                    { who: 'me', text: '사랑해.', ms: 2400, moveMs: 1200, move: { me: { x: -48 }, mate: { x: 48 } } },
                    { who: 'mate', text: pick(['나도… 정말 많이 사랑해.', '나도 사랑해. 언제까지나.']), ms: 2800, moveMs: 600, move: { mate: { x: 40, lift: 8 } } },
                    { caption: '♥ 서로의 온기 속에서 밤이 깊어 갑니다', ms: 4200, moveMs: 1600, move: { me: { alpha: 0 }, mate: { alpha: 0, lift: 0 } } },
                    { who: 'mate', text: pick(['좋은 아침… 어젯밤, 정말 행복했어.', '조금만 더 이대로 있자.']), flash: true, ms: 3200, move: { me: { alpha: 1 }, mate: { alpha: 1 } } },
                    { caption: '마음이 한층 더 가까워졌습니다', ms: 3000 }
                ],
                paintBack: p => {
                    hearth(p, 370 * p.s);
                    if (p.beat >= 2 && p.beat < 5) drawGlow(p.ctx, 0, 560, 290, p.now, 1.3, '255, 120, 150');
                },
                paintFront: p => {
                    if (p.beat === 4) {
                        // 촛불만 남은 장밋빛 어둠
                        p.ctx.fillStyle = `rgba(38, 6, 34, ${Math.min(1, p.t / 1500) * 0.74})`;
                        p.ctx.fillRect(-p.view.hw, p.view.top - 120, p.view.hw * 2, 960 - p.view.top);
                        drawGlow(p.ctx, 0, 520, 260, p.now, 1.6, '255, 130, 120');
                        petals(p, 26);
                    }
                    if (p.beat >= 2) hearts(p, p.beat === 4 ? 16 : 8);
                }
            };
        }
        case 'chat':
            return {
                ...base,
                title: '대화',
                props: [prop('house_sofa', 0, 640, 230)],
                actors: [me(-170), you(170)],
                beats: [
                    { who: 'me', text: r.topic || '잠깐 이야기할까?', ms: 2400 },
                    { who: 'mate', text: r.reply || '응, 좋아.', ms: Math.min(7000, 2000 + (r.reply?.length || 0) * 70) }
                ]
            };
        case 'gift':
            return {
                ...base,
                title: '선물',
                actors: [me(-200), you(170)],
                beats: [
                    { who: 'me', text: `이거 받아. '${r.item}'이야.`, ms: 2400, moveMs: 800, move: { me: { x: -100 } } },
                    { who: 'mate', text: '정말 고마워!', ms: 2600, flash: true, moveMs: 400, move: { mate: { lift: 16 } } },
                    { caption: `🎁 ${r.item}`, ms: 2400, moveMs: 400, move: { mate: { lift: 0 } } }
                ],
                paintFront: p => (p.beat >= 1 ? motes(p, 100 * p.s, 660, 180 * p.s, 320, 20, '#ffd6e4') : undefined)
            };
    }
};
