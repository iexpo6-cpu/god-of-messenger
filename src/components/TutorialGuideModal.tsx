import React from 'react';
import { X, GraduationCap, Compass, BookOpen, MapPin, Swords, Heart, Shield, Sparkles, School } from 'lucide-react';
import { Character, JobType } from '../types';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  character: Character;
  onOpenCity?: () => void;
}

export const TutorialGuideModal: React.FC<Props> = ({
  isOpen,
  onClose,
  character,
  onOpenCity
}) => {
  if (!isOpen || !character) return null;

  const isStudent = character.job === JobType.STUDENT || (character.age && parseInt(character.age, 10) < 20);

  const handleCityAction = () => {
    onClose();
    if (onOpenCity) {
      onOpenCity();
    }
  };

  return (
    <div className="game-overlay fixed inset-0 z-[1000] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div 
        className="border-2 border-[#2c4a73] p-[3px] shadow-[inset_0_0_0_2px_#f4f8fd,0_18px_50px_rgba(0,0,0,.65)] w-full max-w-lg bg-[#cfd9e6]   rounded-3xl  flex flex-col max-h-[88vh] overflow-hidden text-slate-100"
        onClick={e => e.stopPropagation()}
      >
        {/* 상단 헤더 */}
        <div className="bg-gradient-to-b from-[#8fc2f2] via-[#4d8bd3] to-[#2f66a8] border-b border-[#2c5488] shadow-[inset_0_1px_0_rgba(255,255,255,.55)] px-5 py-4       flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-100 border border-amber-400 flex items-center justify-center text-amber-700 shrink-0">
              <Compass size={18} />
            </div>
            <div>
              <h3 className="text-base font-black text-white [text-shadow:0_1px_0_#173a66] tracking-wide flex items-center gap-1.5">
                모험 시작 길잡이
                <Sparkles size={14} className="text-amber-700" />
              </h3>
              <p className="text-[11px] text-white [text-shadow:0_1px_0_#173a66]">
                {character.name}님, 신의 사자로서의 첫걸음입니다.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="shrink-0 w-7 h-6 flex items-center justify-center rounded-md border border-[#7a2417] bg-gradient-to-b from-[#ff9a7d] to-[#d9432a] text-white shadow-[inset_0_1px_0_rgba(255,255,255,.55)] cursor-pointer"
            title="닫기"
          >
            <X size={18} />
          </button>
        </div>

        {/* 본문 스크롤 영역 (모바일 최적화) */}
        <div className="p-4 sm:p-5 overflow-y-auto custom-scrollbar space-y-4 text-xs">
          {/* 캐릭터 맞춤 신분 배너 */}
          <div className={`p-4 rounded-2xl border ${isStudent ? 'bg-indigo-100 border-indigo-400' : 'bg-emerald-100 border-emerald-400'} flex flex-col gap-2`}>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-[#5b6a82]">현재 신분</span>
              <span className={`px-2.5 py-0.5 rounded-full font-bold text-[11px] flex items-center gap-1.5 ${isStudent ? 'bg-indigo-100 text-indigo-700 border border-indigo-400' : 'bg-emerald-100 text-emerald-700 border border-emerald-400'}`}>
                {isStudent ? <GraduationCap size={13} /> : <Swords size={13} />}
                {isStudent ? '학생 신분' : '자유 모험가'}
              </span>
            </div>
            <p className="text-sm font-black text-[#2b3648]">
              {isStudent ? '학생의 삶이 시작됩니다!' : '모험가로서 첫발을 내딛습니다!'}
            </p>
            <p className="text-[#3d4b61] leading-relaxed text-[11px]">
              {isStudent
                ? `${String(character.age).replace(/세$/, '')}세, 학교에 적을 두고 있습니다. 방과 후엔 마을과 던전을 오갈 수 있습니다.`
                : `의뢰, 던전, 세력 확장. 어디로 갈지는 당신의 몫입니다.`}
            </p>
          </div>

          {/* 신분별 행동 요령 안내 */}
          {isStudent ? (
            <div className="bg-[#eef1f6] border border-[#c3cdda] rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center gap-2 font-bold text-amber-700 text-xs">
                <School size={15} />
                <span>추천 첫걸음</span>
              </div>
              <ul className="space-y-2 text-[#3d4b61] text-[11px] leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="text-amber-700 font-bold shrink-0">1.</span>
                  <div>
                    <strong className="text-[#2b3648]">등교:</strong> <strong className="text-amber-700">[빠른 이동]</strong>의 <strong className="text-indigo-700">[학교]</strong>를 누르세요.
                  </div>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-amber-700 font-bold shrink-0">2.</span>
                  <div>
                    <strong className="text-[#2b3648]">수업과 훈련:</strong> 교실에서 배우고, 연무장에서 몸을 단련하세요.
                  </div>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-amber-700 font-bold shrink-0">3.</span>
                  <div>
                    <strong className="text-[#2b3648]">인연:</strong> 친구와 대화하고, 동아리에 들어 보세요.
                  </div>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-amber-700 font-bold shrink-0">4.</span>
                  <div>
                    <strong className="text-[#2b3648]">방과 후:</strong> 주점과 던전에서 용돈과 경험을 쌓으세요.
                  </div>
                </li>
              </ul>
            </div>
          ) : (
            <div className="bg-[#eef1f6] border border-[#c3cdda] rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center gap-2 font-bold text-amber-700 text-xs">
                <Compass size={15} />
                <span>추천 첫걸음</span>
              </div>
              <ul className="space-y-2 text-[#3d4b61] text-[11px] leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="text-amber-700 font-bold shrink-0">1.</span>
                  <div>
                    <strong className="text-[#2b3648]">용병 길드:</strong> <strong className="text-amber-700">[도시]</strong>에서 첫 의뢰를 받으세요.
                  </div>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-amber-700 font-bold shrink-0">2.</span>
                  <div>
                    <strong className="text-[#2b3648]">던전:</strong> <strong className="text-emerald-700">[던전]</strong>에서 몬스터를 잡고 장비를 얻으세요.
                  </div>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-amber-700 font-bold shrink-0">3.</span>
                  <div>
                    <strong className="text-[#2b3648]">상점:</strong> 물약과 방어구를 사서 가방에서 착용하세요.
                  </div>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-amber-700 font-bold shrink-0">4.</span>
                  <div>
                    <strong className="text-[#2b3648]">거점:</strong> 자금을 모아 거점과 시설을 세우세요.
                  </div>
                </li>
              </ul>
            </div>
          )}

          {/* 공통 모험 팁 */}
          <div className="bg-[#eef1f6] border border-[#c3cdda] rounded-2xl p-4 space-y-2 text-[#3d4b61]">
            <h4 className="text-xs font-bold text-amber-700 flex items-center gap-1.5">
              <BookOpen size={14} />
              <span>알아두면 좋은 점</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-[11px]">
              <div className="p-2.5 rounded-xl bg-white border border-[#c3cdda]">
                <div className="font-bold text-[#2b3648] mb-1 flex items-center gap-1">
                  <Shield size={12} className="text-blue-700" /> 휴식과 회복
                </div>
                <p className="text-[#5b6a82] leading-normal">
                  지치면 [휴식]으로 회복하세요.
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-white border border-[#c3cdda]">
                <div className="font-bold text-[#2b3648] mb-1 flex items-center gap-1">
                  <Heart size={12} className="text-pink-700" /> 동료
                </div>
                <p className="text-[#5b6a82] leading-normal">
                  호감도를 쌓아 영입하면 함께 싸웁니다.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* 하단 액션 버튼 */}
        <div className="p-4 bg-[#eef1f6] border-t border-[#c3cdda] flex items-center gap-2 shrink-0">
          <button
            onClick={handleCityAction}
            className="flex-1 py-3 px-3 rounded-2xl font-bold text-xs bg-[#e3e8ef] hover:bg-[#e3e8ef] text-amber-700 border border-amber-400 flex items-center justify-center gap-1.5 active:scale-98 transition-all"
          >
            <MapPin size={14} />
            {isStudent ? '도시로 가기' : '도시 둘러보기'}
          </button>
          <button
            onClick={onClose}
            className="flex-1 py-3 px-3 rounded-2xl font-bold text-xs bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 text-white shadow-lg active:scale-98 transition-all flex items-center justify-center gap-1.5"
          >
            <Sparkles size={14} />
            모험 시작하기
          </button>
        </div>
      </div>
    </div>
  );
};

export default TutorialGuideModal;
