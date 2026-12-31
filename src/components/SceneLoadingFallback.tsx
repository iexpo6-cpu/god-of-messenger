import React, { useState, useEffect } from 'react';
import { Sword, Building2, Landmark, Zap, Sparkles, Loader2, Compass } from 'lucide-react';
import { GAME_PANEL, GAME_HEAD, GAME_BODY } from './common/gameWindow';

export type LoadingMode = 'combat' | 'city' | 'base' | 'dungeon' | 'general';

interface SceneLoadingFallbackProps {
  mode?: LoadingMode;
  title?: string;
  hint?: string;
  fullScreen?: boolean;
}

const MODE_CONFIG: Record<LoadingMode, {
  defaultTitle: string;
  defaultHint: string;
  icon: React.ComponentType<{ className?: string; size?: number }>;
  themeColor: string;
  borderColor: string;
  barColor: string;
  bgGradient: string;
  tips: string[];
}> = {
  combat: {
    defaultTitle: '전장으로 진입하는 중...',
    defaultHint: '전투 환경과 적 부대 데이터를 동기화하고 있습니다.',
    icon: Sword,
    themeColor: 'text-rose-400',
    borderColor: 'border-rose-500/50',
    barColor: 'from-rose-600 via-amber-500 to-rose-400',
    bgGradient: 'from-[#070b16] via-rose-950/20 to-[#070b16]',
    tips: [
      '속성 상성과 스킬 연계를 활용하면 강력한 보스도 수월하게 공략할 수 있습니다.',
      '전열과 후열의 배치에 따라 적의 집중 공격 위험이 달라집니다.',
      '분노와 스킬 쿨다운을 전략적으로 관리하여 결정타를 날리십시오.'
    ]
  },
  city: {
    defaultTitle: '도시 구역으로 진입하는 중...',
    defaultHint: '도시 시설, 상단 가판대, 거주민 정보를 불러오는 중입니다.',
    icon: Building2,
    themeColor: 'text-amber-400',
    borderColor: 'border-amber-500/50',
    barColor: 'from-amber-600 via-yellow-400 to-amber-500',
    bgGradient: 'from-[#070b16] via-amber-950/20 to-[#070b16]',
    tips: [
      '전쟁 중인 국가는 물자 공급이 부족하여 평소보다 비싼 가격에 물품을 매입해 줍니다.',
      '밤 22시부터 새벽 04시 사이에는 뒷골목에 비밀 심야 암시장이 열립니다.',
      '도시 중앙 광장에서 시민들과 교류하거나 소문을 들을 수 있습니다.'
    ]
  },
  base: {
    defaultTitle: '비밀 기지로 이동하는 중...',
    defaultHint: '기지 시설, 거주민 배치 및 생산 현황을 확인하고 있습니다.',
    icon: Landmark,
    themeColor: 'text-cyan-400',
    borderColor: 'border-cyan-500/50',
    barColor: 'from-cyan-600 via-teal-400 to-emerald-400',
    bgGradient: 'from-[#070b16] via-cyan-950/20 to-[#070b16]',
    tips: [
      '거주민의 적성에 맞는 시설에 배치하면 생산 효율과 숙련도가 대폭 증가합니다.',
      '주기적인 기지 방어벽 점검은 불시의 마물 습격 피해를 줄여줍니다.',
      '창고와 작업장 레벨을 올려 대량의 희귀 재료를 비축하십시오.'
    ]
  },
  dungeon: {
    defaultTitle: '던전 심연으로 진입하는 중...',
    defaultHint: '미지의 공간 왜곡과 마물 서식지를 탐색하고 있습니다.',
    icon: Zap,
    themeColor: 'text-purple-400',
    borderColor: 'border-purple-500/50',
    barColor: 'from-purple-600 via-fuchsia-400 to-indigo-400',
    bgGradient: 'from-[#070b16] via-purple-950/25 to-[#070b16]',
    tips: [
      '던전 깊은 층으로 갈수록 희귀한 유물과 강력한 보스가 기다리고 있습니다.',
      '위기 상황에서는 무리한 진행보다 안전한 탈출을 선택하는 것도 지혜입니다.',
      '차원의 틈새가 감지되면 전설적인 신화 보스가 출현할 수 있습니다.'
    ]
  },
  general: {
    defaultTitle: '대륙의 서사를 불러오는 중...',
    defaultHint: '게임 리소스와 세계선 데이터를 준비하고 있습니다.',
    icon: Sparkles,
    themeColor: 'text-amber-300',
    borderColor: 'border-amber-500/40',
    barColor: 'from-indigo-600 via-purple-500 to-amber-400',
    bgGradient: 'from-[#070b16] via-[#0c1324] to-[#070b16]',
    tips: [
      '신의 사자로서 당신의 선택이 대륙 전역의 정세와 국가 간 세력도를 변화시킵니다.',
      '동료들과의 인연을 깊게 쌓으면 특별한 합동기(Bond Skill)를 사용할 수 있습니다.',
      '규칙적인 휴식과 수면은 피로도를 회복하고 컨디션을 최상으로 유지해 줍니다.'
    ]
  }
};

export const SceneLoadingFallback: React.FC<SceneLoadingFallbackProps> = ({
  mode = 'general',
  title,
  hint,
  fullScreen = true
}) => {
  const config = MODE_CONFIG[mode];
  const Icon = config.icon;

  // 부드럽게 증가하는 가상 진행률 (25% -> 92%)
  const [progress, setProgress] = useState(25);
  const [randomTipIndex, setRandomTipIndex] = useState(0);

  useEffect(() => {
    setRandomTipIndex(Math.floor(Math.random() * config.tips.length));

    const interval = setInterval(() => {
      setProgress(prev => {
        if (prev >= 92) return 92;
        // 점점 느려지면서 부드럽게 전진
        const delta = Math.max(1, Math.round((95 - prev) * 0.18));
        return Math.min(92, prev + delta);
      });
    }, 70);

    return () => clearInterval(interval);
  }, [config]);

  const displayTitle = title || config.defaultTitle;
  const displayHint = hint || config.defaultHint;
  const currentTip = config.tips[randomTipIndex];

  return (
    <div
      className={`${
        fullScreen ? 'fixed inset-0 z-[99999]' : 'w-full h-full min-h-[380px]'
      } flex flex-col items-center justify-center p-4 bg-[#060a14]/35 select-none animate-fadeIn`}
    >

      <div className={`w-full max-w-sm flex flex-col overflow-hidden text-[#2b3648] ${GAME_PANEL}`}>
        <div className={`${GAME_HEAD} flex items-center gap-2 px-3 py-2`}>
          <Icon size={16} className="shrink-0 animate-pulse" />
          <h2 className="text-sm font-black truncate [text-shadow:0_1px_0_#173a66]">{displayTitle}</h2>
          <Loader2 size={14} className="ml-auto shrink-0 animate-spin" />
        </div>
        <div className={`${GAME_BODY} p-4 space-y-3 text-center`}>
          <p className="text-xs text-[#5b6a82] break-keep font-bold">{displayHint}</p>
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] font-mono font-black text-[#3d4b61]">
              <span>LOADING...</span>
              <span>{progress}%</span>
            </div>
            <div className="w-full h-4 rounded-full border border-[#2c4a73] bg-[#dfe6f0] p-0.5 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-b from-[#ffd27a] to-[#f08c1d] shadow-[inset_0_1px_0_rgba(255,255,255,.7)] transition-all duration-150 ease-out"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
          {currentTip && (
            <div className="rounded-lg border border-[#c3cdda] bg-white p-2.5 text-left">
              <div className="flex items-center gap-1.5 text-amber-700 text-[11px] font-black mb-1">
                <Compass size={12} className="shrink-0" />
                <span>모험 가이드 팁</span>
              </div>
              <p className="text-[11px] text-[#3d4b61] leading-relaxed break-keep font-medium">{currentTip}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SceneLoadingFallback;
