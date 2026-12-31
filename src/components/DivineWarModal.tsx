
import { gameConfirm } from '../services/gameDialog';
import React, { useState } from 'react';
import { Character, Enemy, CombatState } from '../types';
import { X, Flame, Skull, Sparkles, Sword, Coins, ShieldAlert, Crown, AlertTriangle, Loader2, Gift, Gem } from 'lucide-react';
import { DIVINE_WAR_CONSTANTS, generateDivineWarEnemies } from '../divineWarSystem';
import ActionResultModal, { ResultData } from './ActionResultModal';
import { buildDivineGiftScene } from '../services/worldAffairsStageScenes';
import { TEMPLE_MESSENGER_MAP, WORLD_GEOGRAPHY } from '../constants';
import DivineWarScene, { DivineWarSide } from './stage/DivineWarScene';
import StrategicMapCanvas, { getTempleStrategicPos, StrategicArrow, StrategicNode } from './map/StrategicMapCanvas';
import { getSuccessionTrialStatus, generateSuccessionTrialEnemies, SUCCESSION_TRIAL_TYPE } from '../services/guideEndingService';

interface Props {
    character: Character;
    targetId: 'god' | string;
    onClose: () => void;
    onUpdateCharacter: (newChar: Character, logMsg: string) => void;
    onBattle: (enemy: Enemy | Enemy[], combatType: CombatState['type'], source: string, city?: string, nation?: string) => void;
}

const DivineWarModal: React.FC<Props> = ({ character, targetId, onClose, onUpdateCharacter, onBattle }) => {
    const [activeTargetId, setActiveTargetId] = useState<'god' | string>(targetId);
    const [isProcessing, setIsProcessing] = useState(false);
    const [resultData, setResultData] = useState<ResultData | null>(null);
    /** 선포 장면. 끝나면 begin이 악명·전투를 반영한다 */
    const [scene, setScene] = useState<{ place: string; isGod: boolean; side: DivineWarSide; enemies: Enemy[]; begin: () => void } | null>(null);

    const isGod = activeTargetId === 'god' || activeTargetId === '신의 거처';
    const targetName = isGod ? "절대신 엘라" : activeTargetId;
    const relation = isGod 
        ? (character.divineRelations?.god || { affection: 0, status: '중립' })
        : (character.divineRelations?.temples?.[activeTargetId] || { affection: 0, status: '중립' });

    const handleSendGift = () => {
        const { GIFT_COST_GOLD, GIFT_COST_CRYSTAL } = DIVINE_WAR_CONSTANTS;
        const currentGold = character.money || 0;
        const currentCrystal = character.base?.resources?.manaCrystal || 0;

        if (currentGold < GIFT_COST_GOLD || currentCrystal < GIFT_COST_CRYSTAL) {
            alert(`친선 예물을 보내기 위한 자원이 부족합니다.\n필요 자원: 골드 ${(GIFT_COST_GOLD / 10000).toLocaleString()}만 G / 마정석 ${GIFT_COST_CRYSTAL.toLocaleString()}개\n현재 보유: 골드 ${currentGold.toLocaleString()} G / 마정석 ${currentCrystal.toLocaleString()}개`);
            return;
        }

        setIsProcessing(true);
        setTimeout(() => {
            const newChar = JSON.parse(JSON.stringify(character)) as Character;
            newChar.money -= GIFT_COST_GOLD;
            if (newChar.base) newChar.base.resources.manaCrystal -= GIFT_COST_CRYSTAL;

            const boost = 10;
            if (isGod) {
                if (!newChar.divineRelations) newChar.divineRelations = { god: { affection: 0, status: '중립' }, temples: {} };
                newChar.divineRelations.god.affection = Math.min(100, newChar.divineRelations.god.affection + boost);
            } else {
                if (!newChar.divineRelations) newChar.divineRelations = { god: { affection: 0, status: '중립' }, temples: {} };
                if (!newChar.divineRelations.temples[activeTargetId]) newChar.divineRelations.temples[activeTargetId] = { affection: 0, status: '중립' };
                newChar.divineRelations.temples[activeTargetId].affection = Math.min(100, newChar.divineRelations.temples[activeTargetId].affection + boost);
            }

            onUpdateCharacter(newChar, `[신성 친선] ${targetName}에게 골드 1,000만 G와 마정석 5,000개로 구성된 귀중한 예물 세트를 증정하여 유대를 다졌습니다. (친밀도 +${boost})`);
            setResultData({
                type: 'success',
                title: '친선 예물 증정 완료',
                message: `${targetName}에게 순금 보화와 고순도 마정석 예물 세트를 전달했습니다.\n상대의 기운이 온화해졌습니다.`,
                items: [
                    { label: '친밀도', before: relation.affection, after: relation.affection + boost },
                    { label: '소모 골드', after: `-${(GIFT_COST_GOLD / 10000).toLocaleString()}만 G` },
                    { label: '소모 마정석', after: `-${GIFT_COST_CRYSTAL.toLocaleString()}개` }
                ],
                stage: buildDivineGiftScene(character, targetName, isGod),
            });
            setIsProcessing(false);
        }, 800);
    };

    const handleStartInvasion = () => {
        const combatType: CombatState['type'] = isGod ? 'god_rebellion' : 'temple_invasion';
        let nation = "신계";
        let city = isGod ? "신의 거처" : activeTargetId;
        
        if (!isGod) {
            for (const r in WORLD_GEOGRAPHY) {
                for (const n in WORLD_GEOGRAPHY[r]) {
                    if (WORLD_GEOGRAPHY[r][n].cities.includes(activeTargetId)) {
                        nation = n;
                        break;
                    }
                }
            }
        }

        const enemies = generateDivineWarEnemies(isGod ? 'GOD' : 'TEMPLE', nation, city, character.level);
        setScene({ place: city, isGod, side: 'human', enemies, begin: () => beginInvasion(enemies, combatType, city, nation) });
    };

    const beginInvasion = (enemies: Enemy[], combatType: CombatState['type'], city: string, nation: string) => {
        const infamyGain = isGod ? DIVINE_WAR_CONSTANTS.GOD_REBELLION_INFAMY : DIVINE_WAR_CONSTANTS.TEMPLE_INVASION_INFAMY;
        
        const actualInfamy = relation.affection <= -100 ? 0 : infamyGain;

        const newChar = { ...character };
        newChar.infamy = (newChar.infamy || 0) + actualInfamy;

        // 신성 전쟁 개시 시 참가 동료들의 악명도도 함께 상승
        if (actualInfamy > 0) {
            newChar.companions = newChar.companions.map(c => ({
                ...c,
                infamy: (c.infamy || 0) + actualInfamy
            }));
            if (newChar.inactiveCompanions) {
                newChar.inactiveCompanions = newChar.inactiveCompanions.map(c => ({
                    ...c,
                    infamy: (c.infamy || 0) + actualInfamy
                }));
            }
        }
        
        if (isGod) {
            if (!newChar.divineRelations) newChar.divineRelations = { god: { affection: 0, status: '중립' }, temples: {} };
            newChar.divineRelations.god.affection = -100;
            newChar.divineRelations.god.status = "적대";
        } else {
            if (!newChar.divineRelations) newChar.divineRelations = { god: { affection: 0, status: '중립' }, temples: {} };
            if (!newChar.divineRelations.temples[activeTargetId]) newChar.divineRelations.temples[activeTargetId] = { affection: 0, status: '중립' };
            newChar.divineRelations.temples[activeTargetId].affection = -100;
            newChar.divineRelations.temples[activeTargetId].status = "적대";
        }

        onUpdateCharacter(newChar, `[${isGod ? '신의 반란' : '성전 침공'}] ${targetName}에 대한 무력 행사를 개시합니다!`);
        onBattle(enemies, combatType, targetName, city, nation);
        onClose();
    };

    // 신계의 길: 계승 시련 (엘라의 신뢰를 얻은 사자만)
    const trialStatus = getSuccessionTrialStatus(character);
    const isSucceeded = character.guide?.ending === 'succession';
    const handleStartSuccessionTrial = async () => {
        if (!trialStatus.available) return;
        if (!(await gameConfirm('절대신 엘라의 계승 시련에 도전합니다.\n이기면 엘라가 신좌를 넘겨주며 신계의 길이 끝납니다(계승 엔딩). 지면 언제든 다시 도전할 수 있습니다.'))) return;
        const enemies = generateSuccessionTrialEnemies();
        setScene({
            place: '신의 거처',
            isGod: true,
            side: 'trial',
            enemies,
            begin: () => {
                onUpdateCharacter({ ...character }, '[계승 시련] 절대신 엘라가 당신을 시험하기 위해 신좌에서 내려옵니다.');
                onBattle(enemies, SUCCESSION_TRIAL_TYPE, '계승 시련', '신의 거처', '신계');
                onClose();
            }
        });
    };

    const userGold = character.money || 0;
    const userCrystal = character.base?.resources?.manaCrystal || 0;
    const hasEnoughForGift = userGold >= DIVINE_WAR_CONSTANTS.GIFT_COST_GOLD && userCrystal >= DIVINE_WAR_CONSTANTS.GIFT_COST_CRYSTAL;

    if (scene) {
        return <DivineWarScene character={character} place={scene.place} isGod={scene.isGod} side={scene.side} enemies={scene.enemies} onDone={scene.begin} />;
    }

    return (
        <div className="game-overlay fixed inset-0 z-[170] flex items-center justify-center bg-black/90 backdrop-blur-md p-2 sm:p-4 animate-in fade-in duration-300">
            {resultData && <ActionResultModal data={resultData} onClose={() => { setResultData(null); onClose(); }} />}

            <div className={`border-2 border-[#2c4a73] p-[3px] shadow-[inset_0_0_0_2px_#f4f8fd,0_18px_50px_rgba(0,0,0,.65)] w-full max-w-5xl h-[92vh] sm:h-[85vh] rounded-3xl  shadow-2xl flex flex-col overflow-hidden relative transition-all duration-300 ${isGod ? 'bg-[#cfd9e6] ' : 'bg-[#cfd9e6] '}`}>
                
                {/* Header */}
                <div className={`bg-gradient-to-b from-[#8fc2f2] via-[#4d8bd3] to-[#2f66a8] border-b border-[#2c5488] shadow-[inset_0_1px_0_rgba(255,255,255,.55)] px-4 py-3.5 sm:px-6 sm:py-4  flex justify-between items-center shrink-0 ${isGod ? '    border-red-500/30' : '    border-indigo-500/30'}`}>
                    <div className="flex items-center gap-3">
                        <div className={`p-2.5 rounded-xl border ${isGod ? 'bg-red-100 border-red-400 text-red-700' : 'bg-indigo-100 border-indigo-400 text-indigo-700'}`}>
                            {isGod ? <Flame size={20} className="animate-pulse" /> : <Crown size={20} />}
                        </div>
                        <div>
                            <h2 className="text-base sm:text-lg font-bold text-white [text-shadow:0_1px_0_#173a66] tracking-tight">
                                {isGod ? '천계 반역 및 신성 외교' : '성전 외교 및 무력 침공'}
                            </h2>
                            <p className="text-[11px] text-white [text-shadow:0_1px_0_#173a66] font-medium">
                                {targetName}과의 의사결정
                            </p>
                        </div>
                    </div>
                    <button 
                        onClick={onClose} 
                        className="shrink-0 w-7 h-6 flex items-center justify-center rounded-md border border-[#7a2417] bg-gradient-to-b from-[#ff9a7d] to-[#d9432a] text-white shadow-[inset_0_1px_0_rgba(255,255,255,.55)] cursor-pointer"
                        aria-label="닫기"
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* Body Content: Strategic Map + Command Panel */}
                <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
                    <div className="w-full md:w-[52%] h-[250px] md:h-full border-b md:border-b-0 md:border-r border-[#c3cdda] shrink-0 flex flex-col">
                        {(() => {
                            const originCity = character.currentLocation?.city || '내 거점';
                            const templeList = Object.keys(TEMPLE_MESSENGER_MAP);
                            const nodes: StrategicNode[] = [
                                {
                                    id: 'ORIGIN_DIVINE_WAR',
                                    name: originCity,
                                    region: '신계',
                                    x: 50,
                                    y: 90,
                                    status: 'origin'
                                },
                                {
                                    id: 'god',
                                    name: '절대신 엘라 (신의 거처)',
                                    region: '신계',
                                    x: 50,
                                    y: 20,
                                    status: (character.divineRelations?.god?.affection || 0) <= -50 ? 'war' : (character.divineRelations?.god?.affection || 0) >= 50 ? 'alliance' : 'neutral',
                                    badge: '절대신'
                                }
                            ];
                            templeList.forEach((tName, idx) => {
                                const rel = character.divineRelations?.temples?.[tName];
                                const aff = rel?.affection || 0;
                                const pos = getTempleStrategicPos(tName, idx, templeList.length);
                                nodes.push({
                                    id: tName,
                                    name: tName,
                                    region: '신계',
                                    x: pos.x,
                                    y: pos.y,
                                    status: aff <= -50 ? 'war' : aff >= 50 ? 'alliance' : 'neutral'
                                });
                            });
                            const selectedMapId = isGod ? 'god' : activeTargetId;
                            const arrows: StrategicArrow[] = [
                                {
                                    fromId: 'ORIGIN_DIVINE_WAR',
                                    toId: selectedMapId,
                                    kind: relation.affection <= -50 ? 'war' : 'selected'
                                }
                            ];
                            return (
                                <StrategicMapCanvas
                                    nodes={nodes}
                                    arrows={arrows}
                                    selectedNodeId={selectedMapId}
                                    onSelectNode={(n) => setActiveTargetId(n.id)}
                                    realm="divine"
                                    title="신계 세력 · 전선 지도"
                                    legendItems={[
                                        { status: 'origin', label: '내 거점' },
                                        { status: 'alliance', label: '친선' },
                                        { status: 'neutral', label: '중립' },
                                        { status: 'war', label: '적대' }
                                    ]}
                                />
                            );
                        })()}
                    </div>
                    <div className="p-4 sm:p-6 space-y-5 flex-1 overflow-y-auto custom-scrollbar">
                    
                    {/* Status Display Card */}
                    <div className="bg-white p-4 rounded-2xl border border-[#c3cdda] text-center space-y-2">
                        <span className="text-[11px] text-[#5b6a82] font-medium block">현재 호감도 현황</span>
                        <div className="flex items-center justify-center gap-2">
                            <span className={`text-3xl font-mono font-bold ${relation.affection >= 0 ? 'text-pink-700' : 'text-red-700'}`}>
                                {relation.affection}
                            </span>
                            <span className="text-pink-700 text-xl">♥</span>
                        </div>
                        <div>
                            <span className={`inline-block px-3 py-0.5 rounded-full border text-xs font-bold ${relation.affection >= 50 ? 'bg-emerald-100 border-emerald-400 text-emerald-700' : relation.affection <= -50 ? 'bg-red-100 border-red-400 text-red-700' : 'bg-[#e3e8ef] border-[#c3cdda] text-[#3d4b61]'}`}>
                                {relation.status} 상태
                            </span>
                        </div>
                    </div>

                    <div className="space-y-4">
                        {/* Friendly Gift Option */}
                        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-emerald-400 hover:border-emerald-400 transition-all space-y-3">
                            <div className="flex justify-between items-start">
                                <div className="flex items-center gap-2.5">
                                    <div className="p-2 rounded-xl bg-emerald-100 border border-emerald-400 text-emerald-700">
                                        <Gift size={20} />
                                    </div>
                                    <div>
                                        <h3 className="text-xs sm:text-sm font-bold text-emerald-700">친선 예물 증정</h3>
                                        <span className="text-[10px] text-[#5b6a82]">순금 보화 및 고급 마정석 세트</span>
                                    </div>
                                </div>
                                <span className="text-xs font-bold text-emerald-700 bg-emerald-100 px-2.5 py-1 rounded-lg border border-emerald-400">
                                    친밀도 +10
                                </span>
                            </div>

                            <p className="text-xs text-[#3d4b61] leading-relaxed bg-[#eef1f6] p-3 rounded-xl border border-[#c3cdda]">
                                "1,000만 골드의 순금 보화와 고순도 마정석 5,000개로 구성된 최고급 예물 세트를 증정하여 유대를 두텁게 합니다."
                            </p>

                            {/* Required Resource Tags */}
                            <div className="grid grid-cols-2 gap-2 text-xs font-medium">
                                <div className={`p-2 rounded-xl border flex items-center justify-between ${userGold >= DIVINE_WAR_CONSTANTS.GIFT_COST_GOLD ? 'bg-[#eef1f6] border-amber-400 text-amber-700' : 'bg-red-100 border-red-400 text-red-700'}`}>
                                    <span className="flex items-center gap-1.5 text-[11px]">
                                        <Coins size={14} className="text-amber-700" /> 소모 골드
                                    </span>
                                    <span className="font-mono font-bold text-xs">1,000만 G</span>
                                </div>
                                <div className={`p-2 rounded-xl border flex items-center justify-between ${userCrystal >= DIVINE_WAR_CONSTANTS.GIFT_COST_CRYSTAL ? 'bg-[#eef1f6] border-cyan-400 text-cyan-700' : 'bg-red-100 border-red-400 text-red-700'}`}>
                                    <span className="flex items-center gap-1.5 text-[11px]">
                                        <Gem size={14} className="text-cyan-700" /> 소모 마정석
                                    </span>
                                    <span className="font-mono font-bold text-xs">5,000개</span>
                                </div>
                            </div>

                            <button 
                                onClick={handleSendGift}
                                disabled={isProcessing || !hasEnoughForGift}
                                className={`w-full py-3 rounded-xl font-bold text-xs sm:text-sm shadow-lg transition-all flex items-center justify-center gap-2 ${hasEnoughForGift ? 'bg-emerald-600 hover:bg-emerald-500 text-white active:scale-98' : 'bg-[#e3e8ef] !text-[#6b7a90] text-[#6b7a90] cursor-not-allowed'}`}
                            >
                                <Gift size={16} />
                                <span>친선 예물 세트 전송</span>
                            </button>
                        </div>

                        {/* 신계의 길: 계승 시련 */}
                        {isGod && !trialStatus.hidden && (
                            <div className="p-4 sm:p-5 rounded-2xl border bg-amber-100 border-amber-400 space-y-3">
                                <div className="flex items-center gap-2.5">
                                    <div className="p-2 rounded-xl bg-amber-100 border border-amber-400 text-amber-700">
                                        <Crown size={20} />
                                    </div>
                                    <div>
                                        <h3 className="text-xs sm:text-sm font-bold text-amber-700">계승 시련</h3>
                                        <span className="text-[10px] text-[#5b6a82]">신계의 길 · 계승 엔딩</span>
                                    </div>
                                </div>
                                <p className="text-xs text-[#3d4b61] leading-relaxed bg-[#eef1f6] p-3 rounded-xl border border-[#c3cdda]">
                                    "엘라가 자리를 이을 자를 직접 시험합니다. 반역전과 달리 전력을 다하지 않은 본래의 엘라와 싸우며, 이기면 엘라가 스스로 신좌를 넘겨줍니다. 악명은 오르지 않습니다."
                                </p>
                                {trialStatus.reasons.length > 0 && (
                                    <ul className="text-[11px] text-rose-700 space-y-0.5">
                                        {trialStatus.reasons.map(r => <li key={r}>• {r}</li>)}
                                    </ul>
                                )}
                                <button
                                    onClick={handleStartSuccessionTrial}
                                    disabled={!trialStatus.available || isProcessing}
                                    className={`w-full py-3 rounded-xl font-bold text-xs sm:text-sm shadow-lg transition-all flex items-center justify-center gap-2 ${trialStatus.available ? 'bg-amber-500 hover:bg-amber-400 text-slate-950' : 'bg-[#e3e8ef] text-[#6b7a90] cursor-not-allowed'}`}
                                >
                                    <Sparkles size={16} />
                                    <span>계승 시련에 도전</span>
                                </button>
                            </div>
                        )}

                        {/* Hostile Invasion Option */}
                        <div className={`p-4 sm:p-5 rounded-2xl border transition-all space-y-3 ${isGod ? 'bg-red-100 border-red-400 hover:border-red-400' : 'bg-white border-[#c3cdda] hover:border-red-400'}`}>
                            <div className="flex justify-between items-start">
                                <div className="flex items-center gap-2.5">
                                    <div className="p-2 rounded-xl bg-red-100 border border-red-400 text-red-700">
                                        <Sword size={20} />
                                    </div>
                                    <div>
                                        <h3 className="text-xs sm:text-sm font-bold text-red-700">
                                            {isGod ? '천계 반역 선포' : '성전 무력 침공'}
                                        </h3>
                                        <span className="text-[10px] text-[#5b6a82]">적대적 결전 개시</span>
                                    </div>
                                </div>
                                <span className="text-xs font-bold text-red-700 bg-red-100 px-2.5 py-1 rounded-lg border border-red-400">
                                    {isGod ? '천계 전복' : '성전 약탈'}
                                </span>
                            </div>

                            <p className="text-xs text-[#3d4b61] leading-relaxed bg-[#eef1f6] p-3 rounded-xl border border-[#c3cdda]">
                                {isGod 
                                    ? "신의 권위에 정면으로 도전합니다. 승리 시 창조신의 권능(모든 능력치 +10만)을 차지하지만, 패배 시 성전의 위엄이 실추됩니다." 
                                    : "성전의 사자와 수호수에게 도전합니다. 승리 시 성전 인원을 포섭하고 막대한 위엄을 과시합니다."}
                            </p>

                            <div className="bg-[#eef1f6] p-3 rounded-xl border border-[#c3cdda] space-y-1.5 text-[11px]">
                                <div className="flex justify-between items-center text-red-700 font-medium">
                                    <span className="flex items-center gap-1">
                                        <ShieldAlert size={12} /> 예상 악명 상승
                                    </span>
                                    <span className="font-mono font-bold">+{isGod ? '10,000' : '500'}</span>
                                </div>
                                <div className="flex justify-between items-center text-amber-700 font-medium">
                                    <span className="flex items-center gap-1">
                                        <AlertTriangle size={12} /> 패배 시 위엄 감소
                                    </span>
                                    <span className="font-mono font-bold">{isGod ? '-5,000' : '-2,000'}</span>
                                </div>
                                {isGod && (
                                    <div className="flex justify-between items-center text-emerald-700 font-medium">
                                        <span className="flex items-center gap-1">
                                            <Sparkles size={12} /> 승리 시 보상
                                        </span>
                                        <span className="font-mono font-bold">전능력치 +100,000</span>
                                    </div>
                                )}
                            </div>

                            {isGod && isSucceeded && (
                                <p className="text-[11px] text-amber-700 font-bold">엘라는 이미 당신에게 신좌를 넘겼습니다. 더 이상 반역할 대상이 없습니다.</p>
                            )}
                            <button
                                onClick={handleStartInvasion}
                                disabled={isProcessing || (isGod && isSucceeded)}
                                className={`w-full py-3 rounded-xl font-bold text-xs sm:text-sm shadow-lg transition-all flex items-center justify-center gap-2 active:scale-98 ${isGod ? 'bg-red-600 hover:bg-red-500 text-white' : 'bg-red-600 hover:bg-red-500 text-white border border-red-700'}`}
                            >
                                <Skull size={16} />
                                <span>{isGod ? '신에 대한 반역 개시' : '성전 침공 명령'}</span>
                            </button>
                        </div>
                    </div>
                </div>
                </div>

                {/* Loading Overlay */}
                {isProcessing && (
                    <div className="absolute inset-0 bg-black/80 z-[180] flex flex-col items-center justify-center gap-3">
                        <Loader2 size={36} className="animate-spin text-amber-700" />
                        <p className="text-white text-xs font-bold tracking-wider animate-pulse">의사 결정을 전달하는 중입니다...</p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default DivineWarModal;

