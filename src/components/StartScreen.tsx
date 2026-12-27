
import { gameConfirm } from '../services/gameDialog';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Key, AlertCircle, ExternalLink, CheckCircle, Eye, EyeOff, Loader2, Trash2, Save as SaveIcon, User as UserIcon, LogOut, ChevronRight, X, Music, Cloud, Settings } from 'lucide-react';
import { getSaveSlotKey, getSavePrefix } from '../utils';
import { GameStorage } from '../storage';
import { User } from 'firebase/auth';
import { googleSignIn } from '../services/googleDriveService';
import { BgmVolumeControl } from './common/BgmVolumeControl';
import LegalDocModal, { LegalDocId } from './title/LegalDocModal';

/**
 * 시작(타이틀) 화면
 * - 배경 그림: assets/visuals/title/title_bg.jpg 를 넣으면 그걸 쓰고, 없으면 신계 배경으로 대신한다
 * - 로고 그림: assets/visuals/title/title_logo.png 를 넣으면 글자 로고 대신 그 그림을 쓴다
 * - 오른쪽 세로 메뉴: 이어하기(가장 최근 저장) · 새 게임 · 불러오기 · 설정 (↑↓ + Enter 로도 고를 수 있음)
 */
const TITLE_BG = 'assets/visuals/title/title_bg.jpg';
const TITLE_BG_FALLBACK = 'assets/visuals/backgrounds/shingye/shingye_god_abode.jpg';
const TITLE_LOGO = 'assets/visuals/title/title_logo.png';

interface Props {
  onNewGame: () => void;
  /** 저장/불러오기 창 열기 */
  onContinue: () => void;
  /** 가장 최근 저장 슬롯을 바로 불러오기 */
  onContinueSlot?: (slotNum: number) => void;
  currentUser: User | null;
  onOpenAuth: (mode: 'login' | 'signup') => void;
  onLogout: () => void;
  /** 불러오기 창 등 다른 창이 위에 떠 있으면 메뉴 키보드 조작을 멈춘다 */
  keysDisabled?: boolean;
}

interface LatestSave {
  slot: number;
  name: string;
  level?: number;
  place?: string;
  gameDate?: string;
  savedAt: number;
}

type MenuId = 'continue' | 'new' | 'load' | 'settings';

const StartScreen: React.FC<Props> = ({ onNewGame, onContinue, onContinueSlot, currentUser, onLogout, keysDisabled }) => {
  const [hasSaveData, setHasSaveData] = useState(false);
  const [latestSave, setLatestSave] = useState<LatestSave | null>(null);
  const [isKeySelected, setIsKeySelected] = useState(false);
  const [showManualInput, setShowManualInput] = useState(false);
  const [manualKey, setManualKey] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [legalDoc, setLegalDoc] = useState<LegalDocId | null>(null);
  const [bgSrc, setBgSrc] = useState(TITLE_BG);
  const [hasLogoImage, setHasLogoImage] = useState(true);
  const [focused, setFocused] = useState<MenuId>('new');

  const checkKeyStatus = async () => {
    const storedKey = localStorage.getItem('shinryoku_manual_api_key');
    if (storedKey) {
        setManualKey(storedKey);
        setIsKeySelected(true);
        return;
    }
    if (window.aistudio && window.aistudio.hasSelectedApiKey) {
      const selected = await window.aistudio.hasSelectedApiKey();
      if (selected) {
          setIsKeySelected(true);
          return;
      }
    }
    if (process.env.API_KEY) {
        setIsKeySelected(true);
    } else {
        setIsKeySelected(false);
    }
  };

  useEffect(() => {
    const init = async () => {
        await checkKeyStatus();

        // 1. LocalStorage 마이그레이션 실행
        await GameStorage.migrateFromLocalStorage(getSavePrefix());

        // 2. IndexedDB 데이터 체크
        const slots = await GameStorage.keys();
        const hasAnySave = slots.some(k => k.includes('_save_'));
        setHasSaveData(hasAnySave);
        if (hasAnySave) setFocused('continue');

        setIsInitializing(false);

        // 3. 가장 최근 저장(자동 저장 포함)을 찾아 '이어하기'에 보여 준다
        if (hasAnySave) {
            let best: LatestSave | null = null;
            for (let n = 0; n <= 10; n++) {
                try {
                    const data: any = await GameStorage.get(getSaveSlotKey(n));
                    const ch = data?.character;
                    if (!ch) continue;
                    const savedAt = data.timestamp ? new Date(data.timestamp).getTime() : 0;
                    if (!best || savedAt > best.savedAt) {
                        best = {
                            slot: n,
                            name: ch.name || '이름 없는 사자',
                            level: ch.level,
                            place: ch.currentLocation?.city || ch.currentLocation?.nation,
                            gameDate: ch.currentDate,
                            savedAt,
                        };
                    }
                } catch {}
            }
            setLatestSave(best);
            // 예전 35MB 슬롯은 한가할 때 한 번 가볍게 바꿔서 다음부터 이 화면이 빨리 열리게 한다
            GameStorage.lightenLegacySlots().catch(() => { /* 다음 실행 때 다시 */ });
        }
    };

    init();

    const handleKeyReset = () => {
      setIsKeySelected(false);
      setShowManualInput(true);
      setIsSettingsOpen(true);
    };
    window.addEventListener('gemini-api-key-reset', handleKeyReset);
    return () => window.removeEventListener('gemini-api-key-reset', handleKeyReset);
  }, []);

  const handleOpenKeySelector = async () => {
      if (window.aistudio && window.aistudio.openSelectKey) {
          await window.aistudio.openSelectKey();
          setIsKeySelected(true);
          checkKeyStatus();
      } else {
          setShowManualInput(true);
      }
  };

  const handleSaveManualKey = () => {
      if (manualKey.trim().length < 20) {
          alert("올바른 API 키 형식이 아닙니다.");
          return;
      }
      localStorage.setItem('shinryoku_manual_api_key', manualKey.trim());
      setIsKeySelected(true);
      setShowManualInput(false);
      alert("API 키가 브라우저에 안전하게 저장되었습니다.");
  };

  const handleClearKey = async () => {
      if (await gameConfirm("저장된 API 키를 삭제하시겠습니까?")) {
          localStorage.removeItem('shinryoku_manual_api_key');
          setManualKey('');
          setIsKeySelected(false);
          checkKeyStatus();
      }
  };

  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const handleGoogleSignIn = async () => {
    setIsLoggingIn(true);
    try {
      const res = await googleSignIn();
      if (res) {
        alert("구글 연동 로그인이 완료되었습니다!");
      }
    } catch (err: any) {
      alert(`구글 연동 로그인 실패: ${err.message || err}`);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const menu = useMemo(() => {
      const items: { id: MenuId; label: string; sub?: string; disabled?: boolean }[] = [];
      if (hasSaveData) {
          const s = latestSave;
          const sub = s
              ? [s.name, s.level ? `Lv.${s.level}` : '', s.place || '', s.gameDate || ''].filter(Boolean).join(' · ')
              : '최근 저장을 찾는 중...';
          items.push({ id: 'continue', label: '이어하기', sub });
      }
      items.push({ id: 'new', label: '새 게임' });
      items.push({ id: 'load', label: '불러오기', sub: hasSaveData ? undefined : '저장 파일·클라우드에서 가져오기' });
      items.push({ id: 'settings', label: '설정' });
      return items;
  }, [hasSaveData, latestSave]);

  const activate = useCallback((id: MenuId) => {
      if (id === 'continue') {
          if (latestSave && onContinueSlot) onContinueSlot(latestSave.slot);
          else onContinue();
      } else if (id === 'new') onNewGame();
      else if (id === 'load') onContinue();
      else setIsSettingsOpen(true);
  }, [latestSave, onContinueSlot, onContinue, onNewGame]);

  // ↑↓로 메뉴 이동, Enter로 선택 (설정 창이 열려 있으면 Esc로 닫기)
  useEffect(() => {
      if (isInitializing || keysDisabled || legalDoc) return;
      const onKey = (e: KeyboardEvent) => {
          const tag = (e.target as HTMLElement)?.tagName;
          if (tag === 'INPUT' || tag === 'TEXTAREA') return;
          if (isSettingsOpen) {
              if (e.key === 'Escape') setIsSettingsOpen(false);
              return;
          }
          const idx = menu.findIndex(m => m.id === focused);
          if (e.key === 'ArrowDown') {
              e.preventDefault();
              setFocused(menu[(idx + 1) % menu.length].id);
          } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setFocused(menu[(idx - 1 + menu.length) % menu.length].id);
          } else if (e.key === 'Enter') {
              e.preventDefault();
              activate(focused);
          }
      };
      window.addEventListener('keydown', onKey);
      return () => window.removeEventListener('keydown', onKey);
  }, [isInitializing, keysDisabled, legalDoc, isSettingsOpen, menu, focused, activate]);

  // 떠다니는 빛 알갱이·깃털 (한 번만 배치)
  const motes = useMemo(
      () => Array.from({ length: 26 }, (_, i) => ({
          left: Math.random() * 100,
          size: 2 + Math.random() * 4,
          delay: -Math.random() * 18,
          duration: 14 + Math.random() * 14,
          drift: (Math.random() - 0.5) * 120,
          feather: i % 6 === 0,
      })),
      []
  );

  if (isInitializing) {
    return (
        <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-amber-300">
            <Loader2 className="animate-spin mb-4" size={40} />
            <p className="font-cinzel tracking-[0.3em] text-sm animate-pulse">MESSENGER OF GOD</p>
        </div>
    );
  }

  return (
    <div className="relative min-h-[100dvh] w-full overflow-hidden bg-slate-950 text-slate-100 font-sans select-none">
        <style>{`
            @keyframes title-kenburns { 0% { transform: scale(1.04) translate(0,0); } 50% { transform: scale(1.12) translate(-1.5%, -1%); } 100% { transform: scale(1.04) translate(0,0); } }
            @keyframes title-rays { 0% { transform: rotate(-4deg); opacity: .55; } 50% { transform: rotate(4deg); opacity: .85; } 100% { transform: rotate(-4deg); opacity: .55; } }
            @keyframes title-mote { 0% { transform: translate(0, 0); opacity: 0; } 10% { opacity: .9; } 90% { opacity: .7; } 100% { transform: translate(var(--drift), 105vh); opacity: 0; } }
            @keyframes title-logo-in { 0% { opacity: 0; transform: translateY(-12px); filter: blur(6px); } 100% { opacity: 1; transform: none; filter: none; } }
            @keyframes title-menu-in { 0% { opacity: 0; transform: translateX(24px); } 100% { opacity: 1; transform: none; } }
            @keyframes title-shine { 0% { background-position: -200% 0; } 100% { background-position: 200% 0; } }
        `}</style>

        {/* 배경 그림 (천천히 다가갔다 멀어짐) */}
        <img
            src={bgSrc}
            alt=""
            onError={() => { if (bgSrc !== TITLE_BG_FALLBACK) setBgSrc(TITLE_BG_FALLBACK); }}
            className="absolute inset-0 w-full h-full object-cover"
            style={{ animation: 'title-kenburns 40s ease-in-out infinite', transformOrigin: '35% 40%' }}
            draggable={false}
        />

        {/* 하늘에서 내려오는 빛줄기 */}
        <div
            className="absolute -top-1/3 left-[8%] w-[70%] h-[140%] pointer-events-none mix-blend-screen"
            style={{
                background: 'conic-gradient(from 180deg at 50% 0%, transparent 0deg, rgba(255,236,170,.0) 150deg, rgba(255,236,170,.22) 165deg, rgba(255,250,220,.05) 172deg, rgba(255,236,170,.2) 180deg, rgba(255,250,220,.04) 188deg, rgba(255,236,170,.18) 196deg, transparent 210deg, transparent 360deg)',
                transformOrigin: '50% 0%',
                animation: 'title-rays 16s ease-in-out infinite',
            }}
        />

        {/* 떠다니는 빛 알갱이·깃털 */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
            {motes.map((m, i) => (
                <span
                    key={i}
                    className="absolute -top-8"
                    style={{
                        left: `${m.left}%`,
                        width: m.feather ? 10 : m.size,
                        height: m.feather ? 18 : m.size,
                        borderRadius: m.feather ? '60% 60% 50% 50% / 80% 80% 20% 20%' : '9999px',
                        background: m.feather ? 'linear-gradient(180deg, rgba(255,255,255,.95), rgba(255,240,200,.55))' : 'rgba(255,240,190,.9)',
                        boxShadow: m.feather ? '0 0 6px rgba(255,255,255,.6)' : '0 0 8px 2px rgba(255,220,140,.6)',
                        ['--drift' as any]: `${m.drift}px`,
                        animation: `title-mote ${m.duration}s linear ${m.delay}s infinite`,
                    }}
                />
            ))}
        </div>

        {/* 읽기 좋게: 오른쪽으로 갈수록 어둡게, 아래쪽도 살짝 */}
        <div className="absolute inset-0 pointer-events-none bg-gradient-to-r from-transparent via-slate-950/10 to-slate-950/85" />
        <div className="absolute inset-0 pointer-events-none bg-gradient-to-t from-slate-950/70 via-transparent to-transparent" />

        {/* 오른쪽 패널: 로고 + 메뉴 */}
        <div className="relative z-10 min-h-[100dvh] flex justify-end" style={{ paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))' }}>
            <div className="w-full sm:w-[440px] lg:w-[480px] min-h-[100dvh] flex flex-col justify-end sm:justify-center px-5 sm:px-10 pt-10 sm:pb-0 bg-gradient-to-t sm:bg-gradient-to-l from-slate-950/90 via-slate-950/60 to-transparent">
                {/* 로고 */}
                <div className="mb-6 sm:mb-12 text-center sm:text-left" style={{ animation: 'title-logo-in 1.4s ease-out both' }}>
                    {hasLogoImage ? (
                        <img src={TITLE_LOGO} alt="신의 사자" onError={() => setHasLogoImage(false)} className="max-w-[340px] w-full mx-auto sm:mx-0 drop-shadow-[0_6px_24px_rgba(0,0,0,.6)]" draggable={false} />
                    ) : (
                        <div>
                            <div className="text-[11px] tracking-[0.5em] text-amber-200/80 font-cinzel mb-2">MESSENGER OF GOD</div>
                            <h1
                                className="text-5xl sm:text-7xl font-black leading-none text-transparent bg-clip-text drop-shadow-[0_4px_18px_rgba(0,0,0,.65)]"
                                style={{
                                    backgroundImage: 'linear-gradient(100deg, #fde68a 0%, #f59e0b 35%, #fff7d6 50%, #f59e0b 65%, #fde68a 100%)',
                                    backgroundSize: '200% 100%',
                                    animation: 'title-shine 7s linear infinite',
                                    WebkitTextStroke: '1px rgba(120,53,15,.35)',
                                }}
                            >
                                신의 사자
                            </h1>
                            <div className="mt-3 flex items-center gap-3 justify-center sm:justify-start">
                                <span className="h-px w-10 bg-gradient-to-r from-transparent to-amber-300/70" />
                                <span className="text-xs text-amber-100/80 tracking-[0.35em]">신탁을 받은 자의 여정</span>
                                <span className="h-px w-10 bg-gradient-to-l from-transparent to-amber-300/70" />
                            </div>
                        </div>
                    )}
                </div>

                {/* 메뉴 */}
                <nav className="border-t border-white/10" style={{ animation: 'title-menu-in .9s ease-out .35s both' }}>
                    {menu.map(item => {
                        const isFocused = focused === item.id;
                        return (
                            <button
                                key={item.id}
                                onMouseEnter={() => setFocused(item.id)}
                                onFocus={() => setFocused(item.id)}
                                onClick={() => activate(item.id)}
                                className={`group relative w-full text-left px-4 sm:px-6 py-3 sm:py-4 border-b border-white/10 flex items-center justify-between transition-colors duration-200 cursor-pointer outline-none ${
                                    isFocused ? 'bg-gradient-to-r from-amber-500/30 via-amber-500/10 to-transparent' : 'hover:bg-white/5'
                                }`}
                            >
                                <span className={`absolute left-0 top-0 bottom-0 w-1 transition-all duration-200 ${isFocused ? 'bg-amber-300 shadow-[0_0_12px_rgba(252,211,77,.8)]' : 'bg-transparent'}`} />
                                <span className="min-w-0">
                                    <span className={`block text-xl sm:text-[28px] font-extrabold tracking-tight transition-colors ${isFocused ? 'text-white' : 'text-slate-200/90'}`} style={{ textShadow: '0 2px 10px rgba(0,0,0,.6)' }}>
                                        {item.label}
                                    </span>
                                    {item.sub && (
                                        <span className={`block mt-1 text-sm truncate ${isFocused ? 'text-amber-100/90' : 'text-slate-400'}`}>{item.sub}</span>
                                    )}
                                </span>
                                <ChevronRight size={22} className={`shrink-0 transition-all duration-200 ${isFocused ? 'text-amber-200 translate-x-0 opacity-100' : 'text-slate-500 -translate-x-1 opacity-0'}`} />
                            </button>
                        );
                    })}
                </nav>

                {/* 아래 상태 줄 */}
                <div className="mt-6 flex flex-wrap items-center justify-center sm:justify-start gap-x-4 gap-y-1 text-[11px] text-slate-400">
                    <button onClick={() => setIsSettingsOpen(true)} className="flex items-center gap-1 hover:text-slate-200 cursor-pointer">
                        {isKeySelected ? <CheckCircle size={11} className="text-emerald-400" /> : <AlertCircle size={11} className="text-amber-400" />}
                        AI {isKeySelected ? '연결됨' : '미설정'}
                    </button>
                    <span className="text-slate-600">·</span>
                    <button onClick={() => setIsSettingsOpen(true)} className="flex items-center gap-1 hover:text-slate-200 cursor-pointer max-w-[200px]">
                        <Cloud size={11} className={currentUser ? 'text-sky-300' : ''} />
                        <span className="truncate">{currentUser ? currentUser.email : '비로그인'}</span>
                    </button>
                    <span className="text-slate-600">·</span>
                    <span className="font-cinzel text-slate-500">v1.3</span>
                </div>
                <div className="mt-2 flex items-center justify-center sm:justify-start gap-2 text-[11px] text-slate-500">
                    <button onClick={() => setLegalDoc('privacy')} className="hover:text-slate-200 cursor-pointer py-1">개인정보처리방침</button>
                    <span className="text-slate-700">·</span>
                    <button onClick={() => setLegalDoc('terms')} className="hover:text-slate-200 cursor-pointer py-1">이용약관</button>
                    <span className="text-slate-700">·</span>
                    <button onClick={() => setLegalDoc('contact')} className="hover:text-slate-200 cursor-pointer py-1">문의</button>
                </div>
            </div>
        </div>

        {legalDoc && <LegalDocModal doc={legalDoc} onSwitch={setLegalDoc} onClose={() => setLegalDoc(null)} />}

        {/* 설정 창: 배경음악 · AI(API 키) · 클라우드 계정 */}
        {isSettingsOpen && (
            <div className="fixed inset-0 z-40 flex items-center justify-center sm:justify-end bg-black/50 backdrop-blur-[2px]" onClick={() => setIsSettingsOpen(false)}>
                <div
                    className="relative w-[92vw] max-w-[420px] sm:mr-[40px] bg-slate-900/95 border border-amber-200/15 rounded-2xl shadow-2xl p-5 space-y-5 animate-in fade-in slide-in-from-right-4 duration-200"
                    onClick={e => e.stopPropagation()}
                >
                    <div className="flex items-center justify-between">
                        <h2 className="text-lg font-extrabold flex items-center gap-2"><Settings size={18} className="text-amber-300" /> 설정</h2>
                        <button onClick={() => setIsSettingsOpen(false)} className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer" title="닫기 (Esc)">
                            <X size={18} />
                        </button>
                    </div>

                    {/* 배경음악 */}
                    <section>
                        <div className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-1.5"><Music size={12} /> 배경음악</div>
                        <BgmVolumeControl />
                    </section>

                    {/* AI(API 키) */}
                    <section>
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                                <Key size={12} /> AI 연결 (API 키)
                            </span>
                            {isKeySelected ? (
                                <span className="text-[10px] text-green-400 font-bold bg-green-950/30 px-2 py-0.5 rounded border border-green-900/50 flex items-center">
                                    <CheckCircle size={10} className="mr-1"/> 연결됨
                                </span>
                            ) : (
                                <span className="text-[10px] text-amber-400/80 font-bold bg-amber-950/30 px-2 py-0.5 rounded border border-amber-900/50 flex items-center">
                                    <AlertCircle size={10} className="mr-1"/> 미설정 (선택)
                                </span>
                            )}
                        </div>

                        {!showManualInput ? (
                            <div className="flex gap-2">
                                <button
                                    onClick={handleOpenKeySelector}
                                    className={`flex-1 p-2.5 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${isKeySelected ? 'bg-slate-800 text-slate-300 border border-slate-700 hover:bg-slate-700' : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-900/20'}`}
                                >
                                    <Key size={16} />
                                    <span>{window.aistudio ? "플랫폼 키 설정" : "API 키 설정"}</span>
                                </button>
                                {isKeySelected && (
                                    <button
                                        onClick={() => setShowManualInput(true)}
                                        className="px-3 bg-slate-800 border border-slate-700 text-slate-400 hover:text-white rounded-xl text-xs font-bold cursor-pointer"
                                        title="수동 설정"
                                    >
                                        직접 입력
                                    </button>
                                )}
                            </div>
                        ) : (
                            <div className="space-y-3 animate-in slide-in-from-bottom-2">
                                <div className="relative">
                                    <input
                                        type={showPassword ? "text" : "password"}
                                        value={manualKey}
                                        onChange={(e) => setManualKey(e.target.value)}
                                        placeholder="Gemini API 키를 입력하세요"
                                        className="w-full bg-slate-950 border border-slate-700 rounded-xl py-2.5 pl-4 pr-12 text-sm text-indigo-300 focus:border-indigo-500 outline-none transition-all font-mono"
                                    />
                                    <button
                                        onClick={() => setShowPassword(!showPassword)}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                                    >
                                        {showPassword ? <EyeOff size={16}/> : <Eye size={16}/>}
                                    </button>
                                </div>
                                <div className="flex gap-2">
                                    <button
                                        onClick={() => setShowManualInput(false)}
                                        className="flex-1 py-2 text-xs text-slate-500 hover:text-slate-300 font-bold"
                                    >
                                        취소
                                    </button>
                                    {localStorage.getItem('shinryoku_manual_api_key') && (
                                        <button
                                            onClick={handleClearKey}
                                            className="p-2 bg-red-900/20 text-red-500 border border-red-900/30 rounded-lg hover:bg-red-900/40 transition-all"
                                        >
                                            <Trash2 size={16}/>
                                        </button>
                                    )}
                                    <button
                                        onClick={handleSaveManualKey}
                                        className="flex-1 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold shadow-lg flex items-center justify-center gap-2"
                                    >
                                        <SaveIcon size={14}/> 키 저장하기
                                    </button>
                                </div>
                                <p className="text-[10px] text-slate-500 text-center">키는 브라우저의 로컬 저장소에만 보관됩니다.</p>
                            </div>
                        )}

                        {!showManualInput && (
                            <a
                              href="https://aistudio.google.com/app/apikey"
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[10px] text-slate-500 mt-2 flex items-center justify-center hover:text-indigo-400 transition-colors"
                            >
                              <ExternalLink size={10} className="mr-1"/> API 키 발급받기 (Google AI Studio)
                            </a>
                        )}
                    </section>

                    {/* 클라우드 계정 */}
                    <section>
                        <div className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-1.5"><Cloud size={12} /> 클라우드 계정</div>
                        <div className="flex items-center gap-3 bg-slate-950/60 border border-slate-800 rounded-xl p-3">
                            <div className={`p-2 rounded-lg shrink-0 ${currentUser ? 'bg-amber-500/10 text-amber-400' : 'bg-slate-800 text-slate-500'}`}>
                                <UserIcon size={16} />
                            </div>
                            <div className="flex-1 min-w-0">
                                <div className="text-xs font-bold text-slate-200 truncate">{currentUser ? currentUser.email : '비로그인 상태'}</div>
                                {!currentUser && <div className="text-[10px] text-slate-500">구글 드라이브 백업 연동용</div>}
                            </div>
                            {currentUser ? (
                                <button
                                    onClick={onLogout}
                                    className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-red-950/30 text-slate-300 hover:text-red-400 border border-slate-700 hover:border-red-900/50 rounded-lg text-[11px] font-bold transition-all cursor-pointer"
                                >
                                    <LogOut size={12} /> 로그아웃
                                </button>
                            ) : (
                                <button
                                    onClick={handleGoogleSignIn}
                                    disabled={isLoggingIn}
                                    className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-900 rounded-lg text-[11px] font-bold shadow transition-all active:scale-95 cursor-pointer"
                                >
                                    {isLoggingIn ? (
                                        <Loader2 className="animate-spin" size={12} />
                                    ) : (
                                        <>
                                            <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" className="w-3.5 h-3.5 shrink-0">
                                                <path fill="#EA4335" d="M24 9.5c3.54 0 6.710 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
                                                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                                                <path fill="#FBBC05" d="M10.53 28.59c-.48-1.450-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                                                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
                                            </svg>
                                            <span>구글 로그인</span>
                                        </>
                                    )}
                                </button>
                            )}
                        </div>
                    </section>
                </div>
            </div>
        )}
    </div>
  );
};

export default StartScreen;
