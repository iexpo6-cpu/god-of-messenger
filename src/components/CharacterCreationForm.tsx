
import React, { useState, useEffect } from 'react';
import { User as UserIcon, Loader2, Sword, School, GraduationCap, Medal, Baby, MapPin, CheckCircle, Shield, Crosshair, Flame, Zap, Target, Eye, Bomb, Sparkles, Cpu } from 'lucide-react';
import { WORLD_GEOGRAPHY, SCHOOL_CONFIG, COMBAT_STYLE_CONFIG, START_DATE } from '../constants';
import { Location, SchoolTier, SchoolData, SimpleStudent, CombatStyle, LpcAppearance } from '../types';
import LpcCustomizerSection from './sprite/LpcCustomizerSection';
import { SpriteWalker } from './EventSceneStage';
import { generateClassmates, optimizeImage, getYear } from '../utils';
import {
  RPG_SPRITE_CATALOG,
  getRpgSpriteUrlByKey,
  normalizeGenderKey,
  pickRandomRpgSpriteKey
} from '../services/rpgSpriteManifest';

interface CharacterCreationData {
  name: string;
  age: string;
  gender: string;
  race: string;
  nation: string;
  appearance: string;
  personality: string;
  combatStyle: CombatStyle;
  startingLevel: number;
  currentLocation?: Location;
  schoolData?: SchoolData;
  visualUrl?: string;
  rpgSpriteKey?: string;
  lpcAppearance?: LpcAppearance;
}

interface Props {
  onSubmit: (data: CharacterCreationData) => void;
  isLoading: boolean;
}

import { CHARACTER_PRESETS } from '../appearance';

const RACES = ["인간","엘프","수인","마인"];

// 국가별 대륙 매핑
const NATION_TO_CONTINENT: Record<string, string> = (() => {
    const map: Record<string, string> = {};
    Object.entries(WORLD_GEOGRAPHY).forEach(([region, data]) => {
        Object.keys(data).forEach(nationName => {
            map[nationName] = region;
        });
    });
    return map;
})();

// 현대 국가 리스트 (인간 전용)
const MODERN_NATIONS = (() => {
    const nations: string[] = [];
    const excludedRegions = ['마계', '신계', '실바나르', '페랄디아', '아비살론', '기타'];
    
    Object.entries(WORLD_GEOGRAPHY).forEach(([region, data]) => {
        if (!excludedRegions.includes(region)) {
            Object.keys(data).forEach(nationName => {
                if (!nations.includes(nationName)) {
                    nations.push(nationName);
                }
            });
        }
    });
    
    return nations.sort();
})();

const MBTI_OPTIONS = [
    "ISTJ (신중하고 성실함)",
    "ISFJ (용감하고 온화함)",
    "INFJ (통찰력 있고 신비함)",
    "INTJ (용의주도한 전략가)",
    "ISTP (만능 재주꾼)",
    "ISFP (호기심 많은 예술가)",
    "INFP (열정적인 중재자)",
    "INTP (논리적인 사색가)",
    "ESTP (모험을 즐기는 사업가)",
    "ESFP (자유로운 영혼)",
    "ENFP (재기발랄한 활동가)",
    "ENTP (뜨거운 논쟁을 즐김)",
    "ESTJ (엄격한 관리자)",
    "ESFJ (사교적인 외교관)",
    "ENFJ (정의로운 사회운동가)",
    "ENTJ (대담한 통솔자)"
];

const STARTING_OPTIONS = [
    {
        id: 'elementary',
        tier: 'Elementary' as SchoolTier,
        label: '초급 레귤러스 학교',
        subLabel: '11~13세',
        level: 1,
        desc: '갓 입학한 학생. 기초 체력과 무기 사용법을 배웁니다.',
        icon: Baby,
        ages: ['11세', '12세', '13세']
    },
    {
        id: 'middle',
        tier: 'Middle' as SchoolTier,
        label: '중급 레귤러스 학교',
        subLabel: '14~16세',
        level: 5,
        desc: '성장기. 실전 대련과 전술의 기초를 익힙니다.',
        icon: School,
        ages: ['14세', '15세', '16세']
    },
    {
        id: 'high',
        tier: 'High' as SchoolTier,
        label: '고급 레귤러스 학교',
        subLabel: '17~19세',
        level: 10,
        desc: '해방을 목표로 하는 고강도 훈련 과정입니다.',
        icon: GraduationCap,
        ages: ['17세', '18세', '19세']
    },
    {
        id: 'adult',
        tier: 'University' as SchoolTier,
        label: '성인 (졸업 이후)',
        subLabel: '20세 이상',
        level: 30,
        desc: '학교를 졸업하고 사회에 나선 상태입니다. (퍼스트 클래스 해방 가능)',
        icon: Medal,
        ages: ['20세', '21세', '22세', '23세', '24세', '25세']
    }
];

const STYLE_ICONS: Record<string, React.FC<any>> = {
    Sword,
    Crosshair,
    Flame,
    Zap,
    Target,
    Eye,
    Bomb,
    Sparkles,
    Cpu
};

const CharacterCreationForm: React.FC<Props> = ({ onSubmit, isLoading }) => {
  const [formData, setFormData] = useState<Omit<CharacterCreationData, 'startingLevel'>>({
    name: '김미남',
    age: '',
    gender: '남성',
    race: '인간',
    nation: '대한민국',
    appearance: '',
    personality: 'ISTJ (신중하고 성실함)', 
    combatStyle: undefined as unknown as CombatStyle,
    visualUrl: CHARACTER_PRESETS['아시아'][0].url,
    rpgSpriteKey: '',
  });
  const [showAllSpriteGenders, setShowAllSpriteGenders] = useState(false);
  const [spriteMode, setSpriteMode] = useState<'official' | 'lpc'>('official');
  const [lpcAppearance, setLpcAppearance] = useState<LpcAppearance | null>(null);

  const [isCustomVisual, setIsCustomVisual] = useState(false);
  const [customVisualUrl, setCustomVisualUrl] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  // 스프라이트를 '무작위'로 둘 때 미리보기에 보여 줄 모습 (실제 결정은 제출 때)
  const previewRandomKey = React.useMemo(() => pickRandomRpgSpriteKey(formData.gender, 'human'), [formData.gender]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('이미지 파일만 업로드 가능합니다.');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      alert('파일 크기는 10MB 이하여야 합니다.');
      return;
    }

    setIsUploading(true);
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const base64 = event.target?.result as string;
        // 이미지 최적화 (Firestore 1MB 제한 대비)
        const optimizedBase64 = await optimizeImage(base64);
        setCustomVisualUrl(optimizedBase64);
        setFormData({ ...formData, visualUrl: optimizedBase64 });
      } catch (error) {
        console.error('Image optimization failed:', error);
        alert('이미지 최적화 중 오류가 발생했습니다.');
      } finally {
        setIsUploading(false);
      }
    };
    reader.onerror = () => {
      alert('파일 읽기 중 오류가 발생했습니다.');
      setIsUploading(false);
    };
    reader.readAsDataURL(file);
  };

  const getAvailablePresets = () => {
      let presets: any[] = [];
      if (formData.race === '마인') presets = CHARACTER_PRESETS['마계'] || CHARACTER_PRESETS['기타'];
      else if (formData.race === '엘프') presets = CHARACTER_PRESETS['엘프'] || CHARACTER_PRESETS['기타'];
      else if (formData.race === '수인') presets = CHARACTER_PRESETS['수인'] || CHARACTER_PRESETS['기타'];
      else {
          const continent = NATION_TO_CONTINENT[formData.nation] || '기타';
          presets = CHARACTER_PRESETS[continent as keyof typeof CHARACTER_PRESETS] || CHARACTER_PRESETS['기타'];
      }
      
      const genderKey = formData.gender === '남성' ? '_m' : formData.gender === '여성' ? '_f' : '';
      if (genderKey) {
          const filtered = presets.filter(p => p.id.includes(genderKey));
          if (filtered.length > 0) return filtered;
      }
      return presets;
  };

  const currentPresets = getAvailablePresets();

  const [selectedOptionId, setSelectedOptionId] = useState<string>('elementary');
  const [customNation, setCustomNation] = useState('');
  const [availableCities, setAvailableCities] = useState<string[]>([]);
  const [selectedCity, setSelectedCity] = useState<string>('');

  const currentOption = STARTING_OPTIONS.find(o => o.id === selectedOptionId)!;

  // 종족 변경 시 국가 강제 설정
  useEffect(() => {
    let newNation = formData.nation;
    let newVisualUrl = formData.visualUrl;
    let changed = false;

    if (formData.race === '마인' && formData.nation !== '네크로디움 제국') {
        newNation = '네크로디움 제국';
        newVisualUrl = (CHARACTER_PRESETS['마계'] || CHARACTER_PRESETS['기타'])[0].url;
        changed = true;
    } else if (formData.race === '엘프' && formData.nation !== '미르탈 숲연합') {
        newNation = '미르탈 숲연합';
        newVisualUrl = (CHARACTER_PRESETS['엘프'] || CHARACTER_PRESETS['기타'])[0].url;
        changed = true;
    } else if (formData.race === '수인' && formData.nation !== '레오니스 투기국') {
        newNation = '레오니스 투기국';
        newVisualUrl = (CHARACTER_PRESETS['수인'] || CHARACTER_PRESETS['기타'])[0].url;
        changed = true;
    } else if (formData.race === '인간') {
        if (['미르탈 숲연합', '레오니스 투기국', '네크로디움 제국'].includes(formData.nation)) {
            newNation = '대한민국';
            newVisualUrl = (CHARACTER_PRESETS['아시아'] || CHARACTER_PRESETS['기타'])[0].url;
            changed = true;
        }
    }
    
    if (changed) {
        setFormData(prev => ({ ...prev, nation: newNation, visualUrl: newVisualUrl }));
    }
  }, [formData.race, formData.nation]);

  // 국가 변경 시 도시 목록 업데이트 및 외형 초기화
  useEffect(() => {
      let cities: string[] = [];
      for (const regionKey in WORLD_GEOGRAPHY) {
          const nations = WORLD_GEOGRAPHY[regionKey];
          if (nations[formData.nation]) {
              cities = nations[formData.nation].cities;
              break;
          }
      }
      if (cities.length === 0 && formData.nation === '대한민국') {
          cities = ["서울", "부산", "인천", "대구", "대전", "광주"];
      }
      setAvailableCities(cities);
      if (cities.length > 0) setSelectedCity(cities[0]);
      else setSelectedCity('');

      // 국가 변경 시 해당 대륙의 첫 번째 외형으로 초기화
      const continent = NATION_TO_CONTINENT[formData.nation] || '기타';
      const presets = CHARACTER_PRESETS[continent as keyof typeof CHARACTER_PRESETS] || CHARACTER_PRESETS['기타'];
      const newVisualUrl = presets[0].url;
      if (formData.visualUrl !== newVisualUrl) {
          setFormData(prev => ({ ...prev, visualUrl: newVisualUrl }));
      }
  }, [formData.nation]);

  useEffect(() => {
      setFormData(prev => ({ 
          ...prev, 
          age: currentOption.ages[0],
          combatStyle: currentOption.tier !== 'University' ? (undefined as unknown as CombatStyle) : prev.combatStyle
      }));
  }, [selectedOptionId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.age) {
        setFormData(prev => ({ ...prev, age: currentOption.ages[0] }));
    }
    const finalNation = formData.nation === '기타(직접입력)' ? customNation : formData.nation;
    
    let region = "아시아"; 
    for (const r in WORLD_GEOGRAPHY) {
        if (WORLD_GEOGRAPHY[r][finalNation]) {
            region = r;
            break;
        }
    }
    
    const finalCity = selectedCity || "알 수 없음";

    const location: Location = {
        region: region,
        nation: finalNation,
        city: finalCity
    };

    let schoolData: SchoolData | undefined;
    if (currentOption.tier !== 'University') {
        const ageNum = parseInt(formData.age.replace(/[^0-9]/g, '')) || 11;
        const config = SCHOOL_CONFIG[currentOption.tier];
        const grade = Math.min(3, Math.max(1, ageNum - config.minAge + 1));
        
        schoolData = {
            tier: currentOption.tier,
            grade: grade,
            classNumber: Math.floor(Math.random() * 5) + 1,
            semester: 1,
            examsPassed: 0,
            classmates: generateClassmates(finalNation, 14, currentOption.tier, grade, [], 1, undefined, false, getYear(START_DATE)), 
            rank: 15, 
            reputation: 0,
            isGraduated: false,
            schoolName: `${finalCity} ${currentOption.label}`, 
            midtermPassed: false,
            finalPassed: false
        };
    }

    const finalSpriteKey = formData.rpgSpriteKey || pickRandomRpgSpriteKey(formData.gender, 'human');
    onSubmit({ 
        ...formData, 
        rpgSpriteKey: finalSpriteKey,
        lpcAppearance: spriteMode === 'lpc' && lpcAppearance ? lpcAppearance : undefined,
        age: formData.age || currentOption.ages[0],
        nation: finalNation,
        startingLevel: currentOption.level,
        currentLocation: location,
        schoolData: schoolData
    });
  };

  // ── 화면 ──────────────────────────────────────────────
  const inputCls = 'w-full bg-slate-950/70 border border-white/10 rounded-xl px-3.5 py-3 text-sm text-slate-100 placeholder:text-slate-600 focus:border-amber-300/70 focus:ring-2 focus:ring-amber-300/15 focus:outline-none transition-colors';
  const labelCls = 'block text-[11px] font-bold text-slate-400 mb-1.5';
  const selectedStyle = currentOption.tier === 'University' && formData.combatStyle
      ? Object.values(COMBAT_STYLE_CONFIG).find(c => c.style === formData.combatStyle)
      : undefined;
  const previewSpriteUrl = spriteMode === 'official'
      ? (formData.rpgSpriteKey ? getRpgSpriteUrlByKey(formData.rpgSpriteKey) : getRpgSpriteUrlByKey(previewRandomKey))
      : getRpgSpriteUrlByKey(previewRandomKey);
  const finalNationLabel = formData.nation === '기타(직접입력)' ? (customNation || '직접 입력') : formData.nation;

  /** 단계 제목 (번호 + 제목 + 설명) */
  const StepHead = ({ n, title, desc, right }: { n: number; title: string; desc?: string; right?: React.ReactNode }) => (
      <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-start gap-3 min-w-0">
              <span className="w-8 h-8 shrink-0 rounded-full border border-amber-300/50 bg-amber-500/10 text-amber-200 font-cinzel font-black flex items-center justify-center text-sm">{n}</span>
              <div className="min-w-0">
                  <h3 className="text-lg font-extrabold text-white leading-tight">{title}</h3>
                  {desc && <p className="text-[11.5px] text-slate-400 mt-0.5">{desc}</p>}
              </div>
          </div>
          {right}
      </div>
  );
  const sectionCls = 'rounded-2xl border border-white/10 bg-slate-950/55 backdrop-blur-sm p-4 sm:p-6';

  return (
    <div className="relative min-h-[100dvh] w-full bg-slate-950 font-sans text-slate-200 overflow-hidden">
        {/* 배경: 시작 화면 그림을 어둡고 흐리게 */}
        <img
            src="assets/visuals/title/title_bg.jpg"
            alt=""
            onError={(e) => {
                const img = e.currentTarget as HTMLImageElement;
                if (!img.src.includes('shingye_god_abode')) img.src = 'assets/visuals/backgrounds/shingye/shingye_god_abode.jpg';
            }}
            className="fixed inset-0 w-full h-full object-cover scale-110 blur-[6px] opacity-35 pointer-events-none"
            draggable={false}
        />
        <div className="fixed inset-0 bg-gradient-to-b from-slate-950/70 via-slate-950/85 to-slate-950 pointer-events-none" />

        <div className="relative z-10 flex flex-col h-[100dvh]">
            {/* 머리 */}
            <header className="shrink-0 px-4 sm:px-8 pt-5 pb-3 text-center sm:text-left">
                <div className="text-[10px] tracking-[0.45em] text-amber-200/80 font-cinzel">CREATE YOUR MESSENGER</div>
                <h2 className="mt-1 text-2xl sm:text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-100 via-amber-300 to-amber-100">
                    캐릭터 만들기
                </h2>
                <p className="text-[12px] text-slate-400 mt-0.5">신탁을 받을 당신은 어떤 사람인가요?</p>
            </header>

            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar">
              <div className="max-w-6xl mx-auto px-4 sm:px-8 pb-6 flex flex-col lg:flex-row gap-5 lg:gap-7">

                {/* 왼쪽: 지금 만든 캐릭터 미리보기 카드 */}
                <aside className="lg:w-[300px] shrink-0 lg:sticky lg:top-0 self-start w-full">
                    <div className="rounded-3xl border border-amber-200/20 bg-gradient-to-b from-slate-900/90 to-slate-950/90 shadow-[0_20px_60px_rgba(0,0,0,.5)] overflow-hidden">
                        <div className="relative h-72 bg-slate-900">
                            {formData.visualUrl ? (
                                <img src={formData.visualUrl} alt="초상화" className="w-full h-full object-cover object-top" referrerPolicy="no-referrer" />
                            ) : (
                                <UserIcon size={56} className="absolute inset-0 m-auto text-slate-700" />
                            )}
                            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent" />
                            {/* 필드에서 걸어 다닐 모습 */}
                            <div className="absolute right-3 bottom-3 w-16 h-16 rounded-2xl bg-slate-950/70 border border-white/15 overflow-hidden flex items-end justify-center" title="필드에서 걸어 다닐 모습">
                                <div style={{ marginBottom: -4 }}>
                                    <SpriteWalker url={previewSpriteUrl} dir="down" walking size={60} />
                                </div>
                                {!formData.rpgSpriteKey && spriteMode === 'official' && (
                                    <span className="absolute top-0.5 left-1 text-[10px]" title="스프라이트를 고르지 않으면 무작위로 정해집니다">🎲</span>
                                )}
                            </div>
                            <div className="absolute left-4 bottom-3 right-24">
                                <div className="text-[10px] font-cinzel tracking-[0.3em] text-amber-200/80">Lv.{currentOption.level}</div>
                                <div className="text-2xl font-black text-white truncate drop-shadow">{formData.name || '이름 없음'}</div>
                            </div>
                        </div>
                        <dl className="px-4 py-3 grid grid-cols-2 gap-x-3 gap-y-2 text-[12px]">
                            {[
                                ['나이', formData.age || currentOption.ages[0]],
                                ['성별', formData.gender],
                                ['종족', formData.race],
                                ['시작', currentOption.label.replace(' 레귤러스 학교', '')],
                                ['국가', finalNationLabel],
                                ['도시', selectedCity || '—'],
                            ].map(([k, v]) => (
                                <div key={k} className="min-w-0">
                                    <dt className="text-[10px] text-slate-500 font-bold">{k}</dt>
                                    <dd className="text-slate-100 font-bold truncate">{v}</dd>
                                </div>
                            ))}
                            <div className="col-span-2 min-w-0">
                                <dt className="text-[10px] text-slate-500 font-bold">전투 계열</dt>
                                <dd className="text-slate-100 font-bold truncate">
                                    {currentOption.tier !== 'University' ? '학교에서 정해요' : selectedStyle ? selectedStyle.label : <span className="text-amber-300/80">아직 고르지 않음</span>}
                                </dd>
                            </div>
                            <div className="col-span-2 min-w-0">
                                <dt className="text-[10px] text-slate-500 font-bold">성격</dt>
                                <dd className="text-slate-100 font-bold truncate">{formData.personality}</dd>
                            </div>
                        </dl>
                    </div>
                </aside>

                {/* 오른쪽: 단계별 입력 */}
                <form onSubmit={handleSubmit} className="flex-1 min-w-0 space-y-5">

                    {/* 1. 기본 정보 */}
                    <section className={sectionCls}>
                        <StepHead n={1} title="기본 정보" desc="이름과 태어난 곳을 정해요." />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="sm:col-span-2">
                                <label className={labelCls}>이름</label>
                                <input required type="text" className={`${inputCls} text-base font-bold`}
                                    value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} placeholder="캐릭터 이름" />
                            </div>

                            <div>
                                <label className={labelCls}>성별</label>
                                <div className="grid grid-cols-3 gap-1.5">
                                    {['남성', '여성', '기타'].map(g => (
                                        <button key={g} type="button" onClick={() => setFormData({ ...formData, gender: g })}
                                            className={`py-2.5 rounded-xl text-sm font-bold border transition-all cursor-pointer ${formData.gender === g ? 'bg-amber-500/20 border-amber-300/70 text-amber-100' : 'bg-slate-950/60 border-white/10 text-slate-400 hover:text-slate-200'}`}>
                                            {g}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div>
                                <label className={labelCls}>종족</label>
                                <div className="grid grid-cols-4 gap-1.5">
                                    {RACES.map(r => (
                                        <button key={r} type="button" onClick={() => setFormData({ ...formData, race: r })}
                                            className={`py-2.5 rounded-xl text-sm font-bold border transition-all cursor-pointer ${formData.race === r ? 'bg-amber-500/20 border-amber-300/70 text-amber-100' : 'bg-slate-950/60 border-white/10 text-slate-400 hover:text-slate-200'}`}>
                                            {r}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div>
                                <label className={labelCls}>국가</label>
                                <select
                                    className={`${inputCls} ${formData.race !== '인간' ? 'opacity-70 cursor-not-allowed' : ''}`}
                                    value={formData.nation}
                                    onChange={e => setFormData({...formData, nation: e.target.value})}
                                    disabled={formData.race !== '인간'}
                                >
                                    {formData.race === '인간' ? (
                                        MODERN_NATIONS.map(n => <option key={n} value={n}>{n}</option>)
                                    ) : (
                                        <option value={formData.nation}>{formData.nation}</option>
                                    )}
                                </select>
                                {formData.race !== '인간' && (
                                    <p className="text-[10.5px] text-amber-300/70 mt-1">{formData.race} 종족은 전용 국가에서 시작해요.</p>
                                )}
                            </div>
                            <div>
                                <label className={labelCls}>시작 도시</label>
                                {availableCities.length > 0 ? (
                                    <div className="relative">
                                        <select
                                            className={`${inputCls} pl-9`}
                                            value={selectedCity}
                                            onChange={e => setSelectedCity(e.target.value)}
                                        >
                                            {availableCities.map(city => <option key={city} value={city}>{city}</option>)}
                                        </select>
                                        <MapPin size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-amber-300/70 pointer-events-none"/>
                                    </div>
                                ) : (
                                    <input
                                        type="text"
                                        className={inputCls}
                                        value={selectedCity}
                                        onChange={e => setSelectedCity(e.target.value)}
                                        placeholder="도시 이름 입력"
                                    />
                                )}
                            </div>
                        </div>
                    </section>

                    {/* 2. 시작 시점 */}
                    <section className={sectionCls}>
                        <StepHead n={2} title="시작 시점" desc="어느 나이에서 이야기를 시작할지 골라요." />
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                            {STARTING_OPTIONS.map((option) => {
                                const Icon = option.icon;
                                const isSelected = selectedOptionId === option.id;
                                return (
                                    <button
                                        key={option.id}
                                        type="button"
                                        onClick={() => setSelectedOptionId(option.id)}
                                        className={`relative p-3.5 rounded-2xl border text-left transition-all duration-200 flex flex-col cursor-pointer ${
                                            isSelected
                                            ? 'bg-gradient-to-b from-amber-500/20 to-amber-500/5 border-amber-300/70 shadow-[0_0_20px_rgba(251,191,36,.15)]'
                                            : 'bg-slate-950/50 border-white/10 hover:border-white/25'
                                        }`}
                                    >
                                        <div className="flex justify-between items-start mb-2">
                                            <div className={`p-1.5 rounded-lg ${isSelected ? 'bg-amber-300 text-slate-950' : 'bg-white/5 text-slate-400'}`}>
                                                <Icon size={17} />
                                            </div>
                                            <span className={`text-[10px] font-black px-1.5 py-0.5 rounded-md ${isSelected ? 'bg-amber-300/20 text-amber-100' : 'bg-white/5 text-slate-400'}`}>
                                                Lv.{option.level}
                                            </span>
                                        </div>
                                        <h4 className={`font-extrabold text-sm leading-tight ${isSelected ? 'text-amber-100' : 'text-slate-200'}`}>
                                            {option.label}
                                        </h4>
                                        <span className="text-[11px] text-slate-400 font-bold mt-0.5">{option.subLabel}</span>
                                        <p className="text-[11px] text-slate-500 leading-relaxed mt-2">
                                            {option.desc}
                                        </p>
                                    </button>
                                );
                            })}
                        </div>
                        <div className="mt-3">
                            <label className={labelCls}>나이</label>
                            <div className="flex flex-wrap gap-1.5">
                                {currentOption.ages.map(age => (
                                    <button key={age} type="button" onClick={() => setFormData({ ...formData, age })}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${(formData.age || currentOption.ages[0]) === age ? 'bg-amber-500/20 border-amber-300/70 text-amber-100' : 'bg-slate-950/60 border-white/10 text-slate-400 hover:text-slate-200'}`}>
                                        {age}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </section>

                    {/* 3. 전투 계열 */}
                    <section className={sectionCls}>
                        {currentOption.tier === 'University' ? (
                            <>
                                <StepHead
                                    n={3}
                                    title="전투 계열"
                                    desc="주로 싸우는 방식을 골라요."
                                    right={<span className="hidden sm:inline text-[10.5px] text-amber-200 font-bold bg-amber-500/10 border border-amber-300/30 px-2 py-1 rounded-full shrink-0">특화 무기 공격력 +10% · 숙련도 Lv.10으로 시작</span>}
                                />
                                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
                                    {Object.values(COMBAT_STYLE_CONFIG).filter(cfg => cfg.tier === 1).map((cfg) => {
                                        const IconComponent = STYLE_ICONS[cfg.iconName] || Sword;
                                        const isSelected = formData.combatStyle === cfg.style;
                                        return (
                                            <button
                                                key={cfg.style}
                                                type="button"
                                                onClick={() => setFormData({ ...formData, combatStyle: cfg.style })}
                                                className={`relative p-3 rounded-2xl border text-left transition-all duration-200 cursor-pointer ${
                                                    isSelected
                                                    ? 'bg-gradient-to-b from-amber-500/20 to-amber-500/5 border-amber-300/70'
                                                    : 'bg-slate-950/50 border-white/10 hover:border-white/25'
                                                }`}
                                            >
                                                <div className="flex items-center gap-2.5">
                                                    <div className={`p-2 rounded-xl shrink-0 ${isSelected ? 'bg-amber-300 text-slate-950' : 'bg-white/5 text-slate-400'}`}>
                                                        <IconComponent size={17} />
                                                    </div>
                                                    <div className="min-w-0 flex-1">
                                                        <h4 className={`font-extrabold text-sm ${isSelected ? cfg.color : 'text-slate-200'}`}>{cfg.label}</h4>
                                                        <span className="text-[10.5px] text-amber-200/80">{cfg.specialtyText}</span>
                                                    </div>
                                                    {isSelected && <CheckCircle size={16} className="text-amber-300 shrink-0" />}
                                                </div>
                                                <p className="text-[11px] text-slate-400 leading-relaxed mt-2">{cfg.description}</p>
                                            </button>
                                        );
                                    })}
                                </div>
                            </>
                        ) : (
                            <>
                                <StepHead n={3} title="전투 계열" desc="학생은 학교에서 기초 수련을 하며 성장해요." />
                                <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[.03] p-3">
                                    <GraduationCap size={20} className="text-amber-300 shrink-0" />
                                    <p className="text-xs text-slate-400 leading-relaxed">
                                        졸업한 뒤나 학교 활동을 통해 전투 계열을 자유롭게 고르고 해방할 수 있어요.
                                    </p>
                                </div>
                            </>
                        )}
                    </section>

                    {/* 4. 초상화 */}
                    <section className={sectionCls}>
                        <StepHead
                            n={4}
                            title="초상화"
                            desc="대화창과 캐릭터 시트에 나올 얼굴이에요."
                            right={
                                <button
                                    type="button"
                                    onClick={() => setIsCustomVisual(!isCustomVisual)}
                                    className={`text-[11px] px-3 py-1.5 rounded-full border font-bold transition-all shrink-0 cursor-pointer ${isCustomVisual ? 'bg-amber-500/20 border-amber-300/60 text-amber-100' : 'bg-slate-950/60 border-white/10 text-slate-400 hover:text-slate-200'}`}
                                >
                                    {isCustomVisual ? '기본 초상화에서 고르기' : '내 그림 쓰기'}
                                </button>
                            }
                        />
                        {isCustomVisual ? (
                            <div className="flex gap-4 items-start">
                                <div className="w-24 h-32 bg-slate-950 rounded-xl border border-white/10 overflow-hidden shrink-0 flex items-center justify-center">
                                    {customVisualUrl ? (
                                        <img src={customVisualUrl} alt="미리보기" className="w-full h-full object-cover" referrerPolicy="no-referrer" onError={() => setCustomVisualUrl('')} />
                                    ) : (
                                        <UserIcon size={32} className="text-slate-700" />
                                    )}
                                </div>
                                <div className="flex-1 space-y-3 min-w-0">
                                    <input
                                        type="text"
                                        className={inputCls}
                                        placeholder="이미지 주소 (https://...)"
                                        value={customVisualUrl}
                                        onChange={(e) => {
                                            setCustomVisualUrl(e.target.value);
                                            setFormData({ ...formData, visualUrl: e.target.value });
                                        }}
                                    />
                                    <label className="cursor-pointer w-full rounded-xl border-2 border-dashed border-amber-300/30 bg-amber-500/[.05] hover:bg-amber-500/[.1] py-3 flex items-center justify-center gap-2 text-sm font-bold text-amber-100 transition-colors">
                                        <input
                                            type="file"
                                            className="hidden"
                                            accept="image/*"
                                            onChange={handleFileUpload}
                                            disabled={isUploading}
                                        />
                                        {isUploading ? <><Loader2 size={15} className="animate-spin" /> 올리는 중...</> : '이미지 파일 올리기'}
                                    </label>
                                    <p className="text-[10.5px] text-slate-500 leading-relaxed">
                                        투명 배경(PNG)을 권장해요. 10MB 이하, 올리면 자동으로 크기를 줄입니다.
                                    </p>
                                </div>
                            </div>
                        ) : (
                            <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2 max-h-64 overflow-y-auto p-1 custom-scrollbar">
                                {currentPresets.map((preset) => {
                                    const sel = formData.visualUrl === preset.url;
                                    return (
                                        <button
                                            key={preset.id}
                                            type="button"
                                            onClick={() => setFormData({ ...formData, visualUrl: preset.url })}
                                            className={`relative aspect-[3/4] rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${
                                                sel
                                                ? 'border-amber-300 shadow-[0_0_14px_rgba(251,191,36,.45)]'
                                                : 'border-transparent opacity-70 hover:opacity-100 hover:border-white/30'
                                            }`}
                                            title={preset.label}
                                        >
                                            <img src={preset.url} alt={preset.label} className="w-full h-full object-cover" loading="lazy" />
                                            {sel && (
                                                <div className="absolute top-1 right-1 bg-amber-300 text-slate-950 rounded-full p-0.5">
                                                    <CheckCircle size={11} />
                                                </div>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </section>

                    {/* 5. 필드 캐릭터 */}
                    <section className={sectionCls}>
                        <StepHead
                            n={5}
                            title="필드 캐릭터"
                            desc="도시·던전을 걸어 다닐 도트 캐릭터예요. 지역과 상관없이 고를 수 있어요."
                            right={spriteMode === 'official' ? (
                                <button type="button" onClick={() => setShowAllSpriteGenders(v => !v)} className="text-[11px] text-slate-400 hover:text-amber-200 underline shrink-0 cursor-pointer">
                                    {showAllSpriteGenders ? '내 성별만' : `전체 ${RPG_SPRITE_CATALOG.length}종`}
                                </button>
                            ) : undefined}
                        />
                        <div className="inline-flex p-1 rounded-xl bg-slate-950/70 border border-white/10 mb-3">
                            {[
                                { id: 'official' as const, label: '기본 캐릭터' },
                                { id: 'lpc' as const, label: '파츠 조합 (LPC)' }
                            ].map(opt => (
                                <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() => setSpriteMode(opt.id)}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                        spriteMode === opt.id ? 'bg-amber-300 text-slate-950' : 'text-slate-400 hover:text-slate-200'
                                    }`}
                                >
                                    {opt.label}
                                </button>
                            ))}
                        </div>
                        {spriteMode === 'lpc' ? (
                            <div className="p-3 bg-slate-950/70 border border-white/10 rounded-xl">
                                <LpcCustomizerSection onDark
                                    appearance={lpcAppearance}
                                    onChange={setLpcAppearance}
                                    gender={formData.gender}
                                    showPreview
                                />
                            </div>
                        ) : (
                            <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-2 max-h-60 overflow-y-auto custom-scrollbar p-1">
                                <button
                                    type="button"
                                    onClick={() => setFormData({ ...formData, rpgSpriteKey: '' })}
                                    className={`p-2 rounded-xl border flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                                        !formData.rpgSpriteKey
                                            ? 'bg-amber-500/15 border-amber-300/70 text-amber-100'
                                            : 'bg-slate-950/60 border-white/10 text-slate-400 hover:border-white/25'
                                    }`}
                                >
                                    <div className="w-12 h-12 rounded-lg bg-white/5 flex items-center justify-center text-xl">🎲</div>
                                    <span className="text-[10px] font-bold text-center leading-tight">무작위</span>
                                </button>
                                {RPG_SPRITE_CATALOG.filter(
                                    item => showAllSpriteGenders || item.gender === normalizeGenderKey(formData.gender)
                                ).map(item => {
                                    const selected = formData.rpgSpriteKey === item.key;
                                    return (
                                        <button
                                            key={item.key}
                                            type="button"
                                            onClick={() => setFormData({ ...formData, rpgSpriteKey: item.key })}
                                            className={`p-2 rounded-xl border flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                                                selected
                                                    ? 'bg-amber-500/15 border-amber-300/70 text-amber-100'
                                                    : 'bg-slate-950/60 border-white/10 text-slate-300 hover:border-white/25'
                                            }`}
                                        >
                                            <div
                                                className="w-12 h-12 rounded-lg bg-white/5 shrink-0"
                                                style={{
                                                    backgroundImage: `url(${getRpgSpriteUrlByKey(item.key)})`,
                                                    backgroundPosition: '-48px 0px',
                                                    backgroundSize: '144px 192px',
                                                    backgroundRepeat: 'no-repeat',
                                                    imageRendering: 'pixelated'
                                                }}
                                            />
                                            <span className="text-[10px] font-bold text-center leading-tight truncate w-full">{item.label}</span>
                                            <span className="text-[9px] text-slate-500">{item.tag}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </section>

                    {/* 6. 성격·외모 */}
                    <section className={sectionCls}>
                        <StepHead n={6} title="성격과 외모" desc="AI가 대사와 이야기를 만들 때 참고해요." />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className={labelCls}>성격 (MBTI)</label>
                                <select
                                    className={inputCls}
                                    value={formData.personality}
                                    onChange={e => setFormData({...formData, personality: e.target.value})}
                                >
                                    {MBTI_OPTIONS.map(mbti => (
                                        <option key={mbti} value={mbti}>{mbti}</option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className={labelCls}>외모 묘사 (선택)</label>
                                <input type="text" className={inputCls}
                                    value={formData.appearance} onChange={e => setFormData({...formData, appearance: e.target.value})} placeholder="예: 흑발의 차분한 인상, 오른쪽 눈가에 흉터" />
                            </div>
                        </div>
                    </section>
                </form>
              </div>
            </div>

            {/* 아래 고정 줄: 요약 + 시작 */}
            <div className="shrink-0 border-t border-amber-200/15 bg-slate-950/90 backdrop-blur px-4 sm:px-8 py-3" style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}>
                <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
                    <div className="min-w-0 text-[12px] text-slate-400 truncate">
                        <span className="text-white font-bold">{formData.name || '이름 없음'}</span>
                        <span className="hidden sm:inline"> · {formData.age || currentOption.ages[0]} · {formData.race} · {finalNationLabel} {selectedCity}</span>
                        {!selectedCity && <span className="text-amber-300"> · 시작 도시를 정해 주세요</span>}
                    </div>
                    <button
                        onClick={handleSubmit}
                        disabled={isLoading || !formData.name || !selectedCity}
                        className="shrink-0 py-3 px-6 sm:px-8 rounded-xl font-black text-slate-950 bg-gradient-to-r from-amber-300 via-amber-200 to-amber-300 hover:brightness-110 shadow-[0_6px_24px_rgba(251,191,36,.3)] flex items-center gap-2 transition-all active:scale-[.98] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    >
                        {isLoading ? (
                            <>
                                <Loader2 className="animate-spin" size={18} /> 세계를 만드는 중...
                            </>
                        ) : (
                            <>
                                여정 시작하기 <Sword size={18} />
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    </div>
  );
};

export default CharacterCreationForm;
