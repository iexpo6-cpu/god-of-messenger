/**
 * 날짜가 바뀌면 화면 가운데에 큰 날짜 카드를 잠깐 띄운다. (예: 1026년 3월 5일 · 화요일)
 * - 여러 날이 한꺼번에 지나면 "N일 경과", 달·해가 바뀌면 계절과 함께 더 크게 알린다
 * - 클릭은 아래 화면으로 그대로 통과하고, 몇 초 뒤 저절로 사라진다
 * - 저장 불러오기·새 게임(날짜가 되돌아가거나 캐릭터가 바뀜)일 때는 띄우지 않는다
 * - 설정 > 날짜 변경 알림으로 끌 수 있다 (localStorage 'shinryoku_day_banner')
 */
import React, { useEffect, useRef, useState } from 'react';
import { Character } from '../types';

interface Props {
    character: Character | null;
    /** 전투 중에는 띄우지 않고, 끝난 뒤 마지막 날짜만 보여 준다 */
    enabled: boolean;
}

const WEEKDAYS = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
const SEASONS: Record<number, { name: string; icon: string; tone: string }> = {
    0: { name: '겨울', icon: '❄️', tone: 'from-sky-950/95 via-slate-900/95 to-sky-950/95 border-sky-400/60 text-sky-100' },
    1: { name: '봄', icon: '🌸', tone: 'from-pink-950/95 via-slate-900/95 to-pink-950/95 border-pink-400/60 text-pink-100' },
    2: { name: '여름', icon: '☀️', tone: 'from-emerald-950/95 via-slate-900/95 to-emerald-950/95 border-emerald-400/60 text-emerald-100' },
    3: { name: '가을', icon: '🍁', tone: 'from-orange-950/95 via-slate-900/95 to-orange-950/95 border-orange-400/60 text-orange-100' },
};
const seasonIdx = (m: number) => (m >= 3 && m <= 5 ? 1 : m >= 6 && m <= 8 ? 2 : m >= 9 && m <= 11 ? 3 : 0);

const parse = (d?: string) => {
    const m = /^(\d+)-(\d{1,2})-(\d{1,2})/.exec(d || '');
    if (!m) return null;
    const y = +m[1];
    const mo = +m[2];
    const day = +m[3];
    const dt = new Date(Date.UTC(2000, mo - 1, day));
    dt.setUTCFullYear(y); // 1026년 같은 판타지 연도도 그대로
    return { y, mo, day, t: dt.getTime(), wd: dt.getUTCDay() };
};

interface Banner {
    key: string;
    y: number;
    mo: number;
    day: number;
    weekday: string;
    elapsed: number;
    newMonth: boolean;
    newYear: boolean;
}

const SHOW_MS = 2200;

const SETTING_KEY = 'shinryoku_day_banner';
const SETTING_EVENT = 'shinryoku-day-banner-change';
const readSetting = () => {
    try {
        return localStorage.getItem(SETTING_KEY) !== 'false';
    } catch {
        return true;
    }
};

const DayChangeBanner: React.FC<Props> = ({ character, enabled }) => {
    const prevRef = useRef<{ id?: string; date?: string } | null>(null);
    const [banner, setBanner] = useState<Banner | null>(null);
    const [visible, setVisible] = useState(false);
    const [settingOn, setSettingOn] = useState(readSetting);

    // 설정 창에서 켜고 끄면 바로 반영
    useEffect(() => {
        const sync = () => {
            const on = readSetting();
            setSettingOn(on);
            if (!on) setBanner(null);
        };
        window.addEventListener(SETTING_EVENT, sync);
        window.addEventListener('storage', sync);
        return () => {
            window.removeEventListener(SETTING_EVENT, sync);
            window.removeEventListener('storage', sync);
        };
    }, []);

    useEffect(() => {
        const date = character?.currentDate;
        const prev = prevRef.current;
        prevRef.current = { id: character?.id, date };
        if (!character || !date || !prev || prev.id !== character.id || !prev.date || prev.date === date) return;
        const a = parse(prev.date);
        const b = parse(date);
        if (!a || !b || b.t <= a.t) return; // 되돌아감 = 불러오기
        if (!readSetting()) return;
        const elapsed = Math.round((b.t - a.t) / 86400000);
        setBanner({
            key: date,
            y: b.y,
            mo: b.mo,
            day: b.day,
            weekday: WEEKDAYS[b.wd] || '',
            elapsed,
            newMonth: a.mo !== b.mo || a.y !== b.y,
            newYear: a.y !== b.y,
        });
    }, [character?.id, character?.currentDate]);

    // 보이기 → 몇 초 뒤 사라지기
    useEffect(() => {
        if (!banner || !enabled) return;
        setVisible(true);
        const hide = window.setTimeout(() => setVisible(false), SHOW_MS);
        const clear = window.setTimeout(() => setBanner(null), SHOW_MS + 500);
        return () => {
            window.clearTimeout(hide);
            window.clearTimeout(clear);
        };
    }, [banner, enabled]);

    if (!banner || !enabled || !settingOn) return null;
    const season = SEASONS[seasonIdx(banner.mo)];
    const big = banner.newMonth || banner.newYear;

    return (
        <div
            className="fixed inset-0 z-[1100] flex items-center justify-center pointer-events-none select-none"
            aria-live="polite"
            role="status"
        >
            <div
                key={banner.key}
                className={`relative px-8 sm:px-14 py-5 sm:py-7 rounded-3xl border-2 bg-gradient-to-br shadow-[0_0_60px_rgba(0,0,0,0.7)] text-center transition-all duration-500 ease-out ${season.tone} ${
                    visible ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-90 -translate-y-3'
                }`}
                style={{ minWidth: 'min(86vw, 340px)' }}
            >
                {banner.newYear ? (
                    <div className="text-xs sm:text-sm font-black tracking-[0.3em] text-amber-300 mb-1">✨ 새해가 밝았습니다 ✨</div>
                ) : banner.newMonth ? (
                    <div className="text-xs sm:text-sm font-black tracking-[0.25em] text-amber-200/90 mb-1">
                        {season.icon} {banner.mo}월 · {season.name}
                    </div>
                ) : (
                    <div className="text-[11px] sm:text-xs font-bold tracking-[0.3em] opacity-70 mb-1">{season.icon} NEW DAY</div>
                )}
                <div className={`font-black leading-tight drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)] ${big ? 'text-4xl sm:text-6xl' : 'text-3xl sm:text-5xl'}`}>
                    {banner.mo}월 {banner.day}일
                </div>
                <div className="mt-1 text-sm sm:text-lg font-bold opacity-90">
                    {banner.y}년 · {banner.weekday}
                </div>
                {banner.elapsed > 1 && (
                    <div className="mt-2 inline-block px-3 py-0.5 rounded-full bg-black/40 border border-white/20 text-xs sm:text-sm font-bold text-amber-200">
                        ⏳ {banner.elapsed.toLocaleString()}일 경과
                    </div>
                )}
            </div>
        </div>
    );
};

export default DayChangeBanner;
