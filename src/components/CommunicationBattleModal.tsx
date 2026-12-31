import { gameConfirm } from '../services/gameDialog';
import React, { useState, useEffect } from 'react';
import { Character, Enemy } from '../types';
import { X, Sword, Copy, ClipboardPaste, ShieldAlert, Loader2, Zap, CheckCircle, Coins, Sparkles, FileText, ChevronDown, ChevronUp, Link, Users, RefreshCw, Trophy, AlertTriangle } from 'lucide-react';
import { generateBattleCode, parseBattleCode, calculateFinalStats } from '../utils';
import { publishDimensionShare, resolveDimensionCode } from '../services/dimensionShareService';
import { auth } from '../services/firebase';
import { isSupabaseConfigured } from '../services/supabaseClient';
import {
    DimensionBattleRoster,
    fetchBattleRosters,
    upsertMyBattleRoster,
    downloadBattleRosterPayload
} from '../services/dimensionMarketService';
import { GoogleDriveAuthPanel } from './GoogleDriveAuthPanel';
import { findOrCreateAppFolder, uploadTextFileToFolder, shareFileWithAnyone, getFileWebViewLink, fetchFileContentFromUrl, getCachedAccessToken } from '../services/googleDriveService';

interface Props {
    isOpen: boolean;
    onClose: () => void;
    character: Character;
    onStartBattle: (enemies: Enemy[], code: string) => void;
    onUpdateCharacter: (newChar: Character, logMsg: string) => void;
}

const CommunicationBattleModal: React.FC<Props> = ({ isOpen, onClose, character, onStartBattle, onUpdateCharacter }) => {
    const [activeTab, setActiveTab] = useState<'rosters' | 'export' | 'import'>('rosters');
    const [rosters, setRosters] = useState<DimensionBattleRoster[]>([]);
    const [rostersLoading, setRostersLoading] = useState(false);
    const [rosterSearch, setRosterSearch] = useState('');
    const [battleCode, setBattleCode] = useState('');
    const [rawFullCode, setRawFullCode] = useState('');
    const [showFullCode, setShowFullCode] = useState(false);
    const [importInput, setImportInput] = useState('');
    const [copyFeedback, setCopyFeedback] = useState(false);
    const [fullCopyFeedback, setFullCopyFeedback] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);
    const [loadingMessage, setLoadingMessage] = useState('배틀코드 생성 중...');
    
    // 구글 드라이브 관련 상태
    const [driveToken, setDriveToken] = useState<string | null>(() => getCachedAccessToken());
    const [driveShareLink, setDriveShareLink] = useState('');
    const [driveCopyFeedback, setDriveCopyFeedback] = useState(false);

    const supabaseReady = isSupabaseConfigured();
    const currentUid = auth.currentUser?.uid || character.id || 'local_player';

    const loadRosters = async () => {
        if (!supabaseReady) return;
        setRostersLoading(true);
        try {
            const list = await fetchBattleRosters();
            setRosters(list);
        } catch (err) {
            console.warn('[BattleRosters] 로드 실패:', err);
        } finally {
            setRostersLoading(false);
        }
    };

    useEffect(() => {
        if (isOpen) {
            setDriveToken(getCachedAccessToken());
            if (supabaseReady) loadRosters();
        }
    }, [isOpen]);

    const handleRegisterMyRoster = async () => {
        if (!supabaseReady) {
            alert('Supabase가 설정되지 않았습니다 (.env 확인 필요).');
            return;
        }
        setRostersLoading(true);
        try {
            const fullCode = generateBattleCode(character);
            const { finalStats } = calculateFinalStats(character);
            const cp = Math.floor((finalStats.str + finalStats.int + finalStats.def + finalStats.wis + finalStats.agi + finalStats.ctrl) * 10 + (finalStats.maxHp / 5));
            await upsertMyBattleRoster({
                ownerUid: currentUid,
                challengerName: character.name,
                level: character.level,
                combatPower: cp,
                shinryokuType: character.shinryokuType || '무속성',
                payloadJson: fullCode
            });
            alert('내 파티가 차원 배틀 목록에 성공적으로 등록/갱신되었습니다!');
            await loadRosters();
        } catch (err: any) {
            alert(err.message || '파티 등록 실패');
        } finally {
            setRostersLoading(false);
        }
    };

    const handleChallengeRoster = async (roster: DimensionBattleRoster) => {
        if (character.money < BATTLE_GOLD_COST) {
            alert(`골드가 부족합니다. (필요: ${BATTLE_GOLD_COST.toLocaleString()}G)`);
            return;
        }
        const currentCrystals = character.base?.resources.manaCrystal || 0;
        if (currentCrystals < BATTLE_CRYSTAL_COST) {
            alert(`마정석이 부족합니다. (필요: ${BATTLE_CRYSTAL_COST}개)`);
            return;
        }

        setIsProcessing(true);
        setLoadingMessage(`${roster.challenger_name}의 차원 파티 데이터 불러오는 중...`);
        try {
            const payload = await downloadBattleRosterPayload(roster.storage_path);
            const result = parseBattleCode(payload);
            const newChar = { ...character };
            newChar.money -= BATTLE_GOLD_COST;
            if (newChar.base) {
                newChar.base.resources.manaCrystal -= BATTLE_CRYSTAL_COST;
            }
            onUpdateCharacter(newChar, `[차원 배틀 목록] '${roster.challenger_name}'에게 도전합니다! (-${BATTLE_GOLD_COST.toLocaleString()}G / 마정석 -${BATTLE_CRYSTAL_COST})`);
            onStartBattle(result.enemies, payload);
            onClose();
        } catch (err: any) {
            alert(err.message || '차원 배틀 데이터 로드 실패');
        } finally {
            setIsProcessing(false);
        }
    };

    const BATTLE_GOLD_COST = 10000;
    const BATTLE_CRYSTAL_COST = 5;
    const EXPORT_CRYSTAL_COST = Math.max(1, character.level);

    if (!isOpen) return null;

    const handleGenerate = async () => {
        const currentCrystals = character.base?.resources.manaCrystal || 0;
        if (currentCrystals < EXPORT_CRYSTAL_COST) {
            alert(`마정석이 부족합니다. (필요: ${EXPORT_CRYSTAL_COST}개, 보유: ${currentCrystals}개)`);
            return;
        }

        setIsProcessing(true);
        setLoadingMessage('차원 배틀 데이터 생성 중...');
        setDriveShareLink('');

        try {
            // utils.ts의 generateBattleCode로 v3 스냅샷 Base64 생성
            const rawBase64Code = generateBattleCode(character);
            setRawFullCode(rawBase64Code);

            let shortCode = '';
            try {
                // dimensionShareService로 자동 숏코드 발급 (예: BT-XXXXXX)
                setLoadingMessage('차원 숏코드 등록 중...');
                shortCode = await publishDimensionShare('battle', rawBase64Code);
            } catch (err) {
                console.warn('[BattleModal] Firestore 숏코드 등록 실패, 기존 긴 코드로 진행합니다:', err);
                shortCode = '';
            }

            // 구글 드라이브 연동이 켜져 있다면, '신의 사자 RPG' 폴더에 백업 및 공유링크 생성
            let driveLink = '';
            if (driveToken) {
                try {
                    setLoadingMessage('구글 드라이브 폴더 확인 중...');
                    const folderId = await findOrCreateAppFolder(driveToken);
                    
                    setLoadingMessage('배틀 데이터 파일 업로드 중...');
                    const dateStr = character.currentDate || new Date().toISOString().split('T')[0];
                    const fileName = `${character.name}_배틀코드_${dateStr}.txt`;
                    const fileId = await uploadTextFileToFolder(driveToken, folderId, fileName, rawBase64Code);
                    
                    setLoadingMessage('누구나 읽기 권한 공유 설정 중...');
                    await shareFileWithAnyone(driveToken, fileId);
                    
                    setLoadingMessage('공유 링크 생성 중...');
                    driveLink = await getFileWebViewLink(driveToken, fileId);
                    setDriveShareLink(driveLink);
                } catch (driveErr: any) {
                    console.error('[BattleModal] 구글 드라이브 처리 실패:', driveErr);
                    alert(`구글 드라이브 업로드 중 오류가 발생했으나 배틀코드는 정상 발급되었습니다.\n사유: ${driveErr.message}`);
                }
            }

            const newChar = { ...character };
            if (newChar.base) {
                newChar.base.resources.manaCrystal -= EXPORT_CRYSTAL_COST;
            }
            // 발급된 코드 ID를 파싱해서 usedDimensionCodes에 추가하여 본인 코드 결투 방지
            const parsedData = parseBattleCode(rawBase64Code);
            newChar.usedDimensionCodes = [...(newChar.usedDimensionCodes || []), parsedData.id];
            
            const displayCode = shortCode || rawBase64Code;
            
            let logMsg = `[차원 배틀] 마정석 ${EXPORT_CRYSTAL_COST}개를 소모하여 배틀 코드(${shortCode ? shortCode : '기존 전체코드'})를 발급했습니다.`;
            if (driveLink) {
                logMsg += ` (구글 드라이브에도 백업 완료)`;
            }
            onUpdateCharacter(newChar, logMsg);
            setBattleCode(displayCode);
        } catch (e: any) {
            console.error(e);
            alert("배틀코드 생성 중 오류가 발생했습니다.");
        } finally {
            setIsProcessing(false);
            setLoadingMessage('배틀코드 생성 중...');
        }
    };

    const handleCopy = () => {
        if (!battleCode) return;
        navigator.clipboard.writeText(battleCode);
        setCopyFeedback(true);
        setTimeout(() => setCopyFeedback(false), 2000);
    };

    const handleCopyFull = () => {
        if (!rawFullCode) return;
        navigator.clipboard.writeText(rawFullCode);
        setFullCopyFeedback(true);
        setTimeout(() => setFullCopyFeedback(false), 2000);
    };

    const handleCopyDriveLink = () => {
        if (!driveShareLink) return;
        navigator.clipboard.writeText(driveShareLink);
        setDriveCopyFeedback(true);
        setTimeout(() => setDriveCopyFeedback(false), 2000);
    };

    const handleChallenge = async () => {
        const rawInput = importInput.trim();
        if (!rawInput) return alert("상대방의 배틀 숏코드, 전체 코드 또는 구글 드라이브 공유 링크를 입력해주세요.");
        
        const currentCrystals = character.base?.resources.manaCrystal || 0;
        if (character.money < BATTLE_GOLD_COST || currentCrystals < BATTLE_CRYSTAL_COST) {
            alert(`자금이 부족합니다. 차원 결투에는 ${BATTLE_GOLD_COST.toLocaleString()}골드와 마정석 ${BATTLE_CRYSTAL_COST}개가 필요합니다.`);
            return;
        }

        setIsProcessing(true);
        setLoadingMessage('차원 데이터 분석 및 동기화 중...');

        try {
            let targetBase64 = '';

            // 만약 구글 드라이브 주소(drive.google.com 또는 docs.google.com)가 감지되면
            if (rawInput.includes('drive.google.com') || rawInput.includes('docs.google.com')) {
                if (!driveToken) {
                    // 구글 드라이브 공유 파일 다운로드 시 로그인이 되어 있으면 더 정확합니다.
                    // 만약 로그인이 없어도 퍼블릭 API 등으로 시도할 수는 있지만, 드라이브 연동을 통해 토큰을 획득하는 것을 안내합니다.
                    const confirmLogin = await gameConfirm('입력하신 링크는 구글 드라이브 파일입니다.\n구글 드라이브 연동 데이터 다운로드를 위해 먼저 구글 계정 연결을 진행하시겠습니까?');
                    if (confirmLogin) {
                        setIsProcessing(false);
                        return;
                    }
                }
                setLoadingMessage('구글 드라이브에서 데이터 다운로드 중...');
                targetBase64 = await fetchFileContentFromUrl(driveToken || '', rawInput);
            } else {
                // 숏코드 또는 일반 Base64 코드 분석
                targetBase64 = await resolveDimensionCode(rawInput);
            }

            const result = parseBattleCode(targetBase64);
            
            if (character.usedDimensionCodes?.includes(result.id)) {
                alert("이미 사용되었거나 본인이 발급한 코드입니다. 다른 사자의 코드를 입력하십시오.");
                setIsProcessing(false);
                return;
            }

            const newChar = { ...character };
            newChar.money -= BATTLE_GOLD_COST;
            if (newChar.base) {
                newChar.base.resources.manaCrystal -= BATTLE_CRYSTAL_COST;
            }
            newChar.usedDimensionCodes = [...(newChar.usedDimensionCodes || []), result.id];

            onUpdateCharacter(newChar, `[차원 배틀] 중개료 ${BATTLE_GOLD_COST.toLocaleString()}G와 마정석 ${BATTLE_CRYSTAL_COST}개를 지불하고 차원 결투를 시작합니다.`);
            onStartBattle(result.enemies, targetBase64);
            onClose();
        } catch (e: any) {
            console.error(e);
            alert(e.message || "코드를 분석할 수 없습니다. 올바른 링크 또는 전체 코드가 맞는지 확인하세요.");
        } finally {
            setIsProcessing(false);
        }
    };

    const isShortCode = battleCode && battleCode.startsWith('BT-');

    return (
        <div className="game-overlay fixed inset-0 z-[110] flex items-center justify-center bg-black/90 backdrop-blur-md p-2 sm:p-4 animate-in fade-in">
            <div className="border-2 border-[#2c4a73] p-[3px] shadow-[inset_0_0_0_2px_#f4f8fd,0_18px_50px_rgba(0,0,0,.65)] bg-[#cfd9e6] border-2  w-full max-w-lg rounded-2xl sm:rounded-[2rem]  flex flex-col relative overflow-hidden max-h-[92vh]">
                {/* Header */}
                <div className="bg-gradient-to-b from-[#8fc2f2] via-[#4d8bd3] to-[#2f66a8] border-b border-[#2c5488] shadow-[inset_0_1px_0_rgba(255,255,255,.55)] p-3 sm:p-5  border-red-900/50 bg-red-950/20 flex justify-between items-center shrink-0">
                    <div className="flex items-center gap-2.5 sm:gap-3">
                        <div className="p-2 bg-red-600 rounded-xl text-white shadow-lg shrink-0">
                            <Sword size={18} className="animate-pulse sm:w-5 sm:h-5" />
                        </div>
                        <div>
                            <h2 className="text-base sm:text-lg font-bold text-white [text-shadow:0_1px_0_#173a66] font-cinzel tracking-wider">BATTLE CENTER</h2>
                            <p className="text-[9px] sm:text-[10px] text-white [text-shadow:0_1px_0_#173a66] font-bold uppercase tracking-widest">차원 드라이브 & 결투 연동</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="shrink-0 w-7 h-6 flex items-center justify-center rounded-md border border-[#7a2417] bg-gradient-to-b from-[#ff9a7d] to-[#d9432a] text-white shadow-[inset_0_1px_0_rgba(255,255,255,.55)] cursor-pointer">
                        <X size={18} className="shrink-0 w-7 h-6 flex items-center justify-center rounded-md border border-[#7a2417] bg-gradient-to-b from-[#ff9a7d] to-[#d9432a] text-white shadow-[inset_0_1px_0_rgba(255,255,255,.55)] cursor-pointer"/>
                    </button>
                </div>

                {/* Google Drive Auth Panel inside modal header area */}
                <div className="p-3 bg-[#eef1f6] border-b border-[#c3cdda] shrink-0">
                    <GoogleDriveAuthPanel onAuthChange={(token) => setDriveToken(token)} />
                </div>

                {/* Tabs */}
                <div className="flex bg-[#eef1f6] border-b border-[#c3cdda] shrink-0">
                    <button 
                        onClick={() => setActiveTab('rosters')} 
                        className={`flex-1 py-3 sm:py-3.5 text-xs font-bold transition-all border-b-2 flex items-center justify-center gap-1.5 ${activeTab === 'rosters' ? 'text-rose-700 border-rose-500 bg-white' : 'text-[#6b7a90] border-transparent hover:text-[#3d4b61]'}`}
                    >
                        <Users size={14}/> 배틀 목록
                    </button>
                    <button 
                        onClick={() => setActiveTab('export')} 
                        className={`flex-1 py-3 sm:py-3.5 text-xs font-bold transition-all border-b-2 flex items-center justify-center gap-1.5 ${activeTab === 'export' ? 'text-amber-700 border-amber-500 bg-white' : 'text-[#6b7a90] border-transparent hover:text-[#3d4b61]'}`}
                    >
                        <Zap size={14}/> 배틀코드 발급
                    </button>
                    <button 
                        onClick={() => setActiveTab('import')} 
                        className={`flex-1 py-3 sm:py-3.5 text-xs font-bold transition-all border-b-2 flex items-center justify-center gap-1.5 ${activeTab === 'import' ? 'text-red-700 border-red-500 bg-white' : 'text-[#6b7a90] border-transparent hover:text-[#3d4b61]'}`}
                    >
                        <Sword size={14}/> 코드 결투
                    </button>
                </div>

                {/* Body */}
                <div className="flex-1 overflow-y-auto custom-scrollbar p-3.5 sm:p-6 space-y-4">
                    {activeTab === 'rosters' ? (
                        <div className="space-y-3 animate-in fade-in">
                            {!supabaseReady && (
                                <div className="p-3 bg-amber-100 border border-amber-400 rounded-xl text-[11px] text-amber-700 flex items-start gap-2">
                                    <AlertTriangle size={16} className="text-amber-700 shrink-0 mt-0.5" />
                                    <div>
                                        <p className="font-bold">Supabase 배틀 목록 미연결</p>
                                        <p className="text-[#5b6a82] mt-0.5">.env 설정 전까지는 [배틀코드 발급] 및 [코드 결투] 탭을 이용해 주세요.</p>
                                    </div>
                                </div>
                            )}
                            <div className="flex flex-wrap items-center justify-between gap-2 bg-[#eef1f6] p-2.5 rounded-xl border border-[#c3cdda]">
                                <button
                                    onClick={handleRegisterMyRoster}
                                    disabled={!supabaseReady || rostersLoading}
                                    className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 disabled:opacity-40 text-white text-xs font-bold shadow flex items-center gap-1.5"
                                >
                                    <Trophy size={13} /> 내 파티 목록 등록/갱신
                                </button>
                                <button
                                    onClick={loadRosters}
                                    disabled={!supabaseReady || rostersLoading}
                                    className="px-2.5 py-1.5 rounded-lg bg-[#e3e8ef] hover:bg-[#e3e8ef] text-[#3d4b61] text-xs font-bold flex items-center gap-1 disabled:opacity-40"
                                >
                                    <RefreshCw size={12} className={rostersLoading ? 'animate-spin' : ''} /> 새로고침
                                </button>
                            </div>
                            <input
                                type="text"
                                value={rosterSearch}
                                onChange={(e) => setRosterSearch(e.target.value)}
                                placeholder="도전자 이름 또는 신력 속성 검색..."
                                className="w-full bg-[#eef1f6] border border-[#c3cdda] rounded-lg px-3 py-1.5 text-xs text-[#2b3648] outline-none focus:border-rose-500"
                            />
                            <div className="space-y-2 max-h-64 overflow-y-auto custom-scrollbar pr-1">
                                {rostersLoading ? (
                                    <div className="py-10 text-center text-[#5b6a82] text-xs flex flex-col items-center gap-2">
                                        <Loader2 size={20} className="animate-spin text-rose-700" />
                                        <span>차원 배틀 도전자 목록을 불러오는 중...</span>
                                    </div>
                                ) : rosters.filter(r => !rosterSearch.trim() || r.challenger_name.toLowerCase().includes(rosterSearch.toLowerCase()) || r.shinryoku_type.toLowerCase().includes(rosterSearch.toLowerCase())).length === 0 ? (
                                    <div className="py-10 text-center bg-[#eef1f6] rounded-xl border border-[#c3cdda] text-xs text-[#6b7a90]">
                                        등록된 차원 배틀 도전자가 없습니다.
                                    </div>
                                ) : (
                                    rosters
                                        .filter(r => !rosterSearch.trim() || r.challenger_name.toLowerCase().includes(rosterSearch.toLowerCase()) || r.shinryoku_type.toLowerCase().includes(rosterSearch.toLowerCase()))
                                        .map(r => {
                                            const isMine = r.owner_uid === currentUid;
                                            return (
                                                <div key={r.id} className="bg-[#eef1f6] border border-[#c3cdda] rounded-xl p-3 flex items-center justify-between gap-2">
                                                    <div className="min-w-0 flex-1">
                                                        <div className="flex items-center gap-1.5">
                                                            <span className="text-xs font-bold text-[#2b3648] truncate">{r.challenger_name}</span>
                                                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#e3e8ef] text-rose-700 font-bold">Lv.{r.level}</span>
                                                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#e3e8ef] text-cyan-700 font-bold">{r.shinryoku_type}</span>
                                                        </div>
                                                        <div className="flex items-center gap-3 mt-1 text-[10px] text-[#5b6a82]">
                                                            <span className="text-amber-700 font-bold">전투력 {Number(r.combat_power).toLocaleString()}</span>
                                                            <span>전적: {r.wins}승 {r.losses}패</span>
                                                        </div>
                                                    </div>
                                                    {isMine ? (
                                                        <span className="text-[10px] px-2.5 py-1.5 rounded-lg bg-[#e3e8ef] text-[#5b6a82] font-bold shrink-0">내 파티</span>
                                                    ) : (
                                                        <button
                                                            onClick={() => handleChallengeRoster(r)}
                                                            disabled={isProcessing}
                                                            className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold shadow shrink-0 active:scale-95"
                                                        >
                                                            도전하기
                                                        </button>
                                                    )}
                                                </div>
                                            );
                                        })
                                )}
                            </div>
                            <p className="text-[10px] text-[#6b7a90] text-center">
                                * 도전 시 중개료 {BATTLE_GOLD_COST.toLocaleString()}G + 마정석 {BATTLE_CRYSTAL_COST}개가 소모됩니다.
                            </p>
                        </div>
                    ) : activeTab === 'export' ? (
                        <div className="space-y-4 animate-in slide-in-from-left-2">
                            <p className="text-[11px] text-[#5b6a82] text-center leading-relaxed">
                                "구글 드라이브 연결 시 내 배틀 정보가 구글 클라우드에 텍스트 파일로 저장되며 공유 가능한 링크가 생성됩니다."
                            </p>
                            
                            {!battleCode ? (
                                <div className="space-y-3">
                                    <div className="bg-[#eef1f6] p-3 sm:p-4 rounded-xl border border-amber-300">
                                        <div className="flex justify-between text-xs">
                                            <span className="text-[#5b6a82]">발급 소모 마정석 (Lv * 1)</span>
                                            <span className={(character.base?.resources.manaCrystal || 0) >= EXPORT_CRYSTAL_COST ? 'text-purple-700 font-bold' : 'text-red-700 font-bold'}>
                                                {EXPORT_CRYSTAL_COST} / {character.base?.resources.manaCrystal || 0}
                                            </span>
                                        </div>
                                    </div>

                                    <button 
                                        onClick={handleGenerate} 
                                        disabled={isProcessing} 
                                        className="w-full py-6 sm:py-8 bg-[#eef1f6] border-2 border-dashed border-red-300 rounded-2xl flex flex-col items-center justify-center group hover:border-red-500 transition-all cursor-pointer"
                                    >
                                        {isProcessing ? (
                                            <>
                                                <Loader2 size={24} className="animate-spin text-red-700 mb-2"/>
                                                <span className="text-xs font-bold text-red-700 animate-pulse">{loadingMessage}</span>
                                            </>
                                        ) : (
                                            <>
                                                <Zap size={24} className="text-red-700 group-hover:scale-110 transition-transform mb-1.5"/>
                                                <span className="text-xs sm:text-sm font-bold text-[#2b3648]">구글 드라이브에 등록</span>
                                                <span className="text-[10px] text-[#6b7a90] mt-0.5">
                                                    {driveToken ? '구글 클라우드 자동 공유링크가 발급됩니다' : '기본 간편 숏코드가 발급됩니다'}
                                                </span>
                                            </>
                                        )}
                                    </button>
                                </div>
                            ) : (
                                <div className="space-y-3 animate-in zoom-in-95">
                                    {/* 구글 드라이브 링크가 생성된 경우 */}
                                    {driveShareLink && (
                                        <div className="bg-[#eef1f6] p-4 rounded-2xl border border-indigo-400 text-center space-y-2">
                                            <div className="flex items-center justify-center gap-1.5 text-[10px] text-indigo-700 font-black">
                                                <Link size={12} /> 구글 드라이브 공유 링크
                                            </div>
                                            <div className="text-xs font-mono text-indigo-700 break-all select-all py-1.5 px-2 bg-white rounded-lg border border-[#c3cdda]">
                                                {driveShareLink}
                                            </div>
                                            <button 
                                                onClick={handleCopyDriveLink}
                                                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl flex items-center justify-center gap-1.5 text-xs transition-colors"
                                            >
                                                {driveCopyFeedback ? <CheckCircle size={14} className="text-green-700"/> : <Copy size={14}/>}
                                                <span>{driveCopyFeedback ? '구글 드라이브 링크가 복사되었습니다!' : '구글 드라이브 링크 복사하기'}</span>
                                            </button>
                                        </div>
                                    )}

                                    {/* 숏코드 박스 */}
                                    {isShortCode && (
                                        <div className="bg-[#eef1f6] p-4 rounded-2xl border border-red-400 text-center space-y-2">
                                            <span className="text-[10px] text-[#5b6a82] uppercase font-bold tracking-wider">간편 배틀 숏코드</span>
                                            <div className="text-2xl sm:text-3xl font-mono font-bold text-amber-700 tracking-widest select-all py-1">
                                                {battleCode}
                                            </div>
                                            <p className="text-[10px] text-[#6b7a90]">상대방에게 6자리 숏코드를 전달하면 즉시 결투가 가능합니다.</p>
                                        </div>
                                    )}

                                    {/* 버튼들 */}
                                    {isShortCode && (
                                        <button 
                                            onClick={handleCopy} 
                                            className="w-full py-3 bg-red-700 hover:bg-red-600 active:scale-[0.98] text-white font-bold rounded-xl flex items-center justify-center gap-2 shadow-lg transition-all"
                                        >
                                            {copyFeedback ? <CheckCircle size={16} className="text-green-700"/> : <Copy size={16}/>}
                                            <span className="text-xs">{copyFeedback ? '숏코드가 복사되었습니다!' : '간편 숏코드 복사하기'}</span>
                                        </button>
                                    )}

                                    {/* 기존 전체 코드(Base64) 토글 아코디언 */}
                                    {rawFullCode && (
                                        <div className="bg-[#eef1f6] rounded-xl border border-[#c3cdda] p-3 space-y-2">
                                            <button 
                                                onClick={() => setShowFullCode(!showFullCode)} 
                                                className="w-full flex justify-between items-center text-xs font-bold text-[#3d4b61] hover:text-[#2b3648]"
                                            >
                                                <span className="flex items-center gap-1.5"><FileText size={13} className="text-red-700"/> 기존 전체 코드 (Base64 원본)</span>
                                                {showFullCode ? <ChevronUp size={14}/> : <ChevronDown size={14}/>}
                                            </button>
                                            {showFullCode && (
                                                <div className="space-y-2 animate-in fade-in pt-1">
                                                    <textarea 
                                                        readOnly 
                                                        value={rawFullCode} 
                                                        className="w-full h-20 bg-white border border-[#c3cdda] rounded-lg p-2 text-[10px] text-[#5b6a82] font-mono resize-none focus:outline-none"
                                                    />
                                                    <button 
                                                        onClick={handleCopyFull} 
                                                        className="w-full py-2 bg-[#e3e8ef] hover:bg-[#e3e8ef] text-[#2b3648] text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 transition-all"
                                                    >
                                                        {fullCopyFeedback ? <CheckCircle size={14} className="text-green-700"/> : <Copy size={14}/>}
                                                        {fullCopyFeedback ? '전체 코드 복사 완료!' : '기존 전체 코드 복사'}
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    <button 
                                        onClick={() => { setBattleCode(''); setRawFullCode(''); setDriveShareLink(''); setShowFullCode(false); }} 
                                        className="w-full py-1.5 text-[11px] text-[#6b7a90] hover:text-[#3d4b61] underline text-center"
                                    >
                                        새로 발급하기
                                    </button>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="space-y-3.5 animate-in slide-in-from-right-2">
                            <div className="relative">
                                <input 
                                    type="text"
                                    value={importInput} 
                                    onChange={(e) => setImportInput(e.target.value)} 
                                    placeholder="상대방의 구글드라이브 공유 링크, 숏코드, 또는 전체 코드를 입력..." 
                                    className="w-full bg-[#eef1f6] border border-[#c3cdda] rounded-xl px-3.5 py-3 text-xs sm:text-sm text-red-700 font-mono focus:border-red-500 outline-none transition-all shadow-inner" 
                                />
                                <ClipboardPaste size={16} className="absolute right-3.5 top-3.5 text-[#8d99ab]" />
                            </div>
                            
                            <div className="bg-[#eef1f6] p-3 rounded-xl border border-blue-300 shadow-inner">
                                <h4 className="text-[10px] text-blue-700 font-bold uppercase tracking-widest mb-2 flex items-center gap-1.5">
                                    <Zap size={11}/> 결투 입장 비용
                                </h4>
                                <div className="grid grid-cols-2 gap-2">
                                    <div className="bg-white p-2 rounded-lg border border-[#c3cdda] text-center">
                                        <span className="text-[9px] text-[#6b7a90] block">골드</span>
                                        <span className={`text-xs font-bold ${character.money >= BATTLE_GOLD_COST ? 'text-amber-700' : 'text-red-700'}`}>
                                            {BATTLE_GOLD_COST.toLocaleString()} G
                                        </span>
                                    </div>
                                    <div className="bg-white p-2 rounded-lg border border-[#c3cdda] text-center">
                                        <span className="text-[9px] text-[#6b7a90] block">마정석</span>
                                        <span className={`text-xs font-bold ${(character.base?.resources.manaCrystal || 0) >= BATTLE_CRYSTAL_COST ? 'text-purple-700' : 'text-red-700'}`}>
                                            {BATTLE_CRYSTAL_COST}개
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <div className="bg-red-100 p-2.5 rounded-xl border border-red-300 flex items-start gap-2">
                                <ShieldAlert size={15} className="text-red-700 shrink-0 mt-0.5" />
                                <div className="text-[10px] text-red-700 leading-tight">
                                    구글 드라이브 공유 링크를 붙여넣으면 클라우드로부터 직접 상대방의 전투 캐릭터 데이터를 연동하여 결투를 개시합니다.
                                </div>
                            </div>

                            <button 
                                onClick={handleChallenge} 
                                disabled={isProcessing} 
                                className="w-full py-3.5 bg-red-700 hover:bg-red-600 active:scale-[0.98] text-white font-bold rounded-xl shadow-xl flex items-center justify-center gap-2 transition-all cursor-pointer"
                            >
                                {isProcessing ? <Loader2 size={16} className="animate-spin"/> : <Sword size={16}/>}
                                <span className="text-xs sm:text-sm">{isProcessing ? loadingMessage : '차원 결투 개시'}</span>
                            </button>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="p-2.5 sm:p-3 bg-[#eef1f6] border-t border-[#c3cdda] flex justify-between items-center text-[10px] text-[#6b7a90] font-bold px-4 shrink-0">
                    <div className="flex gap-3">
                        <span className="flex items-center gap-1"><Coins size={11} className="text-amber-700"/> {character.money.toLocaleString()} G</span>
                        <span className="flex items-center gap-1"><Zap size={11} className="text-purple-700"/> {character.base?.resources.manaCrystal || 0}개</span>
                    </div>
                    <span className="text-indigo-700">구글 드라이브 클라우드 결투 연동</span>
                </div>
            </div>
        </div>
    );
};

export default CommunicationBattleModal;
