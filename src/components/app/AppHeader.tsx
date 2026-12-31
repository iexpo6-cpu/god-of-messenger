/**
 * 게임 화면 상단 HUD: 우상단 기능·메뉴 버튼 묶음과 바로가기 바 (전투 중이 아닐 때만 표시).
 * App.tsx에서 JSX를 그대로 옮긴 컴포넌트다. 필요한 상태·함수는 같은 이름의 props로 받는다.
 */
import { Calendar, ChevronLeft, ChevronRight, Clock, Flame, Grid, Home, LogOut, Mail, Map as MapIcon, Menu, Newspaper, Radio, Save, ScrollText, Settings, ShieldAlert, Skull, Star, Target, User as UserIcon } from 'lucide-react';
import { isDevToolsAllowed } from '../../utils/devAccess';
import HeaderShortcuts, { type ShortcutId } from '../HeaderShortcuts';
import React from 'react';
import { type Character, type Companion } from '../../types';

export interface AppHeaderProps {
  sceneType: "creation" | "normal" | "combat" | "levelup";
  setIsTopButtonsCollapsed: React.Dispatch<React.SetStateAction<boolean>>;
  setIsMobileFunctionsOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsTopMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isTopButtonsCollapsed: boolean;
  unreadMailCount: number;
  setIsMobileHeaderCollapsed: React.Dispatch<React.SetStateAction<boolean>>;
  isMobileHeaderCollapsed: boolean;
  isMobileFunctionsOpen: boolean;
  setRequestedCharPanel: React.Dispatch<React.SetStateAction<{ panel: "stats" | "equip" | "inventory" | "companion"; nonce: number; }>>;
  setIsMobileMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setSkillBookTarget: React.Dispatch<React.SetStateAction<Character | Companion>>;
  setIsSkillBookOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsSocialOpen: React.Dispatch<React.SetStateAction<boolean>>;
  handleOpenRestModal: (initialDays?: number) => void;
  setIsMailboxOpen: React.Dispatch<React.SetStateAction<boolean>>;
  handleOpenBase: () => void;
  handleOpenCommunication: () => void;
  unclaimedSettlementCount: number;
  setIsBestiaryOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsEternalRivalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsQuestLogOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setMapMode: React.Dispatch<React.SetStateAction<"travel" | "relocate">>;
  setIsMapOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsTacticsOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsAppointmentListOpen: React.Dispatch<React.SetStateAction<boolean>>;
  character: Character;
  setIsReactionBoardOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsDashboardOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isTopMenuOpen: boolean;
  handleOpenDevMode: () => void;
  setSaveLoadMode: React.Dispatch<React.SetStateAction<"save" | "load">>;
  setIsSaveLoadOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsSettingsOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsExitModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  handleShortcutAction: (id: ShortcutId) => void;
}

const AppHeader: React.FC<AppHeaderProps> = (props) => {
  const {
    sceneType, setIsTopButtonsCollapsed, setIsMobileFunctionsOpen, setIsTopMenuOpen, isTopButtonsCollapsed, unreadMailCount,
    setIsMobileHeaderCollapsed, isMobileHeaderCollapsed, isMobileFunctionsOpen, setRequestedCharPanel, setIsMobileMenuOpen, setSkillBookTarget,
    setIsSkillBookOpen, setIsSocialOpen, handleOpenRestModal, setIsMailboxOpen, handleOpenBase, handleOpenCommunication,
    unclaimedSettlementCount, setIsBestiaryOpen, setIsEternalRivalOpen, setIsQuestLogOpen, setMapMode, setIsMapOpen,
    setIsTacticsOpen, setIsAppointmentListOpen, character, setIsReactionBoardOpen, setIsDashboardOpen, isTopMenuOpen,
    handleOpenDevMode, setSaveLoadMode, setIsSaveLoadOpen, setIsSettingsOpen, setIsExitModalOpen, handleShortcutAction,
  } = props;
  return (
    <>
                    {sceneType !== 'combat' && (
                        <>
                            {/* Unified Top-Right Buttons (기능 & 메뉴 & HeaderShortcuts) */}
                            <div className="absolute top-3 right-2 sm:top-4 sm:right-4 z-[48] flex flex-col items-end gap-1.5 sm:gap-2">
                                {/* Top Row: 즐찾 토글 & 기능 & 메뉴 버튼 (한 줄) */}
                                <div className="flex items-center gap-1.5 sm:gap-2 relative z-[140]">
                                    {/* 버튼 묶음 접기/펼치기 탭 */}
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setIsTopButtonsCollapsed(v => !v);
                                            setIsMobileFunctionsOpen(false);
                                            setIsTopMenuOpen(false);
                                        }}
                                        className={`relative h-10 sm:h-11 border rounded-xl flex items-center justify-center transition-all active:scale-95 cursor-pointer select-none bg-gradient-to-b from-white to-[#cdd5e0] border-[#2c5488] shadow-[inset_0_1px_0_rgba(255,255,255,.8),0_4px_12px_rgba(0,0,0,.35)] text-[#3d4b61] hover:border-amber-400 hover:brightness-105 ${isTopButtonsCollapsed ? 'w-9 sm:w-10' : 'w-6 sm:w-7'}`}
                                        title={isTopButtonsCollapsed ? '기능·메뉴 버튼 펼치기' : '기능·메뉴 버튼 접기'}
                                        aria-expanded={!isTopButtonsCollapsed}
                                    >
                                        {isTopButtonsCollapsed ? <ChevronLeft size={18} /> : <ChevronRight size={14} />}
                                        {isTopButtonsCollapsed && unreadMailCount > 0 && (
                                            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-red-600 border border-[#c3cdda]" />
                                        )}
                                    </button>
                                    {!isTopButtonsCollapsed && (<>
                                    {/* 0. 즐겨찾기 바로가기 펼치기/접기 */}
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setIsMobileHeaderCollapsed(v => !v);
                                            setIsMobileFunctionsOpen(false);
                                        }}
                                        className={`relative w-10 h-10 sm:w-11 sm:h-11 border rounded-xl flex items-center justify-center transition-all active:scale-95 cursor-pointer select-none ${!isMobileHeaderCollapsed ? 'bg-gradient-to-b from-[#ffd27a] to-[#f08c1d] border-[#a4560c] text-[#4a2400] shadow-[inset_0_1px_0_rgba(255,255,255,.7),0_4px_12px_rgba(0,0,0,.35)]' : 'bg-gradient-to-b from-white to-[#cdd5e0] border-[#2c5488] shadow-[inset_0_1px_0_rgba(255,255,255,.8),0_4px_12px_rgba(0,0,0,.35)] text-amber-700 hover:border-amber-400'}`}
                                        title={isMobileHeaderCollapsed ? '즐겨찾기 바로가기 펼치기' : '즐겨찾기 바로가기 접기'}
                                        aria-pressed={!isMobileHeaderCollapsed}
                                    >
                                        <Star size={16} className={!isMobileHeaderCollapsed ? 'fill-[#4a2400]' : ''} />
                                    </button>
                                    {/* 1. 기능 드롭다운 버튼 */}
                                    <div className="relative">
                                    <button 
                                        onClick={() => setIsMobileFunctionsOpen(!isMobileFunctionsOpen)} 
                                        className={`relative px-3 sm:px-3.5 py-2.5 sm:py-3 h-10 sm:h-11 border rounded-xl flex items-center gap-1.5 text-xs sm:text-sm font-bold transition-all active:scale-95 cursor-pointer select-none ${isMobileFunctionsOpen ? 'bg-gradient-to-b from-[#ffd27a] to-[#f08c1d] border-[#a4560c] text-[#4a2400] shadow-[inset_0_1px_0_rgba(255,255,255,.7),0_4px_12px_rgba(0,0,0,.35)] font-black' : 'bg-gradient-to-b from-white to-[#cdd5e0] border-[#2c5488] shadow-[inset_0_1px_0_rgba(255,255,255,.8),0_4px_12px_rgba(0,0,0,.35)] text-[#2b3648] hover:border-amber-400 hover:brightness-105'}`}
                                        title="기능 메뉴"
                                    >
                                        <Grid size={16} />
                                        <span className="hidden sm:inline">기능</span>
                                        {unreadMailCount > 0 && (
                                            <span className="bg-red-600 text-white text-[10px] font-mono px-1.5 py-0.5 rounded-full font-black min-w-[17px] text-center leading-tight shadow-md">
                                                {unreadMailCount > 99 ? '99+' : unreadMailCount}
                                            </span>
                                        )}
                                    </button>

                                    {isMobileFunctionsOpen && (
                                        <>
                                            {/* Transparent Backdrop Overlay */}
                                            <div className="fixed inset-0 z-[125]" onClick={() => setIsMobileFunctionsOpen(false)} />
                                            
                                            {/* Functions Dropdown Menu Items */}
                                            <div className="absolute right-0 mt-2 w-72 bg-[#f7f8fa] border-2 border-[#2c4a73] rounded-xl shadow-[inset_0_0_0_2px_#f4f8fd,0_18px_50px_rgba(0,0,0,.55)] overflow-hidden z-[130] p-3 animate-in fade-in slide-in-from-top-2 duration-150 backdrop-blur-md">
                                                <div className="text-[10px] text-amber-700 font-bold tracking-[0.2em] px-1.5 pb-2 border-b border-[#c3cdda] mb-2 flex items-center justify-between">
                                                    <span>신의 사자 기능</span>
                                                    <span className="text-[9px] bg-white border border-[#c3cdda] px-1.5 py-0.5 rounded-full text-[#5b6a82] tracking-normal">선택</span>
                                                </div>

                                                {/* 캐릭터 정보(시트) 드로어 열기 버튼 */}
                                                <div className="mb-2 space-y-1.5">
                                                    <button 
                                                        onClick={() => { setRequestedCharPanel(null); setIsMobileMenuOpen(true); setIsMobileFunctionsOpen(false); }} 
                                                        className="w-full p-2.5 text-amber-700 hover:text-amber-700 bg-gradient-to-r from-amber-500/20 to-amber-500/5 hover:from-amber-500/30 border border-amber-400 hover:border-amber-400 rounded-xl flex items-center gap-2 transition-all active:scale-95 text-xs font-bold cursor-pointer shadow-sm"
                                                    >
                                                        <UserIcon size={14} className="text-amber-700 shrink-0" />
                                                        <span>내 정보</span>
                                                    </button>
                                                    <div className="grid grid-cols-3 gap-1.5">
                                                        <button
                                                            onClick={() => { setSkillBookTarget(null); setIsSkillBookOpen(true); setIsMobileFunctionsOpen(false); }}
                                                            className="py-1.5 px-2 text-violet-700 hover:text-violet-700 bg-white hover:bg-violet-100 border border-[#c3cdda] hover:border-violet-400 rounded-lg text-[11px] font-bold cursor-pointer"
                                                        >
                                                            스킬
                                                        </button>
                                                        <button
                                                            onClick={() => { setRequestedCharPanel({ panel: 'stats', nonce: Date.now() }); setIsMobileMenuOpen(true); setIsMobileFunctionsOpen(false); }}
                                                            className="py-1.5 px-2 text-emerald-700 hover:text-emerald-700 bg-white hover:bg-emerald-100 border border-[#c3cdda] hover:border-emerald-400 rounded-lg text-[11px] font-bold cursor-pointer"
                                                        >
                                                            스탯
                                                        </button>
                                                        <button
                                                            onClick={() => { setRequestedCharPanel({ panel: 'inventory', nonce: Date.now() }); setIsMobileMenuOpen(false || true); setIsMobileFunctionsOpen(false); }}
                                                            className="py-1.5 px-2 text-amber-700 hover:text-amber-700 bg-white hover:bg-amber-100 border border-[#c3cdda] hover:border-amber-400 rounded-lg text-[11px] font-bold cursor-pointer"
                                                        >
                                                            아이템
                                                        </button>
                                                        <button
                                                            onClick={() => { setRequestedCharPanel({ panel: 'equip', nonce: Date.now() }); setIsMobileMenuOpen(true); setIsMobileFunctionsOpen(false); }}
                                                            className="py-1.5 px-2 text-sky-700 hover:text-sky-700 bg-white hover:bg-sky-100 border border-[#c3cdda] hover:border-sky-400 rounded-lg text-[11px] font-bold cursor-pointer"
                                                        >
                                                            장비
                                                        </button>
                                                        <button
                                                            onClick={() => { setIsSocialOpen(true); setIsMobileFunctionsOpen(false); }}
                                                            className="py-1.5 px-2 text-pink-700 hover:text-pink-700 bg-white hover:bg-pink-100 border border-[#c3cdda] hover:border-pink-400 rounded-lg text-[11px] font-bold cursor-pointer"
                                                        >
                                                            관계
                                                        </button>
                                                        <button
                                                            onClick={() => { setRequestedCharPanel({ panel: 'companion', nonce: Date.now() }); setIsMobileMenuOpen(true); setIsMobileFunctionsOpen(false); }}
                                                            className="py-1.5 px-2 text-cyan-700 hover:text-cyan-700 bg-white hover:bg-cyan-100 border border-[#c3cdda] hover:border-cyan-400 rounded-lg text-[11px] font-bold cursor-pointer"
                                                        >
                                                            동료
                                                        </button>
                                                    </div>
                                                </div>

                                                <div className="grid grid-cols-2 gap-2">
                                                    {/* 1. 휴식 */}
                                                    <button 
                                                        onClick={() => { handleOpenRestModal(1); setIsMobileFunctionsOpen(false); }} 
                                                        className="p-2.5 text-[#3d4b61] hover:text-indigo-700 bg-white hover:bg-[#e3e8ef] border border-[#c3cdda] hover:border-indigo-400 rounded-xl flex items-center gap-2 transition-all active:scale-95 text-xs font-bold cursor-pointer" 
                                                    >
                                                        <Clock size={14} className="text-indigo-700 shrink-0" />
                                                        <span>휴식</span>
                                                    </button>

                                                    {/* 2. 서신함 */}
                                                    <button 
                                                        onClick={() => { setIsMailboxOpen(true); setIsMobileFunctionsOpen(false); }} 
                                                        className="p-2.5 text-[#3d4b61] hover:text-amber-700 bg-white hover:bg-[#e3e8ef] border border-[#c3cdda] hover:border-amber-400 rounded-xl flex items-center justify-between transition-all active:scale-95 text-xs font-bold cursor-pointer" 
                                                    >
                                                        <div className="flex items-center gap-2">
                                                            <Mail size={14} className="text-amber-700 shrink-0" />
                                                            <span>서신함</span>
                                                        </div>
                                                        {unreadMailCount > 0 ? (
                                                            <span className="bg-amber-500 text-slate-950 text-[10px] font-mono px-1.5 py-0.5 rounded-full font-black">
                                                                {unreadMailCount}
                                                            </span>
                                                        ) : (
                                                            <span className="text-[10px] text-[#6b7a90] font-mono">0</span>
                                                        )}
                                                    </button>

                                                    {/* 3. 기지 */}
                                                    <button 
                                                        onClick={() => { handleOpenBase(); setIsMobileFunctionsOpen(false); }} 
                                                        className="p-2.5 text-[#3d4b61] hover:text-emerald-700 bg-white hover:bg-[#e3e8ef] border border-[#c3cdda] hover:border-emerald-400 rounded-xl flex items-center gap-2 transition-all active:scale-95 text-xs font-bold cursor-pointer" 
                                                    >
                                                        <Home size={14} className="text-emerald-700 shrink-0" />
                                                        <span>기지</span>
                                                    </button>

                                                    {/* 4. 차원 */}
                                                    <button 
                                                        onClick={() => { handleOpenCommunication(); setIsMobileFunctionsOpen(false); }} 
                                                        className="p-2.5 text-[#3d4b61] hover:text-blue-700 bg-white hover:bg-[#e3e8ef] border border-[#c3cdda] hover:border-blue-400 rounded-xl flex items-center justify-between transition-all active:scale-95 text-xs font-bold cursor-pointer" 
                                                    >
                                                        <div className="flex items-center gap-2">
                                                            <Radio size={14} className="text-blue-700 shrink-0" />
                                                            <span>차원</span>
                                                        </div>
                                                        {unclaimedSettlementCount > 0 && (
                                                            <span className="bg-emerald-500 text-slate-950 text-[10px] font-mono px-1.5 py-0.5 rounded-full font-black animate-pulse">
                                                                {unclaimedSettlementCount}
                                                            </span>
                                                        )}
                                                    </button>

                                                    {/* 5. 도감 */}
                                                    <button 
                                                        onClick={() => { setIsBestiaryOpen?.(true); setIsMobileFunctionsOpen(false); }} 
                                                        className="p-2.5 text-[#3d4b61] hover:text-red-700 bg-white hover:bg-[#e3e8ef] border border-[#c3cdda] hover:border-red-400 rounded-xl flex items-center gap-2 transition-all active:scale-95 text-xs font-bold cursor-pointer" 
                                                    >
                                                        <Skull size={14} className="text-red-700 shrink-0" />
                                                        <span>도감</span>
                                                    </button>

                                                    {/* 6. 라이벌 */}
                                                    <button 
                                                        onClick={() => { setIsEternalRivalOpen(true); setIsMobileFunctionsOpen(false); }} 
                                                        className="p-2.5 text-[#3d4b61] hover:text-rose-700 bg-white hover:bg-[#e3e8ef] border border-[#c3cdda] hover:border-rose-400 rounded-xl flex items-center gap-2 transition-all active:scale-95 text-xs font-bold cursor-pointer" 
                                                    >
                                                        <Flame size={14} className="text-rose-700 shrink-0" />
                                                        <span>라이벌</span>
                                                    </button>

                                                    {/* 7. 퀘스트 */}
                                                    <button 
                                                        onClick={() => { setIsQuestLogOpen(true); setIsMobileFunctionsOpen(false); }} 
                                                        className="p-2.5 text-[#3d4b61] hover:text-amber-700 bg-white hover:bg-[#e3e8ef] border border-[#c3cdda] hover:border-amber-400 rounded-xl flex items-center gap-2 transition-all active:scale-95 text-xs font-bold cursor-pointer" 
                                                    >
                                                        <ScrollText size={14} className="text-amber-700 shrink-0" />
                                                        <span>퀘스트</span>
                                                    </button>

                                                    {/* 8. 지도 */}
                                                    <button 
                                                        onClick={() => { setMapMode('travel'); setIsMapOpen(true); setIsMobileFunctionsOpen(false); }} 
                                                        className="p-2.5 text-[#3d4b61] hover:text-teal-700 bg-white hover:bg-[#e3e8ef] border border-[#c3cdda] hover:border-teal-400 rounded-xl flex items-center gap-2 transition-all active:scale-95 text-xs font-bold cursor-pointer" 
                                                    >
                                                        <MapIcon size={14} className="text-teal-700 shrink-0" />
                                                        <span>지도</span>
                                                    </button>

                                                    {/* 9. 전술 */}
                                                    <button 
                                                        onClick={() => { setIsTacticsOpen(true); setIsMobileFunctionsOpen(false); }} 
                                                        className="p-2.5 text-[#3d4b61] hover:text-purple-700 bg-white hover:bg-[#e3e8ef] border border-[#c3cdda] hover:border-purple-400 rounded-xl flex items-center gap-2 transition-all active:scale-95 text-xs font-bold cursor-pointer" 
                                                    >
                                                        <Target size={14} className="text-purple-700 shrink-0" />
                                                        <span>전술</span>
                                                    </button>

                                                    {/* 10. 약속 */}
                                                    <button 
                                                        onClick={() => { setIsAppointmentListOpen(true); setIsMobileFunctionsOpen(false); }} 
                                                        className="p-2.5 text-[#3d4b61] hover:text-pink-700 bg-white hover:bg-[#e3e8ef] border border-[#c3cdda] hover:border-pink-400 rounded-xl flex items-center justify-between transition-all active:scale-95 text-xs font-bold cursor-pointer" 
                                                    >
                                                        <div className="flex items-center gap-1.5 min-w-0">
                                                            <Calendar size={14} className="text-pink-700 shrink-0" />
                                                            <span>약속</span>
                                                        </div>
                                                        {((character.socialAppointments || []).filter(a => a.status === 'pending').length > 0) && (
                                                            <span className="bg-pink-600 text-white text-[10px] font-mono px-1.5 py-0.2 rounded-full font-black shrink-0">
                                                                {(character.socialAppointments || []).filter(a => a.status === 'pending').length}
                                                            </span>
                                                        )}
                                                    </button>

                                                    {/* 11. 기사 */}
                                                    <button 
                                                        onClick={() => { setIsReactionBoardOpen(true); setIsMobileFunctionsOpen(false); }} 
                                                        className="p-2.5 text-[#3d4b61] hover:text-sky-700 bg-white hover:bg-[#e3e8ef] border border-[#c3cdda] hover:border-sky-400 rounded-xl flex items-center gap-2 transition-all active:scale-95 text-xs font-bold cursor-pointer" 
                                                    >
                                                        <Newspaper size={14} className="text-sky-700 shrink-0" />
                                                        <span>기사</span>
                                                    </button>
                                                </div>

                                                {/* 9. 종합관리 (Spans full width) */}
                                                <button 
                                                    onClick={() => { setIsDashboardOpen(true); setIsMobileFunctionsOpen(false); }} 
                                                    className="w-full mt-2 p-2.5 text-[#3d4b61] hover:text-cyan-700 bg-white hover:bg-[#e3e8ef] border border-[#c3cdda] hover:border-cyan-400 rounded-xl flex items-center justify-center gap-2 transition-all active:scale-95 text-xs font-bold cursor-pointer" 
                                                >
                                                    <Grid size={14} className="text-cyan-700 shrink-0" />
                                                    <span>종합관리</span>
                                                </button>
                                            </div>
                                        </>
                                    )}
                                </div>

                                {/* 2. 메뉴 드롭다운 버튼 */}
                                <div className="relative">
                                    <button 
                                        title="메뉴"
                                        aria-label="메뉴"
                                        onClick={() => setIsTopMenuOpen(!isTopMenuOpen)} 
                                        className="px-3 sm:px-3.5 py-2.5 sm:py-3 h-10 sm:h-11 border bg-gradient-to-b from-white to-[#cdd5e0] border-[#2c5488] shadow-[inset_0_1px_0_rgba(255,255,255,.8),0_4px_12px_rgba(0,0,0,.35)] hover:border-amber-400 text-[#2b3648] hover:brightness-105 rounded-xl transition-all active:scale-95 flex items-center gap-1.5 font-bold text-xs sm:text-sm cursor-pointer select-none"
                                    >
                                        <Menu size={16} className="text-amber-700" />
                                        <span className="hidden sm:inline">메뉴</span>
                                    </button>

                                    {isTopMenuOpen && (
                                        <>
                                            {/* Transparent Backdrop Overlay */}
                                            <div className="fixed inset-0 z-[125]" onClick={() => setIsTopMenuOpen(false)} />
                                            
                                            {/* Dropdown Menu Items */}
                                            <div className="absolute right-0 mt-2 w-52 bg-[#f7f8fa] border-2 border-[#2c4a73] rounded-xl shadow-[inset_0_0_0_2px_#f4f8fd,0_18px_50px_rgba(0,0,0,.55)] backdrop-blur-md overflow-hidden z-[130] p-1.5 animate-in fade-in slide-in-from-top-2 duration-150">
                                                {/* 1. 운영자 (Operator) — 허용된 빌드에서만 노출 */}
                                                {isDevToolsAllowed() && (
                                                <button
                                                    onClick={() => { setIsTopMenuOpen(false); handleOpenDevMode(); }}
                                                    className="w-full px-3 py-2.5 rounded-xl text-left text-xs font-bold text-[#2b3648] hover:text-[#2b3648] hover:bg-[#e3e8ef] flex items-center gap-2.5 transition-colors cursor-pointer"
                                                >
                                                    <ShieldAlert size={14} className="text-red-700 shrink-0" />
                                                    <span>운영자</span>
                                                </button>
                                                )}

                                                {/* 2. 저장/로드 (Save/Load) */}
                                                <button 
                                                    onClick={() => { setIsTopMenuOpen(false); setSaveLoadMode('save'); setIsSaveLoadOpen(true); }} 
                                                    className="w-full px-3 py-2.5 rounded-xl text-left text-xs font-bold text-[#2b3648] hover:text-[#2b3648] hover:bg-[#e3e8ef] flex items-center gap-2.5 transition-colors cursor-pointer"
                                                >
                                                    <Save size={14} className="text-amber-700 shrink-0" />
                                                    <span>저장/로드</span>
                                                </button>

                                                {/* 3. 게임 설정 및 테마 */}
                                                <button 
                                                    onClick={() => { setIsTopMenuOpen(false); setIsSettingsOpen(true); }} 
                                                    className="w-full px-3 py-2.5 rounded-xl text-left text-xs font-bold text-[#2b3648] hover:text-[#2b3648] hover:bg-[#e3e8ef] flex items-center gap-2.5 transition-colors cursor-pointer"
                                                >
                                                    <Settings size={14} className="text-indigo-700 shrink-0 animate-spin-slow" />
                                                    <span>게임 설정 및 테마</span>
                                                </button>

                                                {/* Divider */}
                                                <div className="border-t border-[#c3cdda] my-1" />

                                                {/* 4. 종료 (Exit/Quit) */}
                                                <button 
                                                    onClick={() => { setIsTopMenuOpen(false); setIsExitModalOpen(true); }} 
                                                    className="w-full px-3 py-2.5 rounded-xl text-left text-xs font-bold text-red-700 hover:text-red-700 hover:bg-red-100 flex items-center gap-2.5 transition-colors cursor-pointer"
                                                >
                                                    <LogOut size={14} className="shrink-0" />
                                                    <span>종료</span>
                                                </button>
                                            </div>
                                        </>
                                    )}
                                </div>
                                    </>)}
                            </div>

                            {/* Bottom Row (메뉴 버튼 하단): 바로가기 바 (Header Shortcuts) */}
                            <div className={isMobileHeaderCollapsed || isTopButtonsCollapsed ? 'hidden' : 'block'}>
                                <HeaderShortcuts 
                                    unreadMailCount={unreadMailCount} 
                                    unclaimedSettlementCount={unclaimedSettlementCount}
                                    onAction={handleShortcutAction} 
                                />
                            </div>
                        </div>
                    </>
                    )}
    </>
  );
};

export default AppHeader;
