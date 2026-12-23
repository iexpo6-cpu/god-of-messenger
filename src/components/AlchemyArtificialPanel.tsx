import React, { useMemo, useState } from 'react';
import { Lock, Upload, Cpu, Sparkles, ChevronUp, Pencil } from 'lucide-react';
import { Character, Companion, LpcAppearance } from '../types';
import { CHARACTER_PRESETS } from '../appearance';
import { optimizeImage } from '../utils';
import LpcCustomizerSection from './sprite/LpcCustomizerSection';
import {
    ARTIFICIAL_APPEARANCE_CHANGE_GOLD, ARTIFICIAL_COMBAT_STYLES, ARTIFICIAL_CREATE_COST, ARTIFICIAL_FREE_POINTS,
    ARTIFICIAL_LINE_FIELDS, ARTIFICIAL_PERSONALITIES, ARTIFICIAL_ROLES, ARTIFICIAL_STAT_BASE, ARTIFICIAL_STAT_KEYS,
    ARTIFICIAL_UNLOCK_LEVEL, CUSTOM_APPEARANCE_COST, ArtificialForm, ArtificialLines, CORE_MAX_GRADE, CORE_TUNE_MULT,
    LIFE_BASE_YEARS, LIFE_MAX_YEARS, LIFE_MIN_MANA, LIFE_PER_FLOWER, MANA_PER_LIFE_YEAR,
    calcLifespanYears, createArtificialHuman, getAllocUsed, getArtificialLabLevel, getArtificialRemainingYears, getCoreTuneCost,
    getCreateCost, getDefaultArtificialLines, getMissingCost, getArtificialLabCost, installOrUpgradeArtificialLab,
    listArtificialCompanions, makeEmptyArtificialForm, tuneArtificialCore, updateArtificialSettings, validateArtificialForm
} from '../services/artificialHumanService';
import { getYear } from '../utils';

interface Props {
    character: Character;
    labLevel: number;
    onUpdateCharacter: (newChar: Character, logMsg: string) => void;
}

const card = 'bg-[#0c1324]/70 border border-white/10 rounded-xl p-4 space-y-3';
const inputCls = 'w-full bg-[#070b16] border border-white/15 rounded-lg px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-purple-400';
const chip = (on: boolean) => `px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer transition-colors ${on ? 'bg-purple-600/30 border-purple-400 text-purple-100' : 'bg-[#070b16] border-white/10 text-slate-400 hover:text-slate-200'}`;

const StepHead: React.FC<{ n: number; title: string; desc?: string }> = ({ n, title, desc }) => (
    <div className="flex items-start gap-2">
        <span className="shrink-0 w-6 h-6 rounded-full bg-purple-600/40 border border-purple-400/60 text-purple-100 text-xs font-extrabold flex items-center justify-center">{n}</span>
        <div>
            <div className="text-sm font-extrabold text-slate-100">{title}</div>
            {desc && <div className="text-[11px] text-slate-400">{desc}</div>}
        </div>
    </div>
);

/** 초상화 고르기(기본 초상화) 또는 내 그림 올리기 */
const PortraitPicker: React.FC<{ value?: string; onChange: (url: string) => void }> = ({ value, onChange }) => {
    const regions = useMemo(() => Object.keys(CHARACTER_PRESETS).filter(r => (CHARACTER_PRESETS as any)[r]?.length), []);
    const [region, setRegion] = useState<string>(regions[0] || '아시아');
    const [busy, setBusy] = useState(false);
    const list: { id: string; url: string; label: string }[] = ((CHARACTER_PRESETS as any)[region] || []).slice(0, 60);

    const upload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (!file.type.startsWith('image/')) return alert('이미지 파일만 올릴 수 있습니다.');
        if (file.size > 10 * 1024 * 1024) return alert('파일 크기는 10MB 이하여야 합니다.');
        setBusy(true);
        const reader = new FileReader();
        reader.onload = async ev => {
            try {
                onChange(await optimizeImage(ev.target?.result as string));
            } catch {
                alert('이미지를 처리하지 못했습니다.');
            } finally {
                setBusy(false);
            }
        };
        reader.onerror = () => { alert('파일을 읽지 못했습니다.'); setBusy(false); };
        reader.readAsDataURL(file);
    };

    return (
        <div className="space-y-2">
            <div className="flex items-center gap-3">
                <div className="w-16 h-24 rounded-lg overflow-hidden border border-white/15 bg-[#070b16] shrink-0">
                    {value ? <img src={value} alt="초상화" className="w-full h-full object-cover" referrerPolicy="no-referrer" /> : <div className="w-full h-full flex items-center justify-center text-[10px] text-slate-600">없음</div>}
                </div>
                <label className="px-3 py-2 rounded-lg bg-purple-700 hover:bg-purple-600 text-white text-xs font-bold cursor-pointer flex items-center gap-1.5">
                    <Upload size={14} />
                    {busy ? '처리 중…' : '내 그림 올리기'}
                    <input type="file" accept="image/*" className="hidden" onChange={upload} />
                </label>
            </div>
            <div className="flex flex-wrap gap-1.5">
                {regions.map(r => (
                    <button key={r} type="button" onClick={() => setRegion(r)} className={chip(r === region)}>{r}</button>
                ))}
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1">
                {list.map(p => (
                    <button
                        key={p.id + p.url}
                        type="button"
                        onClick={() => onChange(p.url)}
                        className={`shrink-0 w-14 h-20 rounded-lg overflow-hidden border-2 ${value === p.url ? 'border-purple-400' : 'border-white/10 hover:border-white/30'}`}
                        title={p.label}
                    >
                        <img src={p.url} alt={p.label} className="w-full h-full object-cover" loading="lazy" referrerPolicy="no-referrer" />
                    </button>
                ))}
            </div>
        </div>
    );
};

const LinesEditor: React.FC<{ personality: string; lines: ArtificialLines; onChange: (l: ArtificialLines) => void }> = ({ personality, lines, onChange }) => {
    const defaults = getDefaultArtificialLines(personality);
    return (
        <div className="space-y-2">
            {ARTIFICIAL_LINE_FIELDS.map(f => (
                <label key={f.key} className="block">
                    <span className="text-[11px] font-bold text-slate-300">{f.label} <span className="text-slate-500 font-normal">· {f.hint}</span></span>
                    <input
                        className={inputCls + ' mt-1'}
                        value={lines[f.key] || ''}
                        maxLength={80}
                        placeholder={defaults[f.key]}
                        onChange={e => onChange({ ...lines, [f.key]: e.target.value })}
                    />
                </label>
            ))}
            <p className="text-[10px] text-slate-500">비워 두면 성격에 맞는 기본 대사가 나옵니다.</p>
        </div>
    );
};

const CostLine: React.FC<{ gold: number; mana: number; magic: number; flower?: number; character: Character }> = ({ gold, mana, magic, flower = 0, character }) => {
    const haveMana = (character.base?.resources as any)?.manaCrystal || 0;
    const haveMagic = (character.base?.resources as any)?.magicCrystal || 0;
    const haveFlower = (character.base?.resources as any)?.shinryoku_flower || 0;
    const cell = (ok: boolean) => (ok ? 'text-emerald-300' : 'text-rose-300');
    return (
        <div className="flex flex-wrap gap-2 text-[11px] font-bold">
            <span className={`px-2 py-1 rounded-md bg-[#070b16] border border-white/10 ${cell(character.money >= gold)}`}>골드 {gold.toLocaleString()}G</span>
            {mana > 0 && <span className={`px-2 py-1 rounded-md bg-[#070b16] border border-white/10 ${cell(haveMana >= mana)}`}>마정석 {mana} (보유 {haveMana})</span>}
            {magic > 0 && <span className={`px-2 py-1 rounded-md bg-[#070b16] border border-white/10 ${cell(haveMagic >= magic)}`}>마법 결정 {magic} (보유 {haveMagic})</span>}
            {flower > 0 && <span className={`px-2 py-1 rounded-md bg-[#070b16] border border-white/10 ${cell(haveFlower >= flower)}`}>신력꽃 {flower} (보유 {haveFlower})</span>}
        </div>
    );
};

const AlchemyArtificialPanel: React.FC<Props> = ({ character, labLevel, onUpdateCharacter }) => {
    const [form, setForm] = useState<ArtificialForm>(() => makeEmptyArtificialForm());
    const [editId, setEditId] = useState<string | null>(null);
    const [edit, setEdit] = useState<{ name: string; personality: string; persona: string; lines: ArtificialLines; visualUrl?: string; lpc?: LpcAppearance | null }>({ name: '', personality: '', persona: '', lines: {} });
    const [message, setMessage] = useState('');

    const locked = labLevel < ARTIFICIAL_UNLOCK_LEVEL;
    const mine = listArtificialCompanions(character);
    const used = getAllocUsed(form.alloc);
    const left = ARTIFICIAL_FREE_POINTS - used;
    const problem = validateArtificialForm(character, form);
    const artLabLevel = getArtificialLabLevel(character);
    const artLabBuilding = false;
    const labCostNow = getArtificialLabCost(artLabLevel);
    const installLab = () => {
        const res = installOrUpgradeArtificialLab(character);
        if ('error' in res) { setMessage(res.error); return; }
        onUpdateCharacter(res.character, res.message);
        setMessage(res.message);
    };
    const currentYear = getYear(character.currentDate || '2000-01-01');
    const lifespan = calcLifespanYears(form.lifeMana, form.lifeFlower);
    const haveFlower = (character.base?.resources as any)?.shinryoku_flower || 0;

    if (!locked && artLabLevel < 1) {
        const labCost = labCostNow;
        const installProblem: string | null = null;
        const doInstall = installLab;
        return (
            <div className="p-4 sm:p-6 flex flex-col items-center text-center gap-3">
                <div className="w-16 h-16 rounded-full bg-purple-950/60 border border-purple-400/50 flex items-center justify-center text-3xl">🧬</div>
                <h4 className="text-base font-extrabold text-slate-100">인공개조시설을 설치해 주세요</h4>
                <p className="text-sm text-slate-400 max-w-md leading-relaxed">
                    연금술 실험실이 Lv.{ARTIFICIAL_UNLOCK_LEVEL}이 되어, 실험실 안쪽에 <span className="text-purple-300 font-bold">인공개조시설</span>을 들일 수 있습니다. 설치하면 인공인간을 만들 수 있고, 시설 레벨만큼 코어 등급을 올릴 수 있습니다.
                </p>
                {!artLabBuilding && (
                    <div className="flex flex-wrap justify-center gap-2 text-[11px] font-bold text-slate-200">
                        <span className="px-2 py-1 rounded-md bg-[#070b16] border border-white/10">골드 {(labCost.gold || 0).toLocaleString()}G</span>
                        <span className="px-2 py-1 rounded-md bg-[#070b16] border border-white/10">목재 {labCost.wood || 0}</span>
                        <span className="px-2 py-1 rounded-md bg-[#070b16] border border-white/10">석재 {labCost.stone || 0}</span>
                        <span className="px-2 py-1 rounded-md bg-[#070b16] border border-white/10">철 {labCost.iron || 0}</span>
                        <span className="px-2 py-1 rounded-md bg-[#070b16] border border-white/10">마정석 {labCost.manaCrystal || 0}</span>
                    </div>
                )}
                <button
                    type="button"
                    onClick={doInstall}
                    disabled={Boolean(installProblem)}
                    className="px-6 py-3 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:bg-slate-700 disabled:text-slate-400 text-white text-sm font-extrabold active:scale-[0.98] transition-all"
                >
                    {artLabBuilding ? '공사 중…' : '🧬 인공개조시설 설치'}
                </button>
                {installProblem && <div className="text-[11px] text-amber-300">{installProblem}</div>}
                {message && <div className="px-3 py-2 rounded-lg bg-slate-900 border border-purple-500/40 text-xs text-purple-100">{message}</div>}
            </div>
        );
    }

    if (locked) {
        return (
            <div className="p-6 flex flex-col items-center text-center gap-3">
                <div className="w-14 h-14 rounded-full bg-slate-800 border border-white/10 flex items-center justify-center text-slate-400"><Lock size={24} /></div>
                <h4 className="text-base font-extrabold text-slate-100">인공인간 제작</h4>
                <p className="text-sm text-slate-400 max-w-sm">연금술 실험실이 <span className="text-purple-300 font-bold">Lv.{ARTIFICIAL_UNLOCK_LEVEL}</span>이 되면 인공인간을 만들 수 있습니다. (현재 Lv.{labLevel})</p>
            </div>
        );
    }

    const setAlloc = (key: (typeof ARTIFICIAL_STAT_KEYS)[number]['key'], delta: number) => {
        const cur = form.alloc[key] || 0;
        const next = Math.max(0, cur + delta);
        if (delta > 0 && left <= 0) return;
        setForm({ ...form, alloc: { ...form.alloc, [key]: next } });
    };

    const create = () => {
        const res = createArtificialHuman(character, form);
        if ('error' in res) { setMessage(res.error); return; }
        onUpdateCharacter(res.character, `[연금술 실험실] 인공인간 '${res.companion.name}'이(가) 눈을 떴습니다. (${res.joinedParty ? '파티에 합류' : '기지 거주자로 합류'})`);
        setForm(makeEmptyArtificialForm());
        setMessage(`'${res.companion.name}'이(가) 눈을 떴습니다!`);
    };

    const openEdit = (c: Companion) => {
        if (editId === c.id) { setEditId(null); return; }
        setEditId(c.id);
        setEdit({
            name: c.name,
            personality: c.personality || ARTIFICIAL_PERSONALITIES[0],
            persona: c.artificialData?.persona || '',
            lines: { ...(c.artificialData?.lines || {}) },
            visualUrl: c.visualUrl,
            lpc: c.lpcAppearance || null
        });
    };

    const saveEdit = (c: Companion) => {
        const res = updateArtificialSettings(character, c.id, {
            name: edit.name,
            personality: edit.personality,
            persona: edit.persona,
            lines: edit.lines,
            visualUrl: edit.visualUrl,
            lpcAppearance: edit.lpc
        });
        if ('error' in res) { setMessage(res.error); return; }
        onUpdateCharacter(res.character, `[연금술 실험실] 인공인간 '${edit.name.trim() || c.name}'의 설정을 고쳤습니다.`);
        setEditId(null);
        setMessage('설정을 저장했습니다.');
    };

    const tune = (c: Companion) => {
        const res = tuneArtificialCore(character, c.id);
        if ('error' in res) { setMessage(res.error); return; }
        onUpdateCharacter(res.character, `[연금술 실험실] '${c.name}'의 코어를 조율했습니다. (코어 ${res.newGrade}등급, 능력치 ×${CORE_TUNE_MULT.toFixed(2)})`);
        setMessage(`'${c.name}'의 코어가 ${res.newGrade}등급이 되었습니다.`);
    };

    return (
        <div className="p-3 sm:p-4 space-y-4">
            <div className="flex items-start gap-3 p-3 rounded-xl bg-purple-950/30 border border-purple-500/40">
                <Cpu size={22} className="text-purple-300 shrink-0 mt-0.5" />
                <div className="text-xs text-slate-300 leading-relaxed">
                    <span className="font-extrabold text-purple-200">인공인간</span>은 이름·외형·성격·대사를 직접 정해 만드는 동료입니다. 만들면 파티(6명 미만일 때) 또는 기지 거주자로 합류하고, 파티 편성·시설 담당 배치·기존 성장 화면을 그대로 쓸 수 있습니다.
                    육성은 <span className="text-purple-300 font-bold">코어 조율</span>(등급 최대 {CORE_MAX_GRADE}, 능력치 ×{CORE_TUNE_MULT.toFixed(2)})로 더 강해집니다.
                </div>
            </div>

            {message && <div className="px-3 py-2 rounded-lg bg-slate-900 border border-purple-500/40 text-xs text-purple-100">{message}</div>}

            <div className="flex flex-wrap items-center gap-2 px-3 py-2 rounded-xl bg-[#0c1324]/70 border border-white/10">
                <span className="text-xs font-extrabold text-purple-200">🧬 인공개조시설 Lv.{artLabLevel} / 5</span>
                {artLabLevel < 5 ? (
                    <>
                        <button type="button" onClick={installLab} className="px-3 py-1.5 rounded-lg bg-purple-700 hover:bg-purple-600 text-white text-xs font-extrabold">증축 (Lv.{artLabLevel + 1})</button>
                        <span className="text-[11px] text-slate-400">골드 {labCostNow.gold.toLocaleString()}G · 목재 {labCostNow.wood} · 석재 {labCostNow.stone} · 마정석 {labCostNow.manaCrystal} · 식량 {labCostNow.food}</span>
                    </>
                ) : <span className="text-[11px] text-emerald-300 font-bold">최고 레벨</span>}
            </div>

            {mine.length > 0 && (
                <div className={card}>
                    <div className="text-sm font-extrabold text-slate-100">내 인공인간 ({mine.length})</div>
                    <div className="space-y-3">
                        {mine.map(c => {
                            const d = c.artificialData!;
                            const maxed = d.coreGrade >= CORE_MAX_GRADE;
                            const cost = getCoreTuneCost(d.coreGrade);
                            const open = editId === c.id;
                            return (
                                <div key={c.id} className="rounded-xl bg-[#070b16]/70 border border-white/10 p-3 space-y-3">
                                    <div className="flex items-center gap-3">
                                        <div className="w-12 h-16 rounded-lg overflow-hidden border border-white/15 bg-black shrink-0">
                                            {c.visualUrl ? <img src={c.visualUrl} alt={c.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" /> : null}
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="text-sm font-extrabold text-slate-100 truncate">{c.name}</span>
                                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-900/60 border border-purple-500/40 text-purple-200 font-bold">코어 {d.coreGrade}/{CORE_MAX_GRADE}</span>
                                                <span className="text-[10px] text-slate-500">Lv.{c.level} · {c.combatStyle}</span>
                                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-900/40 border border-amber-500/40 text-amber-200 font-bold">
                                                    수명 {d.lifespanYears || LIFE_BASE_YEARS}년 · 남은 {getArtificialRemainingYears(c, currentYear) ?? '?'}년
                                                </span>
                                            </div>
                                            <div className="text-[11px] text-slate-400 truncate">“{d.lines?.greet || getDefaultArtificialLines(c.personality || '').greet}”</div>
                                        </div>
                                        <button type="button" onClick={() => openEdit(c)} className="shrink-0 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/10 text-xs font-bold text-slate-200 flex items-center gap-1">
                                            {open ? <ChevronUp size={13} /> : <Pencil size={13} />} 설정
                                        </button>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        {maxed ? (
                                            <span className="text-[11px] font-bold text-emerald-300">코어가 최고 등급입니다.</span>
                                        ) : (
                                            <>
                                                <button
                                                    type="button"
                                                    onClick={() => tune(c)}
                                                    disabled={Boolean(getMissingCost(character, cost))}
                                                    className="px-3 py-1.5 rounded-lg bg-purple-700 hover:bg-purple-600 disabled:bg-slate-700 disabled:text-slate-400 text-white text-xs font-extrabold flex items-center gap-1.5"
                                                >
                                                    <Sparkles size={13} /> 코어 조율 ({d.coreGrade}→{d.coreGrade + 1}등급)
                                                </button>
                                                <CostLine gold={cost.gold} mana={cost.manaCrystal} magic={cost.magicCrystal} character={character} />
                                            </>
                                        )}
                                    </div>
                                    {open && (
                                        <div className="space-y-3 pt-2 border-t border-white/10">
                                            <label className="block text-[11px] font-bold text-slate-300">이름
                                                <input className={inputCls + ' mt-1'} value={edit.name} maxLength={12} onChange={e => setEdit({ ...edit, name: e.target.value })} />
                                            </label>
                                            <div>
                                                <div className="text-[11px] font-bold text-slate-300 mb-1">성격</div>
                                                <div className="flex flex-wrap gap-1.5">
                                                    {ARTIFICIAL_PERSONALITIES.map(p => <button key={p} type="button" onClick={() => setEdit({ ...edit, personality: p })} className={chip(edit.personality === p)}>{p}</button>)}
                                                </div>
                                            </div>
                                            <label className="block text-[11px] font-bold text-slate-300">말투·성격 설명
                                                <textarea className={inputCls + ' mt-1 h-16 resize-none'} value={edit.persona} maxLength={200} onChange={e => setEdit({ ...edit, persona: e.target.value })} />
                                            </label>
                                            <LinesEditor personality={edit.personality} lines={edit.lines} onChange={lines => setEdit({ ...edit, lines })} />
                                            <div>
                                                <div className="text-[11px] font-bold text-slate-300 mb-1">초상화 <span className="text-slate-500 font-normal">· 바꾸면 {ARTIFICIAL_APPEARANCE_CHANGE_GOLD.toLocaleString()}G</span></div>
                                                <PortraitPicker value={edit.visualUrl} onChange={url => setEdit({ ...edit, visualUrl: url })} />
                                            </div>
                                            <div className="flex gap-2">
                                                <button type="button" onClick={() => saveEdit(c)} className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-extrabold">저장</button>
                                                <button type="button" onClick={() => setEditId(null)} className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold">닫기</button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            <div className={card}>
                <StepHead n={1} title="기본" desc="이름과 성별, 겉모습 나이, 싸우는 방식을 정합니다." />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block text-[11px] font-bold text-slate-300">이름
                        <input className={inputCls + ' mt-1'} value={form.name} maxLength={12} placeholder="예: 리라" onChange={e => setForm({ ...form, name: e.target.value })} />
                    </label>
                    <label className="block text-[11px] font-bold text-slate-300">겉모습 나이
                        <input type="number" min={14} max={80} className={inputCls + ' mt-1'} value={form.ageYears} onChange={e => setForm({ ...form, ageYears: Number(e.target.value) })} />
                    </label>
                </div>
                <div className="flex flex-wrap gap-1.5">
                    {(['여성', '남성'] as const).map(g => <button key={g} type="button" onClick={() => setForm({ ...form, gender: g })} className={chip(form.gender === g)}>{g}</button>)}
                </div>
                <div>
                    <div className="text-[11px] font-bold text-slate-300 mb-1">전투 계열</div>
                    <div className="flex flex-wrap gap-1.5">
                        {ARTIFICIAL_COMBAT_STYLES.map(s => <button key={s} type="button" onClick={() => setForm({ ...form, combatStyle: s })} className={chip(form.combatStyle === s)}>{s}</button>)}
                    </div>
                </div>
                <div>
                    <div className="text-[11px] font-bold text-slate-300 mb-1">전투 역할</div>
                    <div className="flex flex-wrap gap-1.5">
                        {ARTIFICIAL_ROLES.map(r => <button key={r.role} type="button" onClick={() => setForm({ ...form, battleRole: r.role })} className={chip(form.battleRole === r.role)}>{r.label}</button>)}
                    </div>
                </div>
            </div>

            <div className={card}>
                <StepHead n={2} title="외형" desc="초상화는 대화창·동료 정보에 나오고, 도트는 필드·전투에서 움직이는 모습입니다." />
                <div className="flex flex-wrap gap-1.5">
                    <button type="button" onClick={() => setForm({ ...form, appearanceMode: 'random' })} className={chip(form.appearanceMode === 'random')}>🎲 랜덤 (추가 재료 없음)</button>
                    <button type="button" onClick={() => setForm({ ...form, appearanceMode: 'custom' })} className={chip(form.appearanceMode === 'custom')}>🎨 직접 설정 (재료 추가)</button>
                </div>
                {form.appearanceMode === 'random' ? (
                    <div className="text-[11px] text-slate-400 leading-relaxed px-3 py-2 rounded-lg bg-[#070b16]/70 border border-white/10">
                        선택한 성별에 맞는 초상화와 그에 연결된 도트(걷기·전투 모습)가 만들어질 때 무작위로 정해집니다. 만든 뒤에는 `설정 다시 고치기`에서 골드를 내고 바꿀 수 있습니다.
                    </div>
                ) : (
                    <>
                        <div className="text-[11px] text-amber-200 px-3 py-2 rounded-lg bg-amber-950/30 border border-amber-500/30">
                            직접 설정은 골드 +{CUSTOM_APPEARANCE_COST.gold.toLocaleString()}G, 마정석 +{CUSTOM_APPEARANCE_COST.manaCrystal}, 마법 결정 +{CUSTOM_APPEARANCE_COST.magicCrystal}이 더 듭니다. 초상화는 꼭 골라야 하고, 도트 파츠는 비워 두면 기본 모습이 됩니다.
                        </div>
                        <PortraitPicker value={form.visualUrl} onChange={url => setForm({ ...form, visualUrl: url })} />
                        <div className="pt-2 border-t border-white/10">
                            <div className="text-[11px] font-bold text-slate-300 mb-1">도트 외형 (파츠 조합)</div>
                            <LpcCustomizerSection
                                appearance={form.lpcAppearance || null}
                                onChange={a => setForm(f => ({ ...f, lpcAppearance: a }))}
                                gender={form.gender}
                                showPreview
                            />
                        </div>
                    </>
                )}
            </div>

            <div className={card}>
                <StepHead n={3} title="성격·말투" desc="성격을 고르고, 말투나 배경을 자유롭게 적습니다." />
                <div className="flex flex-wrap gap-1.5">
                    {ARTIFICIAL_PERSONALITIES.map(p => <button key={p} type="button" onClick={() => setForm({ ...form, personality: p })} className={chip(form.personality === p)}>{p}</button>)}
                </div>
                <textarea
                    className={inputCls + ' h-20 resize-none'}
                    value={form.persona}
                    maxLength={200}
                    placeholder="예: 존댓말을 쓰고, 감정 표현이 서툴지만 은근히 챙겨 주는 타입"
                    onChange={e => setForm({ ...form, persona: e.target.value })}
                />
            </div>

            <div className={card}>
                <StepHead n={4} title="대사" desc="상황별 한마디를 정합니다. (비우면 성격별 기본 대사)" />
                <LinesEditor personality={form.personality} lines={form.lines} onChange={lines => setForm({ ...form, lines })} />
            </div>

            <div className={card}>
                <StepHead n={5} title="능력 배분" desc={`모든 능력치는 ${ARTIFICIAL_STAT_BASE}에서 시작하고, 자유 포인트 ${ARTIFICIAL_FREE_POINTS}점을 나눕니다.`} />
                <div className="text-xs font-bold text-purple-200">남은 포인트: {left}</div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {ARTIFICIAL_STAT_KEYS.map(k => (
                        <div key={k.key} className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#070b16] border border-white/10">
                            <span className="text-xs font-bold text-slate-300">{k.label}</span>
                            <div className="flex items-center gap-2">
                                <button type="button" onClick={() => setAlloc(k.key, -1)} className="w-6 h-6 rounded bg-slate-800 text-slate-200 font-bold">−</button>
                                <span className="w-6 text-center text-sm font-extrabold text-slate-100">{ARTIFICIAL_STAT_BASE + (form.alloc[k.key] || 0)}</span>
                                <button type="button" onClick={() => setAlloc(k.key, 1)} disabled={left <= 0} className="w-6 h-6 rounded bg-slate-800 text-slate-200 font-bold disabled:opacity-40">＋</button>
                            </div>
                        </div>
                    ))}
                </div>
                <div className="pt-2 border-t border-white/10 space-y-2">
                    <div className="text-[11px] font-bold text-slate-300">수명 정하기 <span className="text-slate-500 font-normal">· 만든 뒤에는 바꿀 수 없고, 정한 햇수가 지나면 코어가 멈춥니다</span></div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <label className="block text-[11px] font-bold text-slate-300">마정석 ({MANA_PER_LIFE_YEAR}개당 +1년, 최소 {LIFE_MIN_MANA}개)
                            <input type="number" min={LIFE_MIN_MANA} max={550} className={inputCls + ' mt-1'} value={form.lifeMana} onChange={e => setForm({ ...form, lifeMana: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} />
                        </label>
                        <label className="block text-[11px] font-bold text-slate-300">신력꽃 (+{LIFE_PER_FLOWER}년씩, 보유 {haveFlower}개)
                            <input type="number" min={0} max={30} className={inputCls + ' mt-1'} value={form.lifeFlower} onChange={e => setForm({ ...form, lifeFlower: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} />
                        </label>
                    </div>
                    <div className="text-xs font-extrabold text-amber-200">정해진 수명: {lifespan}년 <span className="text-slate-500 font-normal">(기본 {LIFE_BASE_YEARS}년 + 재료, 최대 {LIFE_MAX_YEARS}년)</span></div>
                    <div className="text-[11px] font-bold text-slate-300 pt-1">제작 재료</div>
                    <CostLine {...(() => { const c = getCreateCost(form); return { gold: c.gold, mana: c.manaCrystal, magic: c.magicCrystal, flower: c.shinryokuFlower || 0 }; })()} character={character} />
                    <button
                        type="button"
                        onClick={create}
                        disabled={Boolean(problem)}
                        className="w-full py-3 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:bg-slate-700 disabled:text-slate-400 text-white text-sm font-extrabold flex items-center justify-center gap-2 active:scale-[0.98] transition-all"
                    >
                        <Cpu size={16} /> 인공인간 만들기
                    </button>
                    {problem && <div className="text-[11px] text-amber-300">{problem}</div>}
                </div>
            </div>
        </div>
    );
};

export default AlchemyArtificialPanel;
