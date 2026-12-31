/**
 * 중급학교 행사 창: 교외 현장 실습 / 동아리 대항전
 * 준비 화면 → 캔버스 플레이 → 결과
 */
import React, { useMemo, useState } from 'react';
import { Character, ClubType, SimpleStudent } from '../types';
import { Trees, Trophy, Users, X, CheckCircle2 } from 'lucide-react';
import { generateClassmates } from '../utils';
import FieldPracticeCanvas from './school/FieldPracticeCanvas';
import ClubLeagueCanvas, { LeagueRunResult } from './school/ClubLeagueCanvas';
import {
    applyClubLeagueResult,
    applyFieldPracticeResult,
    buildLeagueBracket,
    getClubTrophyName,
    getMiddleEventState,
    RivalSchoolTeam
} from '../services/middleSchoolEventService';

interface Props {
    mode: 'field' | 'league';
    character: Character;
    onClose: () => void;
    onUpdateCharacter: (nextChar: Character, logMsg: string) => void;
}

type Step = 'setup' | 'play' | 'done';

const MiddleSchoolEventModal: React.FC<Props> = ({ mode, character, onClose, onUpdateCharacter }) => {
    const state = getMiddleEventState(character);
    const [step, setStep] = useState<Step>('setup');
    const [summary, setSummary] = useState('');
    const [bracket, setBracket] = useState<RivalSchoolTeam[]>([]);

    // 동아리 부원 (아직 없으면 동아리 창과 같은 방식으로 생성해 저장)
    const clubMembers = useMemo<SimpleStudent[]>(() => {
        const existing = character.clubData?.clubMembers || [];
        if (existing.length > 0 || mode !== 'league' || !state.hasClub) return existing;
        const year = parseInt((character.currentDate || '2000').slice(0, 4), 10) || 2000;
        return generateClassmates(character.currentLocation?.nation || (character as any).nation, 8, character.schoolData?.tier || 'Middle', undefined, [], 1, undefined, true, year);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [mode, state.hasClub]);
    const [partnerIds, setPartnerIds] = useState<string[]>(() => clubMembers.slice(0, 2).map(m => m.id));
    const toggle = (id: string) =>
        setPartnerIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : prev.length >= 2 ? [prev[1], id] : [...prev, id]));

    const startLeague = () => {
        let base = character;
        if ((character.clubData?.clubMembers || []).length === 0 && character.clubData) {
            base = { ...character, clubData: { ...character.clubData, clubMembers } };
            onUpdateCharacter(base, '');
        }
        setBracket(buildLeagueBracket(base));
        setStep('play');
    };

    if (step === 'play' && mode === 'field') {
        return (
            <FieldPracticeCanvas
                character={character}
                onFinish={o => {
                    const r = applyFieldPracticeResult(character, o);
                    onUpdateCharacter(r.nextChar, `[중급 현장 실습] ${r.summary}`);
                    setSummary(r.summary);
                    setStep('done');
                }}
            />
        );
    }
    if (step === 'play' && mode === 'league' && bracket.length > 0) {
        const partners = clubMembers.filter(m => partnerIds.includes(m.id));
        return (
            <ClubLeagueCanvas
                character={character}
                partners={partners}
                bracket={bracket}
                onFinish={(res: LeagueRunResult) => {
                    const base = (character.clubData?.clubMembers || []).length ? character : { ...character, clubData: character.clubData ? { ...character.clubData, clubMembers } : character.clubData };
                    const r = applyClubLeagueResult(base, { reached: res.reached, championship: res.championship, partnerIds, friend: res.friend });
                    onUpdateCharacter(r.nextChar, `[동아리 대항전] ${r.summary}`);
                    setSummary(r.summary);
                    setStep('done');
                }}
            />
        );
    }

    const isField = mode === 'field';
    const canStart = isField ? !state.fieldPracticeDone : state.hasClub && !state.leagueDone && partnerIds.length === 2;

    return (
        <div className="game-overlay fixed inset-0 z-[1050] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm">
            <div className={`border-2 border-[#2c4a73] p-[3px] shadow-[inset_0_0_0_2px_#f4f8fd,0_18px_50px_rgba(0,0,0,.65)] w-full max-w-lg bg-[#cfd9e6]  rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] ${isField ? '' : ''}`}>
                <div className={`bg-gradient-to-b from-[#8fc2f2] via-[#4d8bd3] to-[#2f66a8] border-b border-[#2c5488] shadow-[inset_0_1px_0_rgba(255,255,255,.55)] p-4   flex items-center justify-between  ${isField ? '  ' : '  '}`}>
                    <div className="flex items-center gap-2.5">
                        <div className={`p-2 rounded-xl border ${isField ? 'bg-emerald-100 border-emerald-400 text-emerald-700' : 'bg-sky-100 border-sky-400 text-sky-700'}`}>
                            {isField ? <Trees size={18} /> : <Trophy size={18} />}
                        </div>
                        <div>
                            <div className="text-[10px] font-bold text-[#3d4b61]">중급학교 {character.schoolData?.grade || 1}학년</div>
                            <h3 className="text-base font-black text-white [text-shadow:0_1px_0_#173a66]">{isField ? '교외 현장 실습' : '동아리 대항전'}</h3>
                        </div>
                    </div>
                    {step !== 'play' && (
                        <button onClick={onClose} className="p-1.5 text-[#5b6a82] hover:text-[#2b3648] rounded-lg bg-white"><X size={18} /></button>
                    )}
                </div>

                <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
                    {step === 'setup' && isField && (
                        <>
                            <p className="text-xs text-[#3d4b61] leading-relaxed">
                                담임 {character.schoolData?.homeroomTeacher?.name || '선생님'}의 인솔로 도시 외곽 들판에 나가 실전 과제를 수행합니다.
                                이번 달 수업 1회로 인정되며, 한 달에 한 번 참여할 수 있습니다.
                            </p>
                            <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
                                <div className="p-2.5 rounded-xl bg-white border border-[#c3cdda]"><div className="text-lg">⚔</div>마물 처치</div>
                                <div className="p-2.5 rounded-xl bg-white border border-[#c3cdda]"><div className="text-lg">🌿</div>약초 채집</div>
                                <div className="p-2.5 rounded-xl bg-white border border-[#c3cdda]"><div className="text-lg">🚩</div>정찰 깃발</div>
                            </div>
                            <div className="text-[11px] text-[#5b6a82]">평가: 우수(STR·AGI·DEF +1, 평판 +12, 2,000G) · 양호(STR·AGI +1, 평판 +8, 1,200G) · 미흡(DEF +1, 평판 +3, 500G)</div>
                            {state.fieldPracticeDone && <div className="text-xs text-amber-700">이번 달 현장 실습은 이미 다녀왔습니다.</div>}
                        </>
                    )}

                    {step === 'setup' && !isField && (
                        <>
                            {!state.hasClub ? (
                                <div className="text-xs text-amber-700">동아리에 가입해야 대항전에 나갈 수 있습니다. 동아리동에서 먼저 가입하세요.</div>
                            ) : (
                                <>
                                    <p className="text-xs text-[#3d4b61] leading-relaxed">
                                        <b className="text-sky-700">{state.joinedClub}</b> 대표로 같은 나라 다른 도시 학교들과 3인 교류전을 치릅니다. 8강 → 4강 → 결승, 지면 그 자리에서 끝납니다. 학기마다 한 번 열립니다.
                                    </p>
                                    <div>
                                        <div className="text-xs font-bold text-[#3d4b61] mb-2 flex items-center gap-1.5"><Users size={14} className="text-sky-700" /> 함께 나갈 동아리 부원 2명</div>
                                        <div className="grid grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
                                            {clubMembers.slice(0, 8).map(m => (
                                                <button
                                                    key={m.id}
                                                    onClick={() => toggle(m.id)}
                                                    className={`p-2.5 rounded-xl border text-left text-xs ${partnerIds.includes(m.id) ? 'bg-sky-100 border-sky-400 text-sky-700' : 'bg-white border-[#c3cdda] text-[#3d4b61] hover:bg-[#e3e8ef]'}`}
                                                >
                                                    <div className="font-bold truncate">{m.name}</div>
                                                    <div className="text-[10px] text-[#5b6a82]">Lv.{m.level || 1} · 호감도 {m.affection || 0}</div>
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                    <div className="text-[11px] text-[#5b6a82]">
                                        보상: 동아리 기여도·평판·상금, 함께 뛴 부원 호감도, 상대 학교 주장과 친구 맺기. 우승하면 전용 장비 <b className="text-amber-700">{getClubTrophyName(state.joinedClub as ClubType)}</b>
                                    </div>
                                    {state.leagueDone && <div className="text-xs text-amber-700">이번 학기 대항전은 이미 치렀습니다.</div>}
                                </>
                            )}
                        </>
                    )}

                    {step === 'setup' && (
                        <button
                            disabled={!canStart}
                            onClick={() => (isField ? setStep('play') : startLeague())}
                            className={`w-full py-3 rounded-xl font-black text-sm ${canStart
                                ? isField ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950' : 'bg-gradient-to-r from-sky-500 to-indigo-500 text-white'
                                : 'bg-[#e3e8ef] text-[#6b7a90] cursor-not-allowed'}`}
                        >
                            {isField ? '🌲 실습 나가기' : '🏆 대항전 출전'}
                        </button>
                    )}

                    {step === 'done' && (
                        <div className="space-y-4 text-center py-2">
                            <div className="text-base font-black text-[#2b3648]">{isField ? '현장 실습 완료!' : '동아리 대항전 종료!'}</div>
                            <div className="p-3.5 rounded-xl bg-white border border-[#c3cdda] text-xs text-[#2b3648] font-bold flex items-center justify-center gap-2">
                                <CheckCircle2 size={16} className="text-emerald-700 shrink-0" />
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

export default MiddleSchoolEventModal;
