import React, { useMemo, useState } from 'react';
import { CheckCircle, Compass, Eye, FileText, Flag, Hammer, Loader2, Moon, Package, RefreshCw, Shield, ShieldAlert, Skull, Target, Truck, VenetianMask, X } from 'lucide-react';
import { Quest } from '../types';
import { WORLD_GEOGRAPHY } from '../constants';
import { splitTitle } from './MercenaryQuestBoard';

const ASSET_BASE = `${(import.meta as any).env?.BASE_URL || './'}assets/visuals/`;

// ── 작전 분류 ──────────────────────────────────────────────
const MISSION_ICONS: Partial<Record<string, typeof Shield>> = {
    Subjugation: Skull, MilitaryPatrol: Compass, MilitaryDefense: Shield, MilitaryEscort: Truck, MilitarySupply: Package,
    MilitaryRecon: Eye, MilitaryInfiltration: VenetianMask, MilitaryRegionalDefense: ShieldAlert, MilitaryDiplomaticEscort: Truck,
    MilitaryDungeonSearch: Compass, MilitaryAttackShare: Target, MilitaryWallRepair: Hammer, MilitaryNightPatrol: Moon
};
/** 적과 싸우는 작전은 빨간 마름모, 아군 지원 작전은 파란 사각형 (군사 지도 부호) */
const HOSTILE_TYPES = ['Subjugation', 'MilitaryInfiltration', 'MilitaryAttackShare', 'MilitaryRegionalDefense'];
const isHostile = (m: Quest) => HOSTILE_TYPES.includes(m.type);

const getDanger = (danger: string): { level: number; label: string } => {
    switch (danger) {
        case 'Extreme': return { level: 4, label: '최고 위험' };
        case 'High': case 'Hard': return { level: 3, label: '위험' };
        case 'Mid': case 'Normal': return { level: 2, label: '보통' };
        default: return { level: 1, label: '안전' };
    }
};

const getArea = (m: Quest, fallback: string): string => {
    const nation = m.destination?.nation || m.location?.nation || m.targetNation;
    const city = m.destination?.city || m.location?.city || m.targetCity;
    return [nation, city].filter(Boolean).join(' ') || fallback;
};

const Symbol: React.FC<{ mission: Quest; size: number; isActive?: boolean; isSelected?: boolean }> = ({ mission, size, isActive, isSelected }) => {
    const Icon = MISSION_ICONS[mission.type] || FileText;
    const hostile = isHostile(mission);
    const fill = hostile ? '#b3261e' : '#1f5fa8';
    return (
        <span className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
            <span
                aria-hidden
                className={`absolute ${hostile ? 'inset-[13%] rotate-45' : 'inset-x-0 inset-y-[15%]'}`}
                style={{ backgroundColor: fill, border: '2px solid #15130e', boxShadow: isSelected ? '0 0 0 3px #fff' : '1px 3px 5px rgba(0,0,0,.45)' }}
            />
            <Icon size={size * 0.46} strokeWidth={2.4} className="relative text-white" />
            {isActive && <span aria-hidden className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#e8b93a] border-2 border-[#15130e]" />}
        </span>
    );
};

const DangerBars: React.FC<{ danger: string; dark?: boolean }> = ({ danger, dark }) => {
    const { level, label } = getDanger(danger);
    return (
        <span className="inline-flex items-end gap-[3px] shrink-0" role="img" aria-label={`위험도 ${label}`} title={`위험도 ${label}`}>
            {[1, 2, 3, 4].map(n => (
                <span key={n} className="w-[5px]" style={{ height: 5 + n * 3, backgroundColor: n <= level ? (level >= 3 ? '#d23a2c' : dark ? '#d8cf9f' : '#4b5230') : dark ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.16)' }} />
            ))}
        </span>
    );
};

// ── 지형도 ────────────────────────────────────────────────
const MAP_W = 640, MAP_H = 400;
const HQ = { x: 50, y: 53 };
const SLOTS: [number, number][] = [
    [71, 17], [22, 44], [52, 18], [80, 48], [32, 17], [68, 79], [12, 19], [29, 78], [88, 22], [48, 85], [10, 70], [90, 76], [64, 32], [34, 60]
];

const hashText = (text: string): number => {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    return h >>> 0;
};
/** 지형도 3장을 좌우·상하로 뒤집어 도시마다 다른 지형(12가지)처럼 보이게 한다 */
const MAP_IMAGES = ['ops_map.webp', 'ops_map2.webp', 'ops_map3.webp'];
const MAP_FLIPS = ['none', 'scaleX(-1)', 'scaleY(-1)', 'scale(-1)'];
/** 나라 안 도시 순서대로 배정해서 같은 나라 도시끼리는 지형이 겹치지 않게 한다 */
const getTerrain = (nation: string, city: string) => {
    const geo = Object.values(WORLD_GEOGRAPHY).map(nations => nations[nation]).find(Boolean);
    const order = geo ? Array.from(new Set([geo.capital, ...geo.cities])).indexOf(city) : -1;
    const index = (hashText(nation) % 12 + (order >= 0 ? order : hashText(city) % 12)) % 12;
    return { src: `${ASSET_BASE}${MAP_IMAGES[index % 3]}`, flip: MAP_FLIPS[Math.floor(index / 3)] };
};

const TacticalMap: React.FC<{ nation: string; city: string; missions: Quest[]; activeIds: string[]; selectedId?: string; onSelect: (m: Quest) => void }> = ({ nation, city, missions, activeIds, selectedId, onSelect }) => {
    const terrain = getTerrain(nation, city);
    // 작전마다 고정된 자리를 쓴다 (겹치면 다음 빈자리)
    const positions = useMemo(() => {
        const used = new Set<number>();
        const map = new Map<string, [number, number]>();
        [...missions].sort((a, b) => a.id.localeCompare(b.id)).forEach(m => {
            let slot = hashText(m.id) % SLOTS.length;
            for (let n = 0; n < SLOTS.length && used.has(slot); n++) slot = (slot + 1) % SLOTS.length;
            used.add(slot);
            map.set(m.id, SLOTS[slot]);
        });
        return map;
    }, [missions]);
    const target = selectedId ? positions.get(selectedId) : undefined;

    let arrow: { line: string; head: string; cx: number; cy: number } | null = null;
    if (target) {
        const sx = HQ.x / 100 * MAP_W, sy = HQ.y / 100 * MAP_H, tx = target[0] / 100 * MAP_W, ty = target[1] / 100 * MAP_H;
        const dx = tx - sx, dy = ty - sy, len = Math.hypot(dx, dy) || 1;
        const side = dx >= 0 ? -1 : 1;
        const mx = (sx + tx) / 2 + side * dy * 0.22, my = (sy + ty) / 2 - side * dx * 0.22;
        // 표식 바로 앞에서 멈춘다
        const tl = Math.hypot(tx - mx, ty - my) || 1, ux = (tx - mx) / tl, uy = (ty - my) / tl;
        const gap = Math.min(40, len * 0.4), hx = tx - ux * gap, hy = ty - uy * gap;
        const s0 = Math.hypot(mx - sx, my - sy) || 1, bx = sx + (mx - sx) / s0 * 24, by = sy + (my - sy) / s0 * 24;
        arrow = {
            line: `M${bx} ${by}Q${mx} ${my} ${hx - ux * 8} ${hy - uy * 8}`,
            head: `M${hx - ux * 15 - uy * 10} ${hy - uy * 15 + ux * 10}L${hx} ${hy}L${hx - ux * 15 + uy * 10} ${hy - uy * 15 - ux * 10}`,
            cx: tx, cy: ty
        };
    }

    return (
        <div className="relative w-full aspect-[8/5] overflow-hidden select-none" style={{ backgroundColor: '#cdbd93', boxShadow: '0 1px 0 1px rgba(60,45,20,.6), 0 10px 22px rgba(0,0,0,.6)' }}>
            <img src={terrain.src} alt="" draggable={false} className="absolute inset-0 w-full h-full object-cover" style={{ transform: terrain.flip }} />
            <svg viewBox={`0 0 ${MAP_W} ${MAP_H}`} preserveAspectRatio="none" className="absolute inset-0 w-full h-full" aria-hidden>
                {arrow && (
                    <g fill="none" stroke="#c4231a" strokeLinecap="round" strokeLinejoin="round">
                        <path key={selectedId} d={arrow.line} strokeWidth="5" opacity=".88" pathLength={1} strokeDasharray="1" className="ops-arrow" />
                        <path d={arrow.head} strokeWidth="5" opacity=".88" />
                        <ellipse cx={arrow.cx} cy={arrow.cy} rx="33" ry="30" strokeWidth="2.6" opacity=".85" transform={`rotate(-14 ${arrow.cx} ${arrow.cy})`} />
                        <ellipse cx={arrow.cx + 1.5} cy={arrow.cy - 1} rx="35" ry="28" strokeWidth="1.8" opacity=".7" transform={`rotate(9 ${arrow.cx} ${arrow.cy})`} />
                    </g>
                )}
            </svg>
            <span aria-hidden className="absolute inset-0 pointer-events-none" style={{ boxShadow: 'inset 0 0 40px rgba(60,42,12,.45)' }} />
            <div className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center pointer-events-none" style={{ left: `${HQ.x}%`, top: `${HQ.y}%` }}>
                <span className="w-8 h-8 flex items-center justify-center bg-[#23271b] border-2 border-[#e9e4cd] text-[#e8b93a] shadow-md"><Flag size={17} fill="currentColor" /></span>
                <span className="mt-0.5 px-1.5 text-[11px] font-extrabold bg-[#23271b] text-[#f1ecdc] whitespace-nowrap">{city} 본부</span>
            </div>
            {missions.map(m => {
                const [x, y] = positions.get(m.id)!;
                return (
                    <button
                        key={m.id}
                        type="button"
                        onClick={() => onSelect(m)}
                        aria-label={`${splitTitle(m).headline}${activeIds.includes(m.id) ? ' (수행 중)' : ''}`}
                        title={splitTitle(m).headline}
                        className="absolute -translate-x-1/2 -translate-y-1/2 p-1 hover:scale-110 focus-visible:scale-110 transition-transform max-sm:[&>span]:scale-[.8]"
                        style={{ left: `${x}%`, top: `${y}%`, zIndex: m.id === selectedId ? 5 : 1 }}
                    >
                        <Symbol mission={m} size={34} isActive={activeIds.includes(m.id)} isSelected={m.id === selectedId} />
                    </button>
                );
            })}
        </div>
    );
};

// ── 작전 명령서 (기밀 서류철) ──────────────────────────────
interface DossierProps {
    mission: Quest;
    isActive: boolean;
    areaFallback: string;
    onAccept: (m: Quest) => void;
    onClose?: () => void;
    /** 수행 중인 작전에서 할 일 (외교 호위 출발·보고 등) */
    activeAction?: React.ReactNode;
}
export const MissionDossier: React.FC<DossierProps> = ({ mission, isActive, areaFallback, onAccept, onClose, activeAction }) => {
    const { label, headline } = splitTitle(mission);
    const danger = getDanger(mission.danger);
    return (
        <div className="font-sans relative text-[#22231c]">
            {/* 서류철 그림. 내용이 길어지면 종이 가운데만 늘어난다 */}
            <span
                aria-hidden
                className="absolute inset-0 border-solid border-transparent pointer-events-none"
                style={{
                    borderWidth: '153px 65px 67px 44px', borderImageSource: `url("${ASSET_BASE}ops_folder.webp")`, borderImageSlice: '364 154 159 105 fill',
                    borderImageRepeat: 'stretch', filter: 'drop-shadow(3px 9px 10px rgba(0,0,0,.5))'
                }}
            />
            <span className="absolute left-[5px] top-[31px] w-[21px] h-[100px] flex items-center justify-center text-[13px] font-extrabold text-[#3a2a0c] whitespace-nowrap" style={{ writingMode: 'vertical-rl' }}>{label}</span>
            <div className="relative">
                <div className="relative pl-[54px] pr-[30px] pt-[42px] pb-[38px]">
                    {onClose && (
                        <button type="button" onClick={onClose} aria-label="닫기" className="absolute top-[26px] right-[66px] w-10 h-10 flex items-center justify-center hover:bg-black/10 rounded-md z-10"><X size={20} /></button>
                    )}
                    <span aria-hidden className="inline-block -rotate-6 border-[3px] border-[#b3261e] text-[#b3261e] font-black text-lg leading-none tracking-[.2em] pl-2.5 pr-1 py-1 opacity-80">{isActive ? '수행 중' : '기밀'}</span>
                    <h4 className="text-[22px] font-black tracking-tight leading-tight break-keep mt-3" style={{ fontFamily: 'inherit' }}>{headline}</h4>
                    <p className="text-[14px] font-medium leading-relaxed break-keep mt-2 text-[#3b3c32]">{mission.details}</p>
                    <dl className="mt-4 border-t-2 border-[#22231c] text-[14px]">
                        <div className="flex gap-3 py-2 border-b border-black/20"><dt className="w-16 shrink-0 font-extrabold">목표</dt><dd className="flex-1 font-bold break-keep">{mission.goal}</dd></div>
                        <div className="flex gap-3 py-2 border-b border-black/20"><dt className="w-16 shrink-0 font-extrabold">작전 지역</dt><dd className="flex-1 font-bold break-keep">{getArea(mission, areaFallback)}</dd></div>
                        <div className="flex gap-3 py-2 border-b-2 border-[#22231c]"><dt className="w-16 shrink-0 font-extrabold">위험도</dt><dd className={`flex-1 font-bold flex items-center gap-2 ${danger.level >= 3 ? 'text-[#b3261e]' : ''}`}><DangerBars danger={mission.danger} /> {danger.label}</dd></div>
                    </dl>
                    <div className="mt-4">
                        <div className="text-[26px] leading-none font-black tracking-tight tabular-nums">{mission.rewardGold.toLocaleString()}<span className="text-base ml-1">G</span></div>
                        <div className="text-[13px] font-bold text-[#55564a] mt-1.5 tabular-nums">경험치 {mission.rewardExp.toLocaleString()} · 공적치 {(mission.rewardMerit || 70).toLocaleString()}</div>
                    </div>
                    {isActive ? (
                        activeAction || <p className="mt-4 py-3 text-center text-sm font-extrabold bg-[#e3dcc2]">명령을 받아 수행하고 있습니다</p>
                    ) : (
                        <button type="button" onClick={() => onAccept(mission)} className="mt-4 w-full h-12 font-black text-base text-[#f4f0e2] bg-[#3d4526] hover:bg-[#515b33] transition-colors flex items-center justify-center gap-2">
                            <Shield size={18} /> 작전 승인
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};

// ── 작전 상황실 ────────────────────────────────────────────
interface BoardProps {
    nation: string;
    city: string;
    missions: Quest[];
    activeMissions: Quest[];
    isLoading: boolean;
    isRefreshedThisMonth: boolean;
    onRefresh: () => void;
    onAccept: (m: Quest) => void;
    /** 좁은 화면에서는 서류철을 팝업으로 연다 */
    onOpenBriefing: (m: Quest) => void;
    renderActiveAction: (m: Quest) => React.ReactNode;
}

export const MilitaryOperationsBoard: React.FC<BoardProps> = ({ nation, city, missions, activeMissions, isLoading, isRefreshedThisMonth, onRefresh, onAccept, onOpenBriefing, renderActiveAction }) => {
    const all = useMemo(() => [...activeMissions, ...missions], [activeMissions, missions]);
    const activeIds = activeMissions.map(m => m.id);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const selected = all.find(m => m.id === selectedId) || missions[0] || all[0];

    const handleSelect = (m: Quest) => {
        setSelectedId(m.id);
        if (!window.matchMedia('(min-width: 1024px)').matches) onOpenBriefing(m);
    };

    return (
        <div
            className="font-sans relative isolate min-h-full p-[26px] sm:p-[46px]"
        >
            {/* 작전 테이블 그림. 모서리 쇠장식은 그대로 두고 가운데 천만 늘어난다 */}
            <span
                aria-hidden
                className="absolute inset-0 -z-10 border-solid border-transparent border-[36px] sm:border-[59px] pointer-events-none"
                style={{ borderImageSource: `url("${ASSET_BASE}ops_table.webp")`, borderImageSlice: '140 fill', borderImageRepeat: 'stretch' }}
            />
            <style>{'@keyframes ops-arrow{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}.ops-arrow{animation:ops-arrow .45s ease-out}@media (prefers-reduced-motion:reduce){.ops-arrow{animation:none}}'}</style>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <div>
                    <h3 className="text-2xl sm:text-[28px] leading-tight font-extrabold tracking-tight text-[#f4f0e2]" style={{ fontFamily: 'inherit' }}>작전 상황실</h3>
                    <p className="text-sm font-bold text-[#cfcba6] mt-0.5">{nation} {city} 작전 구역 · 수행 중 {activeMissions.length}/2</p>
                </div>
                <button
                    type="button"
                    onClick={onRefresh}
                    disabled={isLoading || isRefreshedThisMonth}
                    className="text-xs px-3.5 h-9 font-bold flex items-center gap-1.5 bg-[#cfcba6] hover:bg-[#e9e4cd] text-[#23271b] disabled:bg-black/30 disabled:text-[#cfcba6]/70 disabled:cursor-not-allowed transition-colors"
                >
                    {isLoading ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}
                    {isRefreshedThisMonth ? '다음 달에 새 명령' : '새 명령 받기'}
                </button>
            </div>

            {isLoading ? (
                <div className="flex flex-col items-center justify-center py-24 text-[#e9e4cd] gap-3">
                    <Loader2 size={36} className="animate-spin" />
                    <p className="text-sm font-bold">사령부에서 새 명령을 받고 있습니다...</p>
                </div>
            ) : (
                <div className="grid lg:grid-cols-[minmax(0,1fr)_370px] gap-5 items-start">
                    <div className="min-w-0 p-1.5">
                        <TacticalMap nation={nation} city={city} missions={all} activeIds={activeIds} selectedId={selected?.id} onSelect={handleSelect} />
                        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-xs font-bold text-[#cfcba6]">
                            <span className="flex items-center gap-2"><span className="w-2.5 h-2.5 rotate-45 bg-[#d23a2c]" /> 전투 작전</span>
                            <span className="flex items-center gap-2"><span className="w-3.5 h-2.5 bg-[#3f82cf]" /> 아군 지원</span>
                            <span className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-[#e8b93a]" /> 수행 중</span>
                        </div>
                        {all.length > 0 ? (
                            <ul className="mt-3 grid sm:grid-cols-2 gap-x-4">
                                {all.map(m => {
                                    const { label, headline } = splitTitle(m);
                                    const isSelected = m.id === selected?.id;
                                    return (
                                        <li key={m.id}>
                                            <button
                                                type="button"
                                                onClick={() => handleSelect(m)}
                                                aria-pressed={isSelected}
                                                className={`w-full h-full min-h-[60px] px-2 py-2 flex items-center gap-3 text-left border-b border-[#cfcba6]/20 transition-colors ${isSelected ? 'lg:bg-[#cfcba6]/20' : 'hover:bg-[#cfcba6]/10'}`}
                                            >
                                                <Symbol mission={m} size={30} isActive={activeIds.includes(m.id)} />
                                                <span className="min-w-0 flex-1">
                                                    <span className="block text-xs font-bold text-[#cfcba6]">{label}</span>
                                                    <span className="block text-[15px] leading-tight font-extrabold tracking-tight text-[#f4f0e2] line-clamp-2 break-keep">{headline}</span>
                                                </span>
                                                <DangerBars danger={m.danger} dark />
                                            </button>
                                        </li>
                                    );
                                })}
                            </ul>
                        ) : (
                            <p className="mt-6 mb-2 text-center text-sm font-bold text-[#cfcba6]">
                                {isRefreshedThisMonth ? '이번 달 작전 명령을 모두 처리했습니다. 다음 달에 새 명령이 내려옵니다.' : '「새 명령 받기」를 누르면 이번 달 작전이 지도에 표시됩니다.'}
                            </p>
                        )}
                    </div>
                    {selected && (
                        <div className="hidden lg:block sticky top-0" key={selected.id}>
                            <div className="animate-in fade-in slide-in-from-right-3 duration-200">
                                <MissionDossier mission={selected} isActive={activeIds.includes(selected.id)} areaFallback={`${nation} ${city}`} onAccept={onAccept} activeAction={renderActiveAction(selected)} />
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};
