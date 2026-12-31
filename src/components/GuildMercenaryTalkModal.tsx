import React, { useState } from 'react';
import { Beer, ChevronRight, Coins, Handshake, Heart, MessageCircle, X } from 'lucide-react';
import { Character, Companion } from '../types';
import { COMBAT_STYLE_CONFIG } from '../constants';
import { resolveEntityRpgSprite } from '../services/rpgSpriteManifest';
import ActionResultModal, { ResultData } from './ActionResultModal';
import {
    CHAT_AFFECTION,
    chatWithMercenary,
    DRINK_AFFECTION,
    DRINK_COST,
    getGuildMercenaries,
    getHireBlockReason,
    getHireCost,
    getMercenaryGreeting,
    getMercenaryStory,
    getTreatLine,
    hasChattedToday,
    hasTreatedThisMonth,
    hireGuildMercenary,
    PERSUADE_OPTIONS,
    PersuadeKind,
    persuadeMercenary,
    treatMercenary,
    TRUST_AFFECTION
} from '../services/guildMercenaryService';

interface Props {
    character: Character;
    merc: Companion;
    nation: string;
    city: string;
    onClose: () => void;
    onUpdateCharacter: (newChar: Character, logMsg: string) => void;
}

/** 용병 길드에 머무는 용병과의 교류·영입 창 (길드 캔버스와 길드 창이 같이 쓴다) */
const GuildMercenaryTalkModal: React.FC<Props> = ({ character, merc: initialMerc, nation, city, onClose, onUpdateCharacter }) => {
    const merc = getGuildMercenaries(character, nation, city).find(m => m.id === initialMerc.id) || initialMerc;
    const [message, setMessage] = useState(() => getMercenaryGreeting(initialMerc));
    const [step, setStep] = useState<'talk' | 'persuade'>('talk');
    const [persuaded, setPersuaded] = useState<boolean | null>(null);
    const [result, setResult] = useState<ResultData | null>(null);

    const [portraitFailed, setPortraitFailed] = useState(false);
    const spriteUrl = resolveEntityRpgSprite(merc as any, character.currentLocation?.region, nation).url;

    const affection = merc.affection || 0;
    const chatted = hasChattedToday(character, nation, city, merc.id);
    const treated = hasTreatedThisMonth(character, nation, city, merc.id);
    const hireCost = getHireCost(merc);
    const blockReason = getHireBlockReason(character, merc);
    const style = merc.combatStyle ? COMBAT_STYLE_CONFIG[merc.combatStyle] : undefined;

    const handleChat = () => {
        setMessage(getMercenaryStory(merc));
        if (chatted) return;
        onUpdateCharacter(
            chatWithMercenary(character, nation, city, merc.id),
            `[용병 길드] ${merc.name}와(과) 이야기를 나눴습니다. (호감도 +${CHAT_AFFECTION})`
        );
    };

    const handleTreat = () => {
        if (treated || character.money < DRINK_COST) return;
        setMessage(getTreatLine(merc));
        onUpdateCharacter(
            treatMercenary(character, nation, city, merc.id),
            `[용병 길드] ${merc.name}에게 술 한잔을 대접했습니다. (-${DRINK_COST.toLocaleString()} G, 호감도 +${DRINK_AFFECTION})`
        );
    };

    const handlePersuade = (kind: PersuadeKind) => {
        const res = persuadeMercenary(merc, kind);
        setMessage(res.reply);
        setPersuaded(res.success);
        setStep('talk');
    };

    const handleHire = () => {
        if (result || !persuaded || blockReason) return;
        setResult({
            type: 'success',
            title: '용병 고용 성공',
            message: `${merc.name}이(가) 당신의 파티에 합류했습니다.`,
            items: [
                { label: '고용비', after: `${hireCost.toLocaleString()} G` },
                { label: '직업', after: '용병' },
                { label: '명성도', after: (merc.reputation || 0).toLocaleString() }
            ]
        });
        onUpdateCharacter(
            hireGuildMercenary(character, nation, city, merc),
            `[용병 고용] ${merc.name} (${merc.mercenaryRank}급) 영입 완료. (-${hireCost.toLocaleString()} G)`
        );
    };

    if (result) return <ActionResultModal data={result} onClose={onClose} />;

    const actionClass =
        'w-full p-3 rounded-xl border text-xs sm:text-sm font-bold text-left flex items-center gap-2.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed';

    return (
        <div className="game-overlay fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-in fade-in duration-150">
            <div className="border-2 border-[#2c4a73] p-[3px] shadow-[inset_0_0_0_2px_#f4f8fd,0_18px_50px_rgba(0,0,0,.65)] bg-[#cfd9e6]   rounded-2xl w-full max-w-lg  overflow-hidden flex flex-col max-h-[90vh]">
                <div className="bg-gradient-to-b from-[#8fc2f2] via-[#4d8bd3] to-[#2f66a8] border-b border-[#2c5488] shadow-[inset_0_1px_0_rgba(255,255,255,.55)] p-4     border-indigo-900/60 flex items-start gap-3 shrink-0">
                    {/* 초상화를 못 불러오면 맵에서 보던 도트 모습이 보인다 */}
                    <div
                        className="w-16 h-16 rounded-xl bg-[#eef1f6] border border-indigo-400 overflow-hidden shrink-0"
                        style={{ backgroundImage: `url(${spriteUrl})`, backgroundSize: '300% 400%', backgroundPosition: '50% 0%', imageRendering: 'pixelated' }}
                    >
                        {merc.visualUrl && !portraitFailed && (
                            <img src={merc.visualUrl} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" onError={() => setPortraitFailed(true)} />
                        )}
                    </div>
                    <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-base font-bold text-white [text-shadow:0_1px_0_#173a66]">{merc.name}</h3>
                            <span className="text-[10px] font-bold bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded border border-indigo-300">
                                {merc.mercenaryRank}급 용병
                            </span>
                        </div>
                        <p className="text-xs text-white [text-shadow:0_1px_0_#173a66] mt-1">
                            Lv.{merc.level} {merc.classType}
                            {style ? ` · ${style.label}` : ''} · 성향 {merc.personality}
                        </p>
                        <p className="text-xs text-white [text-shadow:0_1px_0_#173a66]">
                            {merc.gender} · {merc.age} · {merc.appearance} · 명성 {(merc.reputation || 0).toLocaleString()}
                        </p>
                    </div>
                    <button type="button" onClick={onClose} aria-label="닫기" className="shrink-0 w-7 h-6 flex items-center justify-center rounded-md border border-[#7a2417] bg-gradient-to-b from-[#ff9a7d] to-[#d9432a] text-white shadow-[inset_0_1px_0_rgba(255,255,255,.55)] cursor-pointer">
                        <X size={18} />
                    </button>
                </div>

                <div className="p-4 sm:p-5 space-y-4 overflow-y-auto custom-scrollbar">
                    <div>
                        <div className="flex items-center justify-between text-xs mb-1">
                            <span className="text-pink-700 font-bold flex items-center gap-1"><Heart size={12} /> 호감도 {affection}</span>
                            <span className="text-[#5b6a82]">{affection >= TRUST_AFFECTION ? '당신을 믿고 있습니다' : `${TRUST_AFFECTION}부터 어떤 설득이든 통합니다`}</span>
                        </div>
                        <div className="relative h-2 rounded-full bg-[#eef1f6] border border-[#c3cdda] overflow-hidden">
                            <div className="h-full bg-gradient-to-r from-pink-600 to-rose-400 transition-all duration-500" style={{ width: `${affection}%` }} />
                            <div className="absolute top-0 bottom-0 w-px bg-amber-300/80" style={{ left: `${TRUST_AFFECTION}%` }} />
                        </div>
                    </div>

                    <p className="bg-[#eef1f6] p-4 rounded-xl border border-[#c3cdda] text-sm text-[#2b3648] leading-relaxed">"{message}"</p>

                    {step === 'persuade' ? (
                        <div className="space-y-2">
                            <div className="text-xs text-[#5b6a82] font-bold">어떻게 설득할까요?</div>
                            {PERSUADE_OPTIONS.map(o => (
                                <button key={o.kind} type="button" onClick={() => handlePersuade(o.kind)} className={`${actionClass} bg-[#eef1f6] hover:bg-[#e3e8ef] border-[#c3cdda] hover:border-indigo-400 text-[#2b3648]`}>
                                    <span className="flex-1">"{o.text}"</span>
                                    <ChevronRight size={16} className="text-[#6b7a90] shrink-0" />
                                </button>
                            ))}
                            <button type="button" onClick={() => setStep('talk')} className="w-full py-2.5 rounded-xl bg-[#e3e8ef] hover:bg-[#e3e8ef] text-[#3d4b61] text-xs font-bold">돌아가기</button>
                        </div>
                    ) : (
                        <div className="space-y-2">
                            <button type="button" onClick={handleChat} className={`${actionClass} bg-[#eef1f6] hover:bg-[#e3e8ef] border-[#c3cdda] text-[#2b3648]`}>
                                <MessageCircle size={16} className="text-sky-700 shrink-0" />
                                <span className="flex-1">이야기 나누기</span>
                                <span className="text-xs text-[#5b6a82]">{chatted ? '오늘은 이미 친해졌습니다' : `호감도 +${CHAT_AFFECTION}`}</span>
                            </button>
                            <button type="button" onClick={handleTreat} disabled={treated || character.money < DRINK_COST} className={`${actionClass} bg-[#eef1f6] hover:bg-[#e3e8ef] border-[#c3cdda] text-[#2b3648]`}>
                                <Beer size={16} className="text-amber-700 shrink-0" />
                                <span className="flex-1">술 한잔 대접하기 ({DRINK_COST.toLocaleString()} G)</span>
                                <span className="text-xs text-[#5b6a82]">{treated ? '이번 달 완료' : character.money < DRINK_COST ? '골드 부족' : `호감도 +${DRINK_AFFECTION}`}</span>
                            </button>
                            {persuaded ? (
                                <button type="button" onClick={handleHire} disabled={Boolean(blockReason)} className={`${actionClass} justify-center bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 border-amber-400 text-white`}>
                                    <Coins size={16} /> 동료로 고용하기 ({hireCost.toLocaleString()} G)
                                </button>
                            ) : (
                                <button type="button" onClick={() => setStep('persuade')} className={`${actionClass} bg-indigo-100 hover:bg-indigo-100 border-indigo-400 text-indigo-700`}>
                                    <Handshake size={16} className="text-indigo-700 shrink-0" />
                                    <span className="flex-1">{persuaded === false ? '다시 설득하기' : '동료가 되어 달라고 설득하기'}</span>
                                    <span className="text-xs text-indigo-700">고용비 {hireCost.toLocaleString()} G</span>
                                </button>
                            )}
                            {blockReason && <p className="text-xs text-rose-700 bg-rose-100 border border-rose-300 rounded-xl p-3 leading-relaxed">{blockReason}</p>}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default GuildMercenaryTalkModal;
