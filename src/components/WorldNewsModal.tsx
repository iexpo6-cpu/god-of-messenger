import React, { useState } from 'react';
import { WorldNewsItem } from '../types';
import { 
  X, Globe, Swords, Sparkles, MapPin, ArrowRight, ShieldAlert, ScrollText, Compass, ShoppingBag, Coins, TrendingUp
} from 'lucide-react';

interface WorldNewsModalProps {
  newsList: WorldNewsItem[];
  onClose: () => void;
  onOpenDungeon?: () => void;
  onOpenMap?: () => void;
}

export const WorldNewsModal: React.FC<WorldNewsModalProps> = ({
  newsList,
  onClose,
  onOpenDungeon,
  onOpenMap
}) => {
  const [activeTab, setActiveTab] = useState<'all' | 'war' | 'economy' | 'diplomacy' | 'dungeon'>('all');

  const filteredList = newsList.filter(item => {
    if (activeTab === 'all') return true;
    if (activeTab === 'war') return item.category === 'war';
    if (activeTab === 'economy') return item.category === 'economy';
    if (activeTab === 'diplomacy') return item.category === 'diplomacy' || item.category === 'world';
    if (activeTab === 'dungeon') return item.category === 'dungeon';
    return true;
  });

  const hasWarNews = newsList.some(n => n.category === 'war');
  const hasEconomyNews = newsList.some(n => n.category === 'economy');
  const hasDungeonNews = newsList.some(n => n.category === 'dungeon');
  const hasDiplomacyNews = newsList.some(n => n.category === 'diplomacy' || n.category === 'world');

  return (
    <div 
      id="world-news-modal-backdrop"
      className="game-overlay fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-md animate-fade-in font-sans"
    >
      <div 
        id="world-news-modal-container"
        className="border-2 border-[#2c4a73] p-[3px] shadow-[inset_0_0_0_2px_#f4f8fd,0_18px_50px_rgba(0,0,0,.65)] w-full max-w-lg sm:max-w-xl max-h-[88vh] sm:max-h-[82vh] flex flex-col rounded-2xl sm:rounded-3xl   bg-[#cfd9e6]/95 text-slate-100  shadow-amber-950/50 overflow-hidden transition-all"
      >
        {/* 상단 럭셔리 헤더 */}
        <div className="bg-gradient-to-b from-[#8fc2f2] via-[#4d8bd3] to-[#2f66a8] border-b border-[#2c5488] shadow-[inset_0_1px_0_rgba(255,255,255,.55)] px-4 py-3.5 sm:px-5 sm:py-4      border-amber-500/30 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-amber-100 border border-amber-400 flex items-center justify-center text-amber-700 shrink-0 shadow-inner">
              <ScrollText size={20} className="animate-pulse" />
            </div>
            <div className="truncate">
              <h3 className="text-sm sm:text-base font-bold text-white [text-shadow:0_1px_0_#173a66] tracking-tight flex items-center gap-1.5 truncate">
                <span>세계 정세 & 인스턴스 던전 소식</span>
                <span className="text-[10px] bg-amber-100 text-amber-700 border border-amber-400 px-2 py-0.5 rounded-full font-mono">
                  {newsList.length}건
                </span>
              </h3>
              <p className="text-[11px] text-white [text-shadow:0_1px_0_#173a66] truncate">시간 경과로 인한 세계 곳곳의 정세 변화 리포트입니다.</p>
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

        {/* 모바일 최적화 카테고리 필터 탭 */}
        <div className="px-3 py-2 bg-white border-b border-[#c3cdda] flex items-center gap-1.5 shrink-0 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveTab('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap min-h-[36px] flex items-center gap-1 ${
              activeTab === 'all'
                ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
                : 'bg-[#e3e8ef] text-[#5b6a82] hover:text-[#2b3648] hover:bg-[#e3e8ef]'
            }`}
          >
            <Compass size={14} />
            <span>전체 소식 ({newsList.length})</span>
          </button>

          {hasWarNews && (
            <button
              onClick={() => setActiveTab('war')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap min-h-[36px] flex items-center gap-1 ${
                activeTab === 'war'
                  ? 'bg-rose-600 text-white shadow-md shadow-rose-600/30'
                  : 'bg-[#e3e8ef] text-[#5b6a82] hover:text-[#2b3648] hover:bg-[#e3e8ef]'
              }`}
            >
              <ShieldAlert size={14} />
              <span>전쟁/전선</span>
            </button>
          )}

          {hasEconomyNews && (
            <button
              onClick={() => setActiveTab('economy')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap min-h-[36px] flex items-center gap-1 ${
                activeTab === 'economy'
                  ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
                  : 'bg-[#e3e8ef] text-[#5b6a82] hover:text-[#2b3648] hover:bg-[#e3e8ef]'
              }`}
            >
              <Coins size={14} />
              <span>시장/물가</span>
            </button>
          )}

          {hasDiplomacyNews && (
            <button
              onClick={() => setActiveTab('diplomacy')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap min-h-[36px] flex items-center gap-1 ${
                activeTab === 'diplomacy'
                  ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/20'
                  : 'bg-[#e3e8ef] text-[#5b6a82] hover:text-[#2b3648] hover:bg-[#e3e8ef]'
              }`}
            >
              <Globe size={14} />
              <span>세계 정세/외교</span>
            </button>
          )}

          {hasDungeonNews && (
            <button
              onClick={() => setActiveTab('dungeon')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap min-h-[36px] flex items-center gap-1 ${
                activeTab === 'dungeon'
                  ? 'bg-purple-500 text-white shadow-md shadow-purple-500/20'
                  : 'bg-[#e3e8ef] text-[#5b6a82] hover:text-[#2b3648] hover:bg-[#e3e8ef]'
              }`}
            >
              <Swords size={14} />
              <span>던전/소문</span>
            </button>
          )}
        </div>

        {/* 모바일 스크롤 영역 (뉴스 피드) */}
        <div className="flex-1 p-3 sm:p-4 overflow-y-auto space-y-2.5 custom-scrollbar">
          {filteredList.length > 0 ? (
            filteredList.map((item) => {
              const isWar = item.category === 'war';
              const isEconomy = item.category === 'economy';
              const isDungeon = item.category === 'dungeon';
              const isBlackMarket = /특별상점|암시장/i.test(item.title) || /특별상점|암시장/i.test(item.message);

              const cardStyle = isWar 
                ? 'bg-rose-100 border-rose-400 hover:border-rose-400 shadow-sm shadow-rose-950/20'
                : isEconomy
                ? 'bg-amber-100 border-amber-400 hover:border-amber-400 shadow-sm shadow-amber-950/20'
                : isBlackMarket
                ? 'bg-gradient-to-r from-purple-50 via-violet-50 to-[#eef1f6] border-violet-400 hover:border-violet-400'
                : isDungeon
                ? 'bg-purple-100 border-purple-400 hover:border-purple-400'
                : 'bg-white border-[#c3cdda] hover:border-[#c3cdda]';

              const badgeConfig = isWar
                ? { icon: <ShieldAlert size={11} />, text: '전쟁 속보', style: 'bg-rose-100 border-rose-400 text-rose-700' }
                : isEconomy
                ? { icon: <Coins size={11} />, text: '시장/물가 특보', style: 'bg-amber-100 border-amber-400 text-amber-700' }
                : isBlackMarket
                ? { icon: <ShoppingBag size={11} />, text: '특별상점 소문', style: 'bg-violet-100 border-violet-400 text-violet-700 shadow-sm' }
                : isDungeon
                ? { icon: <Swords size={11} />, text: '던전 소식', style: 'bg-purple-100 border-purple-400 text-purple-700' }
                : { icon: <Globe size={11} />, text: '외교 정세', style: 'bg-cyan-100 border-cyan-400 text-cyan-700' };

              return (
                <div
                  key={item.id}
                  className={`p-3 sm:p-4 rounded-xl sm:rounded-2xl border transition-all ${cardStyle}`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border flex items-center gap-1 ${badgeConfig.style}`}>
                      {badgeConfig.icon}
                      {badgeConfig.text}
                    </span>
                    {item.date && (
                      <span className="text-[10px] text-[#5b6a82] font-mono">
                        {item.date}
                      </span>
                    )}
                  </div>

                  <h4 className="text-xs sm:text-sm font-bold text-amber-700 mb-1 leading-snug">
                    {item.title}
                  </h4>

                  <p className="text-xs text-[#3d4b61] leading-relaxed whitespace-pre-line break-words">
                    {item.message}
                  </p>
                </div>
              );
            })
          ) : (
            <div className="p-8 text-center text-xs text-[#6b7a90] italic">
              해당 카테고리의 새로운 소식이 없습니다.
            </div>
          )}
        </div>

        {/* 모바일 최적화 하단 액션 버튼 바 */}
        <div className="p-3 sm:p-4 bg-white border-t border-[#c3cdda] flex flex-col sm:flex-row items-center gap-2 shrink-0">
          <div className="w-full flex items-center gap-2">
            {hasDungeonNews && onOpenDungeon && (
              <button
                onClick={() => {
                  onClose();
                  onOpenDungeon();
                }}
                className="flex-1 py-3 px-3 rounded-xl bg-purple-600/90 hover:bg-purple-500 border border-purple-400 text-white text-xs font-bold transition-all flex items-center justify-center gap-1.5 active:scale-95 shadow-md min-h-[44px]"
              >
                <Swords size={15} />
                <span>던전 탐험 바로가기</span>
              </button>
            )}

            {hasDiplomacyNews && onOpenMap && (
              <button
                onClick={() => {
                  onClose();
                  onOpenMap();
                }}
                className="flex-1 py-3 px-3 rounded-xl bg-cyan-600/90 hover:bg-cyan-500 border border-cyan-400 text-white text-xs font-bold transition-all flex items-center justify-center gap-1.5 active:scale-95 shadow-md min-h-[44px]"
              >
                <Globe size={15} />
                <span>세계 지도 바로가기</span>
              </button>
            )}
          </div>

          <button
            onClick={onClose}
            className="w-full sm:w-auto px-6 py-3 rounded-xl bg-[#e3e8ef] hover:bg-[#e3e8ef] text-[#2b3648] text-xs font-bold transition-colors min-h-[44px] shrink-0"
          >
            확인 및 닫기
          </button>
        </div>
      </div>
    </div>
  );
};
