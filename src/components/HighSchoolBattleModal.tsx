/**
 * 고급 레귤러스 학교 실전 과제 창
 *  - dungeon: 합동 던전 토벌 (기말고사 과제) — 같은 반에서 원하는 학생 최대 3명과 팀 (딜러·탱커·서포터)
 *  - team   : 팀 전투 수행평가 — 3학년이면 리더로 1·2학년 후배 3명을 뽑고, 1·2학년이면 3학년 선배 리더의 팀에 배정
 */
import React, { useMemo, useState } from 'react';
import { Character, SimpleStudent } from '../types';
import { Swords, KeyRound, X, CheckCircle2 } from 'lucide-react';
import ExamDungeonRun from './school/ExamDungeonRun';
import TeamBattleRun from './school/TeamBattleRun';
import {
    applyDungeonResult,
    applyTeamBattleResult,
    generateSchoolmates,
    getHighBattleState
} from '../services/highSchoolBattleService';
import { EXAM_ROLES, ExamRole, makeExamCompanion, ROLE_INFO, roleOfBattleRole } from '../services/examPartyService';

type Role = ExamRole;
const ROLE_LABEL: Record<Role, string> = { tank: '🛡 탱커', dealer: '⚔ 딜러', support: '✚ 서포터' };
const ROLE_CYCLE: Role[] = EXAM_ROLES;

interface Props {
    mode: 'dungeon' | 'team';
    character: Character;
    onClose: () => void;
    onUpdateCharacter: (nextChar: Character, logMsg: string) => void;
}

const HighSchoolBattleModal: React.FC<Props> = ({ mode, character, onClose, onUpdateCharacter }) => {
    const st = getHighBattleState(character);
    const isDungeon = mode === 'dungeon';
    const done = isDungeon ? st.dungeonDone : st.teamBattleDone;
    const [step, setStep] = useState<'setup' | 'play' | 'done'>('setup');
    const [summary, setSummary] = useState('');
    const myLv = character.level || 1;
    const nation = character.currentLocation?.nation || '대한민국';
    const myRole = roleOfBattleRole(character.battleRole as any);

    // 후보 목록
    const classmates = useMemo(() => (character.schoolData?.classmates || []).filter(c => !c.isDead && !c.isEternalRival), [character.schoolData?.classmates]);
    const juniors = useMemo(
        () => (mode === 'team' && st.isSenior ? [...generateSchoolmates(character, 1, 3), ...generateSchoolmates(character, 2, 3)] : []),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [mode, st.isSenior]
    );
    const seniorTeam = useMemo(() => {
        if (mode !== 'team' || st.isSenior) return null;
        const leader = generateSchoolmates(character, 3, 1)[0];
        const mate = classmates[0] || generateSchoolmates(character, st.grade, 1)[0];
        const other = generateSchoolmates(character, st.grade === 1 ? 2 : 1, 1)[0];
        return { leader, mate, other };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [mode, st.isSenior]);

    const pool: SimpleStudent[] = isDungeon ? classmates.slice(0, 10) : juniors;
    // 기본 배치: 내 역할을 뺀 나머지 역할부터 채운다
    const defaultRoles: Role[] = myRole ? [...EXAM_ROLES.filter(r => r !== myRole), 'dealer'] : ['tank', 'dealer', 'support'];
    const [picked, setPicked] = useState<string[]>(() => pool.slice(0, 3).map(p => p.id));
    const [roles, setRoles] = useState<Record<string, Role>>({});
    const roleOf = (id: string) => roles[id] || defaultRoles[Math.max(0, picked.indexOf(id)) % defaultRoles.length];
    const togglePick = (id: string) => setPicked(prev => (prev.includes(id) ? prev.filter(x => x !== id) : prev.length >= 3 ? [...prev.slice(1), id] : [...prev, id]));
    const cycleRole = (id: string) => setRoles(r => ({ ...r, [id]: ROLE_CYCLE[(ROLE_CYCLE.indexOf(roleOf(id)) + 1) % ROLE_CYCLE.length] }));

    const gradeTag = (s: SimpleStudent) => {
        const m = (s.memories || []).find(x => x.includes('학년'));
        const g = m?.match(/(\d)학년/)?.[1];
        return g ? `${g}학년` : '';
    };
    const levelOf = (s: SimpleStudent) => {
        const g = parseInt(gradeTag(s) || '0', 10);
        if (g && g !== st.grade) return Math.max(1, myLv + (g - st.grade) * 4);
        return Math.max(1, s.level || myLv - 2);
    };

    const allies = useMemo(() => {
        if (seniorTeam) {
            return [
                { student: seniorTeam.leader, role: 'tank' as Role, tag: '(3학년 리더)' },
                { student: seniorTeam.mate, role: (myRole === 'dealer' ? 'support' : 'dealer') as Role },
                { student: seniorTeam.other, role: (myRole === 'support' ? 'dealer' : 'support') as Role, tag: gradeTag(seniorTeam.other) ? `(${gradeTag(seniorTeam.other)})` : '' }
            ];
        }
        return picked.map(id => pool.find(p => p.id === id)).filter(Boolean).map(s => ({
            student: s as SimpleStudent,
            role: roleOf((s as SimpleStudent).id),
            tag: !isDungeon && gradeTag(s as SimpleStudent) ? `(${gradeTag(s as SimpleStudent)})` : undefined
        }));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [seniorTeam, picked, roles, pool]);

    // BG3 전투에 넣을 시험용 동료
    const party = useMemo(
        () => allies.map(a => makeExamCompanion(a.student, a.role, a.tag?.includes('3학년 리더') ? myLv + 5 : levelOf(a.student), nation)),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [step === 'play']
    );

    if (step === 'play') {
        return isDungeon ? (
            <ExamDungeonRun
                character={character}
                party={party}
                onFinish={o => {
                    const r = applyDungeonResult(character, o, allies.map(a => a.student.id));
                    onUpdateCharacter(r.nextChar, `[고급 기말 과제] ${r.summary}`);
                    setSummary(r.summary);
                    setStep('done');
                }}
            />
        ) : (
            <TeamBattleRun
                character={character}
                party={party}
                leader={seniorTeam ? 'npc' : 'player'}
                onFinish={o => {
                    const r = applyTeamBattleResult(character, o, {
                        role: seniorTeam ? 'member' : 'leader',
                        teamIds: allies.map(a => a.student.id),
                        contact: seniorTeam ? seniorTeam.leader : allies[0]?.student || null
                    });
                    onUpdateCharacter(r.nextChar, `[고급 수행평가] ${r.summary}`);
                    setSummary(r.summary);
                    setStep('done');
                }}
            />
        );
    }
    const canStart = !done && (seniorTeam ? true : picked.length >= (isDungeon ? 1 : 3));

    return (
        <div className="game-overlay fixed inset-0 z-[1050] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm">
            <div className="border-2 border-[#2c4a73] p-[3px] shadow-[inset_0_0_0_2px_#f4f8fd,0_18px_50px_rgba(0,0,0,.65)] w-full max-w-lg bg-[#cfd9e6]   rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
                <div className="bg-gradient-to-b from-[#8fc2f2] via-[#4d8bd3] to-[#2f66a8] border-b border-[#2c5488] shadow-[inset_0_1px_0_rgba(255,255,255,.55)] p-4   flex items-center justify-between    ">
                    <div className="flex items-center gap-2.5">
                        <div className="p-2 rounded-xl border bg-rose-100 border-rose-400 text-rose-700">{isDungeon ? <KeyRound size={18} /> : <Swords size={18} />}</div>
                        <div>
                            <div className="text-[10px] font-bold text-[#3d4b61]">고급 레귤러스 학교 {st.grade}학년 {isDungeon ? '기말고사 과제' : '수행평가'}</div>
                            <h3 className="text-base font-black text-white [text-shadow:0_1px_0_#173a66]">{isDungeon ? '합동 던전 토벌' : '팀 전투 수행평가'}</h3>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-1.5 text-[#5b6a82] hover:text-[#2b3648] rounded-lg bg-white"><X size={18} /></button>
                </div>

                <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
                    {step === 'setup' && done && <div className="text-xs text-amber-700">{isDungeon ? '이번 학기 기말 합동 토벌은 이미 마쳤습니다.' : `${st.grade}학년 팀 전투 수행평가는 이미 합격했습니다.`}</div>}

                    {step === 'setup' && !done && (
                        <>
                            <p className="text-xs text-[#3d4b61] leading-relaxed">
                                {isDungeon
                                    ? '교관 감독 아래 시험 던전 2층을 탐사합니다. 같은 반에서 함께 갈 학생을 최대 3명 고르고 전투 역할(딜러·탱커·서포터)을 정하세요. 마물과 마주치면 BG3 전투, 2층 보스를 쓰러뜨리면 만점에 가까워집니다.'
                                    : st.isSenior
                                        ? '3학년인 당신이 리더입니다. 1·2학년 후배 3명을 뽑아 역할을 정하고, 웨이브마다 적 구성을 보고 작전(집중 공격·방어 진형·돌격)을 정해 3웨이브를 BG3 전투로 격파하세요.'
                                        : '3학년 선배가 리더를 맡는 팀에 배정되었습니다. 선배가 정한 작전을 따르며 3웨이브를 BG3 전투로 격파하세요.'}
                            </p>

                            {seniorTeam ? (
                                <div className="space-y-2">
                                    {allies.map(a => (
                                        <div key={a.student.id} className="p-2.5 rounded-xl bg-white border border-[#c3cdda] text-xs flex items-center justify-between">
                                            <span className="font-bold text-[#2b3648]">{a.student.name} <span className="text-[#5b6a82] font-normal">{a.tag}</span></span>
                                            <span className="text-sky-700">{ROLE_LABEL[a.role]}</span>
                                        </div>
                                    ))}
                                    <div className="p-2.5 rounded-xl bg-amber-100 border border-amber-400 text-xs text-amber-700">나 ({character.name}) — 선배의 지시를 따르는 팀원</div>
                                </div>
                            ) : pool.length === 0 ? (
                                <div className="text-xs text-[#5b6a82]">함께할 학생이 없습니다. 혼자 도전합니다.</div>
                            ) : (
                                <div>
                                    <div className="text-xs font-bold text-[#3d4b61] mb-2">
                                        {isDungeon ? '함께 갈 학생 (최대 3명)' : '데려갈 후배 3명'} · 선택된 학생의 역할 칩을 누르면 바뀝니다
                                    </div>
                                    <div className="grid grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                                        {pool.map(p => {
                                            const on = picked.includes(p.id);
                                            return (
                                                <div key={p.id} className={`p-2.5 rounded-xl border text-xs ${on ? 'bg-rose-100 border-rose-400 text-rose-700' : 'bg-white border-[#c3cdda] text-[#3d4b61]'}`}>
                                                    <button onClick={() => togglePick(p.id)} className="w-full text-left">
                                                        <div className="font-bold truncate">{on ? '✓ ' : ''}{p.name}</div>
                                                        <div className="text-[10px] text-[#5b6a82]">{gradeTag(p) || `Lv.${p.level || 1}`} · 호감도 {p.affection || 0}</div>
                                                    </button>
                                                    {on && (
                                                        <button onClick={() => cycleRole(p.id)} className="mt-1.5 px-2 py-0.5 rounded-full bg-[#eef1f6] border border-[#c3cdda] text-[10px] font-bold text-sky-700">
                                                            {ROLE_LABEL[roleOf(p.id)]} ↻
                                                        </button>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}

                            <div className="p-2.5 rounded-xl bg-[#eef1f6] border border-[#c3cdda] text-[11px] space-y-1">
                                <div className="text-[#2b3648] font-bold">
                                    내 전투 역할: {myRole ? `${ROLE_INFO[myRole].emoji} ${ROLE_INFO[myRole].label}` : '역할 없음'}
                                    <span className="text-[#6b7a90] font-normal"> (파티 역할·전술 설정에서 지정 · 전략학실 역할 강의로 숙련)</span>
                                </div>
                                {EXAM_ROLES.map(r => (
                                    <div key={r} className={ROLE_INFO[r].color}>{ROLE_INFO[r].emoji} {ROLE_INFO[r].label}: <span className="text-[#5b6a82]">{ROLE_INFO[r].desc}</span></div>
                                ))}
                                <div className="text-[#6b7a90]">탱커·딜러·서포터가 모두 있으면 팀워크 점수가 붙습니다.</div>
                            </div>

                            <div className="text-[11px] text-[#5b6a82]">
                                평가 S·A·B·C 등급에 따라 능력치·평판·상금. {isDungeon ? 'S등급이면 「레귤러스 토벌 우수 휘장」, 함께 간 학생 호감도 상승.' : `함께한 ${st.isSenior ? '후배' : '선배'}가 인맥에 추가됩니다.`}
                            </div>
                            <button
                                disabled={!canStart}
                                onClick={() => setStep('play')}
                                className={`w-full py-3 rounded-xl font-black text-sm ${canStart ? 'bg-gradient-to-r from-rose-500 to-orange-500 text-white' : 'bg-[#e3e8ef] !text-[#6b7a90] text-[#6b7a90] cursor-not-allowed'}`}
                            >
                                {isDungeon ? '🗝 던전으로 출발' : '⚔ 평가장 입장'}
                            </button>
                        </>
                    )}

                    {step === 'done' && (
                        <div className="space-y-4 text-center py-2">
                            <div className="text-base font-black text-[#2b3648]">{isDungeon ? '기말 합동 토벌 평가 완료!' : '팀 전투 수행평가 완료!'}</div>
                            <div className="p-3.5 rounded-xl bg-white border border-[#c3cdda] text-xs text-[#2b3648] font-bold flex items-center justify-center gap-2">
                                <CheckCircle2 size={16} className="text-rose-700 shrink-0" />
                                <span>{summary}</span>
                            </div>
                            <button onClick={onClose} className="w-full py-2.5 rounded-xl bg-[#e3e8ef] hover:bg-slate-600 text-[#2b3648] font-black text-sm">교정으로 돌아가기</button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default HighSchoolBattleModal;
