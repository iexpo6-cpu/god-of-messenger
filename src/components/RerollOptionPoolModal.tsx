import React, { useState } from 'react';
import { X, Sparkles, Shield, Sword, Zap, Info, Star } from 'lucide-react';
import { Item, ItemRarity } from '../types';
import { RARITY_VALUE_RANGE } from '../itemPools';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  item?: Item | null;
}

export const RerollOptionPoolModal: React.FC<Props> = ({ isOpen, onClose, item }) => {
  const [activeTab, setActiveTab] = useState<'all' | 'offensive' | 'defensive' | 'special' | 'rates'>('all');

  if (!isOpen) return null;

  const currentRarity = item?.rarity || ItemRarity.NORMAL;
  const currentRange = RARITY_VALUE_RANGE[currentRarity] || { min: 1, max: 5 };

  return (
    <div className="game-overlay fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#070b16]/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="border-2 border-[#2c4a73] p-[3px] shadow-[inset_0_0_0_2px_#f4f8fd,0_18px_50px_rgba(0,0,0,.65)] relative w-full max-w-lg bg-[#cfd9e6]   rounded-2xl  shadow-purple-950/50 flex flex-col max-h-[90vh] overflow-hidden">
        {/* 모달 상단 헤더 */}
        <div className="bg-gradient-to-b from-[#8fc2f2] via-[#4d8bd3] to-[#2f66a8] border-b border-[#2c5488] shadow-[inset_0_1px_0_rgba(255,255,255,.55)] flex items-center justify-between p-4 sm:p-5   ">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-purple-100 border border-purple-400 flex items-center justify-center text-purple-700 shrink-0">
              <Sparkles size={18} />
            </div>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-black text-white [text-shadow:0_1px_0_#173a66] truncate">
                옵션 재설정 가능 목록
              </h3>
              <p className="text-[11px] text-white [text-shadow:0_1px_0_#173a66] truncate">
                재설정 시 부여될 수 있는 능력치 및 등급별 수치 안내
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

        {/* 현재 장비 정보 요약 카드 */}
        {item && (
          <div className="mx-4 sm:mx-5 mt-4 p-3 bg-[#eef1f6] border border-[#c3cdda] rounded-xl flex items-center justify-between gap-2 text-xs">
            <div className="min-w-0">
              <span className="text-[10px] text-[#5b6a82] block">선택된 장비</span>
              <span className="font-bold text-[#2b3648] truncate block">{item.name}</span>
            </div>
            <div className="text-right shrink-0">
              <span className="text-[10px] text-purple-700 font-bold block">{item.rarity} 등급 수치 범위</span>
              <span className="font-mono font-black text-amber-700 text-sm">
                +{currentRange.min}% ~ +{currentRange.max}%
              </span>
            </div>
          </div>
        )}

        {/* 탭 네비게이션 */}
        <div className="flex items-center gap-1 px-4 sm:px-5 pt-3 pb-2 border-b border-[#c3cdda] overflow-x-auto no-scrollbar text-xs">
          <button
            onClick={() => setActiveTab('all')}
            className={`px-3 py-1.5 rounded-lg font-bold shrink-0 transition-colors ${
              activeTab === 'all'
                ? 'bg-purple-600 text-white shadow-sm'
                : 'bg-[#e3e8ef] text-[#5b6a82] hover:text-[#2b3648]'
            }`}
          >
            전체 보기
          </button>
          <button
            onClick={() => setActiveTab('offensive')}
            className={`px-3 py-1.5 rounded-lg font-bold shrink-0 transition-colors flex items-center gap-1 ${
              activeTab === 'offensive'
                ? 'bg-purple-600 text-white shadow-sm'
                : 'bg-[#e3e8ef] text-[#5b6a82] hover:text-[#2b3648]'
            }`}
          >
            <Sword size={12} /> 공격형
          </button>
          <button
            onClick={() => setActiveTab('defensive')}
            className={`px-3 py-1.5 rounded-lg font-bold shrink-0 transition-colors flex items-center gap-1 ${
              activeTab === 'defensive'
                ? 'bg-purple-600 text-white shadow-sm'
                : 'bg-[#e3e8ef] text-[#5b6a82] hover:text-[#2b3648]'
            }`}
          >
            <Shield size={12} /> 방어형
          </button>
          <button
            onClick={() => setActiveTab('special')}
            className={`px-3 py-1.5 rounded-lg font-bold shrink-0 transition-colors flex items-center gap-1 ${
              activeTab === 'special'
                ? 'bg-purple-600 text-white shadow-sm'
                : 'bg-[#e3e8ef] text-[#5b6a82] hover:text-[#2b3648]'
            }`}
          >
            <Zap size={12} /> 특수
          </button>
          <button
            onClick={() => setActiveTab('rates')}
            className={`px-3 py-1.5 rounded-lg font-bold shrink-0 transition-colors flex items-center gap-1 ${
              activeTab === 'rates'
                ? 'bg-purple-600 text-white shadow-sm'
                : 'bg-[#e3e8ef] text-[#5b6a82] hover:text-[#2b3648]'
            }`}
          >
            <Star size={12} /> 등급별 수치
          </button>
        </div>

        {/* 모달 본문 (스크롤) */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 text-xs leading-relaxed">
          {/* 1. 기본 능력치 (모든 장비 공통) */}
          {(activeTab === 'all' || activeTab === 'rates') && (
            <div className="bg-[#eef1f6] border border-[#c3cdda] rounded-xl p-3.5 space-y-2">
              <div className="flex items-center gap-1.5 text-[#3d4b61] font-bold">
                <Info size={14} className="text-indigo-700" />
                <span>공통 기본 스탯 (정수 증가)</span>
              </div>
              <p className="text-[11px] text-[#5b6a82]">
                모든 장비 부위에 공통으로 부여될 수 있는 기본 스탯 옵션입니다.
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1">
                {['STR +수치', 'INT +수치', 'DEF +수치', 'AGI +수치', 'WIS +수치', 'CTRL +수치', '최대 HP +수치', '최대 MP +수치'].map((opt, i) => (
                  <div key={i} className="bg-white border border-[#c3cdda] px-2 py-1.5 rounded text-center text-[#2b3648] text-[11px]">
                    {opt}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 2. 공격형 옵션 (무기, 악세사리) */}
          {(activeTab === 'all' || activeTab === 'offensive') && (
            <div className="bg-[#eef1f6] border border-amber-300 rounded-xl p-3.5 space-y-2">
              <div className="flex items-center gap-1.5 text-amber-700 font-bold">
                <Sword size={14} className="text-amber-700" />
                <span>공격형 옵션 (무기 및 악세사리)</span>
              </div>
              <p className="text-[11px] text-[#5b6a82]">
                무기 및 악세사리 부위에 가중치로 부여되는 공격 관련 옵션입니다.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                {[
                  '물리 공격력 +%',
                  '마법 공격력 +%',
                  '치명타 확률 +%',
                  '치명타 피해량 +%',
                  '물리 명중률 +%',
                  '마법 명중률 +%',
                  '{속성} 속성 피해 +%',
                  'STR +%',
                  'AGI +%',
                  'INT +%',
                  'WIS +%',
                  'CTRL +%'
                ].map((opt, i) => (
                  <div key={i} className="bg-white border border-[#c3cdda] px-2.5 py-1.5 rounded flex items-center justify-between text-[#2b3648] text-[11px]">
                    <span>• {opt}</span>
                    <span className="text-[10px] text-amber-700 font-mono">퍼센트</span>
                  </div>
                ))}
              </div>
              <p className="text-[10px] text-[#6b7a90] mt-1">
                * 속성 피해: 화염, 빙결, 전격, 신성, 암흑, 자연, 질풍 속성 중 무작위 부여
              </p>
            </div>
          )}

          {/* 3. 방어형 옵션 (방어구, 보조무기, 악세사리) */}
          {(activeTab === 'all' || activeTab === 'defensive') && (
            <div className="bg-[#eef1f6] border border-blue-300 rounded-xl p-3.5 space-y-2">
              <div className="flex items-center gap-1.5 text-blue-700 font-bold">
                <Shield size={14} className="text-blue-700" />
                <span>방어형 옵션 (방어구, 보조무기, 악세사리)</span>
              </div>
              <p className="text-[11px] text-[#5b6a82]">
                방어구, 방패, 보조무기, 악세사리에 주로 부여되는 생존 및 저항 관련 옵션입니다.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                {[
                  '물리 방어력 +%',
                  '마법 방어력 +%',
                  '물리 회피율 +%',
                  '마법 회피율 +%',
                  'DEF +%',
                  'WIS +%',
                  '상태이상 저항 +%'
                ].map((opt, i) => (
                  <div key={i} className="bg-white border border-[#c3cdda] px-2.5 py-1.5 rounded flex items-center justify-between text-[#2b3648] text-[11px]">
                    <span>• {opt}</span>
                    <span className="text-[10px] text-blue-700 font-mono">퍼센트</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. 특수 고급 옵션 (에픽, 유니크, 전설, 신화 전용) */}
          {(activeTab === 'all' || activeTab === 'special') && (
            <div className="bg-[#eef1f6] border border-purple-300 rounded-xl p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-purple-700 font-bold">
                  <Zap size={14} className="text-purple-700" />
                  <span>특수 옵션 (에픽 등급 이상 전용)</span>
                </div>
                <span className="text-[10px] text-purple-700 bg-purple-100 px-2 py-0.5 rounded border border-purple-300">
                  고급 룬 옵션
                </span>
              </div>
              <p className="text-[11px] text-[#5b6a82]">
                에픽, 유니크, 전설, 신화 등급의 고등급 장비에만 특별히 개방되는 강력한 옵션 풀입니다.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                {[
                  '최종 능력치 +%',
                  '모든 속성 피해 +%',
                  '모든 속성 저항 +%',
                  '{속성} 속성 피해 +%',
                  '{속성} 속성 저항 +%',
                  'CTRL +%',
                  '골드 획득량 +%',
                  '경험치 획득량 +%'
                ].map((opt, i) => (
                  <div key={i} className="bg-white border border-purple-300 px-2.5 py-1.5 rounded flex items-center justify-between text-purple-700 text-[11px]">
                    <span>★ {opt}</span>
                    <span className="text-[10px] text-purple-700 font-mono">특수</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 5. 등급별 퍼센트 수치 범위 표 */}
          {(activeTab === 'all' || activeTab === 'rates') && (
            <div className="bg-[#eef1f6] border border-[#c3cdda] rounded-xl p-3.5 space-y-2">
              <div className="flex items-center gap-1.5 text-[#3d4b61] font-bold">
                <Star size={14} className="text-amber-700" />
                <span>장비 등급별 옵션 퍼센트 수치 범위</span>
              </div>
              <p className="text-[11px] text-[#5b6a82]">
                장비의 등급이 높을수록 리롤 시 부여되는 옵션의 수치가 월등히 높아집니다.
              </p>
              <div className="space-y-1.5 pt-1">
                {[
                  { rarity: '노말', range: '1% ~ 5%', color: 'text-[#5b6a82]', isCur: currentRarity === ItemRarity.NORMAL },
                  { rarity: '마법', range: '5% ~ 10%', color: 'text-blue-700', isCur: currentRarity === ItemRarity.MAGIC },
                  { rarity: '레어', range: '5% ~ 15%', color: 'text-yellow-700', isCur: currentRarity === ItemRarity.RARE },
                  { rarity: '에픽', range: '10% ~ 20%', color: 'text-purple-700', isCur: currentRarity === ItemRarity.EPIC },
                  { rarity: '유니크', range: '15% ~ 25%', color: 'text-pink-700', isCur: currentRarity === ItemRarity.UNIQUE },
                  { rarity: '전설', range: '20% ~ 45%', color: 'text-amber-700', isCur: currentRarity === ItemRarity.LEGENDARY },
                  { rarity: '신화', range: '50% ~ 100%', color: 'text-red-700', isCur: currentRarity === ItemRarity.MYTHTIC }
                ].map((row, i) => (
                  <div
                    key={i}
                    className={`flex items-center justify-between px-3 py-1.5 rounded border text-[11px] ${
                      row.isCur
                        ? 'bg-purple-100 border-purple-500 shadow-sm'
                        : 'bg-white border-[#c3cdda]'
                    }`}
                  >
                    <span className={`font-bold ${row.color}`}>
                      {row.rarity} {row.isCur && '(현재 장비 등급)'}
                    </span>
                    <span className="font-mono font-black text-[#2b3648]">
                      +{row.range}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 모달 하단 닫기 버튼 */}
        <div className="p-3 sm:p-4 border-t border-[#c3cdda] bg-[#eef1f6]">
          <button
            onClick={onClose}
            className="w-full py-2.5 sm:py-3 bg-purple-700 hover:bg-purple-600 active:scale-98 text-white font-bold rounded-xl text-xs sm:text-sm shadow-md transition-all"
          >
            확인
          </button>
        </div>
      </div>
    </div>
  );
};
