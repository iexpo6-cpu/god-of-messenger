/**
 * 전장 위에 떠 있는 금속 장식 메뉴와 큰 보스 체력바.
 */
import React from 'react';
import { getArenaPropUrl } from '../../services/cityAssetManifest';

/**
 * 금속판 단추. className 에 bg3m 을 넣고 data-on(선택됨)·data-tone="red" 로 판을 고른다.
 * 네 모서리 장식은 그대로 두고 변만 늘어나게 9조각으로 붙인다.
 */
export const Bg3MetalStyle: React.FC = () => {
    const plate = (name: string) => `url("${getArenaPropUrl(`ui_plate_${name}`)}")`;
    return (
        <style>{`
.bg3m{border-style:solid!important;border-width:9px!important;border-image:${plate('dark')} 34 fill / 9px stretch!important;background:none!important;border-radius:0!important;box-shadow:none!important;padding:2px 8px!important;transition:filter .15s,transform .1s;}
.bg3m[data-on="true"]{border-image-source:${plate('gold')}!important;color:#1c1203!important;text-shadow:0 1px 0 rgba(255,240,190,.55)!important;}
.bg3m[data-tone="red"]{border-image-source:${plate('red')}!important;color:#ffe4e6!important;}
.bg3m.bg3m-sm{border-width:7px!important;border-image-width:7px!important;padding:0 2px!important;}
button.bg3m:hover:not(:disabled){filter:brightness(1.28);}
button.bg3m:active:not(:disabled){transform:translateY(1px);}
.bg3-panel{border-style:solid!important;border-width:16px!important;border-image:${plate('dark')} 34 fill / 16px stretch!important;border-radius:0!important;background:none!important;filter:drop-shadow(0 14px 30px rgba(0,0,0,.75));}
.bg3-title{background:linear-gradient(180deg,#fff3c4 0%,#f3c969 48%,#b27a2a 100%);-webkit-background-clip:text;background-clip:text;color:transparent!important;filter:drop-shadow(0 1px 1px #000);}
.bg3-rule{height:2px;background:linear-gradient(90deg,transparent,#c9973f 18%,#ffe9a8 50%,#c9973f 82%,transparent);}
.bg3-cell{background:linear-gradient(180deg,#050912,#0f1930)!important;border:1px solid #6b5229!important;border-radius:3px!important;box-shadow:inset 0 2px 5px rgba(0,0,0,.85),0 1px 0 rgba(255,226,150,.16)!important;}
button.bg3-cell:hover:not(:disabled){border-color:#f3c969!important;filter:brightness(1.25);}
.bg3-groove{height:11px;padding:2px;background:#04070e;border:1px solid #8a6a32;border-radius:2px;box-shadow:inset 0 2px 4px #000,0 1px 0 rgba(255,226,150,.2);}
.bg3-groove>div{height:100%;box-shadow:inset 0 1px 0 rgba(255,255,255,.55);}
.bg3-turn-now{filter:drop-shadow(0 0 7px rgba(251,191,36,.75));}
`}</style>
    );
};

/** 초상화를 감싸는 금속 고리. 부모는 28px 원이고 relative 여야 한다 */
export const Bg3PortraitRing: React.FC = () => (
    <img src={getArenaPropUrl('ui_ring')} alt="" aria-hidden className="absolute max-w-none pointer-events-none" style={{ width: 37, left: -4.5, bottom: -4.5 }} />
);

interface BossBarProps {
    name: string;
    level: number;
    hp: number;
    maxHp: number;
    hpText: string;
    shield: number;
    shieldText?: string;
    phase: number;
    maxPhase: number;
    breakLeft: number;
    breakMax: number;
    color: string;
}

/** 화면 위 가운데의 큰 보스 체력바. 깎인 만큼은 하얗게 남았다가 뒤늦게 줄어든다 */
export const Bg3BossBar: React.FC<BossBarProps> = ({ name, level, hp, maxHp, hpText, shield, shieldText, phase, maxPhase, breakLeft, breakMax, color }) => {
    const pct = Math.max(0, Math.min(100, (hp / Math.max(1, maxHp)) * 100));
    return (
        <div
            data-boss-bar
            role="meter"
            aria-label={`${name} 체력`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(pct)}
            className="absolute z-[19] left-1/2 -translate-x-1/2 w-[98%] md:w-[min(58vw,860px)] top-[calc(var(--hud-top,0px)-2px)] pointer-events-none"
        >
            <div className="relative w-full h-[58px] md:h-auto md:aspect-[8.9/1]">
                {/* 체력이 차는 홈: 틀 그림의 빈 자리와 같은 비율 */}
                <div className="absolute overflow-hidden bg-[#12060a]" style={{ left: '11.2%', right: '11.2%', top: '41%', bottom: '30%' }}>
                    <div className="absolute inset-y-0 left-0 bg-amber-50" style={{ width: `${pct}%`, transition: 'width .7s ease-out .35s' }} />
                    <div
                        className="absolute inset-y-0 left-0"
                        style={{ width: `${pct}%`, transition: 'width .12s linear', background: 'linear-gradient(180deg, #ff8b7a 0%, #e11d2e 38%, #8f0d1f 100%)', boxShadow: `0 0 14px ${color}` }}
                    />
                    {shield > 0 && (
                        <div className="absolute top-0 left-0 h-[34%]" style={{ width: `${Math.min(100, (shield / Math.max(1, maxHp)) * 100)}%`, background: 'linear-gradient(180deg, #e0f7ff, #38bdf8)' }} />
                    )}
                    {/* 10% 눈금과 단계 경계 */}
                    <div className="absolute inset-0 opacity-50" style={{ backgroundImage: 'linear-gradient(90deg, transparent calc(100% - 1px), rgba(0,0,0,.75) 0)', backgroundSize: '10% 100%' }} />
                    {Array.from({ length: maxPhase - 1 }, (_, i) => (
                        <span key={i} className="absolute inset-y-0 w-[3px] -ml-[1px] bg-amber-300 shadow-[0_0_6px_#fbbf24]" style={{ left: `${((i + 1) / maxPhase) * 100}%` }} />
                    ))}
                    <div className="absolute inset-0 flex items-center justify-center text-[11px] md:text-sm font-black text-white leading-none whitespace-nowrap" style={{ textShadow: '0 1px 3px #000, 0 0 2px #000' }}>
                        {hpText}
                        {shieldText && <span className="ml-1.5 text-sky-200">+{shieldText}</span>}
                    </div>
                </div>
                <img src={getArenaPropUrl('ui_bossbar')} alt="" aria-hidden className="absolute inset-0 w-full h-full drop-shadow-[0_3px_8px_rgba(0,0,0,.8)]" />
            </div>
            <div className="-mt-1.5 md:-mt-3 mx-auto w-fit max-w-full rounded-full bg-black/50 flex items-center justify-center gap-2 px-4 py-0.5">
                <span className="text-[13px] md:text-lg font-black tracking-wide truncate max-w-[62%]" style={{ color, textShadow: '0 2px 4px #000, 0 0 10px #000' }}>
                    <span className="mr-1 text-[10px] md:text-xs text-amber-100/90">Lv.{level}</span>{name}
                </span>
                {maxPhase > 1 && (
                    <span className="flex gap-1" title={`${phase} / ${maxPhase}단계`}>
                        {Array.from({ length: maxPhase }, (_, i) => (
                            <span key={i} className={`w-2 h-2 md:w-2.5 md:h-2.5 rounded-full border border-black/70 ${i < phase ? 'bg-rose-500 shadow-[0_0_7px_#f43f5e]' : 'bg-slate-700'}`} />
                        ))}
                    </span>
                )}
                {breakMax > 0 && (
                    <span className="flex items-center gap-[3px]" title={`신력 실드 ${breakLeft} / ${breakMax}`}>
                        {breakMax <= 12
                            ? Array.from({ length: breakMax }, (_, i) => (
                                <span key={i} className={`w-[7px] h-[7px] md:w-2 md:h-2 rotate-45 border border-black/70 ${i < breakLeft ? 'bg-amber-300' : 'bg-slate-800'}`} />
                            ))
                            : <span className="text-[11px] font-black text-amber-300" style={{ textShadow: '0 1px 3px #000' }}>◆ {breakLeft}/{breakMax}</span>}
                    </span>
                )}
            </div>
        </div>
    );
};
