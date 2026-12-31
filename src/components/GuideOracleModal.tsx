/**
 * 엘라의 신탁 대화창 — 길잡이 2·3단계 (docs/GUIDE_DESIGN.md)
 * - 자동 팝업(dialogueId 있음): 대사를 한 줄씩 넘겨 보고, 끝나면 목표를 보여준다.
 * - 다시 보기(dialogueId 없음): 지난 대사 + 막별 목표 현황.
 * - 갈림길(fork_choice): 대사 뒤 신계/마계 선택 → 확인 → 엘라의 반응 대사 + 길 목표.
 */
import React from 'react';
import TheaterFirst from './stage/TheaterFirst';
import { X, Sun, CheckCircle2, Circle, ChevronRight, ScrollText, Skull, AlertTriangle, Crown, Swords, Sparkles } from 'lucide-react';
import { Character, GuideAct, GuidePath } from '../types';
import { GUIDE_ACTS, GUIDE_OBJECTIVES, GUIDE_FORK_LEVEL, GUIDE_PATH_OBJECTIVES, GUIDE_PATH_LABEL, GuideObjective } from '../services/guideService';
import { getGuideDialogue, getUnlockedGuideDialogues, renderGuideLine, ELLA_SPEAKER, IMPERIAL_SPEAKER, DARK_CHOICE_DIALOGUE_ID } from '../services/guideScript';
import { getImperialChoiceStatus } from '../services/guideEndingService';
import { generateGuideFlavor, getCachedGuideFlavor, hasGuideAiKey } from '../services/guideFlavorService';

interface Props {
  character: Character;
  /** 자동 팝업으로 띄운 대사 id. 없으면 다시 보기(archive) 모드 */
  dialogueId?: string;
  /** 닫을 때 본 것으로 기록할 대사 id 목록 */
  onClose: (seenDialogueIds?: string[]) => void;
  /** 갈림길에서 길을 확정 */
  onChoosePath?: (path: GuidePath) => void;
  /** 마계의 길 결말 선택 (충성 = 바로 엔딩, 배신 = 임페리얼 결전 시작) */
  onChooseDarkEnding?: (choice: DarkEndingChoice) => void;
}

type DarkEndingChoice = 'loyal' | 'betrayal';

const DARK_ENDING_CARDS: { choice: DarkEndingChoice; label: string; desc: string; confirm: string }[] = [
  { choice: 'loyal', label: '충성을 맹세한다', desc: '임페리얼이 신좌에 오르고, 당신은 마계의 대장군이 된다. 지금 직위는 그대로, 전 능력치 +10만.',
    confirm: '충성을 맹세하면 결말이 확정됩니다. 신좌는 임페리얼의 것이 됩니다.' },
  { choice: 'betrayal', label: '칼을 뽑는다', desc: '마신 임페리얼과 결전을 벌인다. 이기면 신계와 마계를 모두 손에 쥔 유일신(마신)이 된다.',
    confirm: '임페리얼과의 결전이 바로 시작됩니다. 지더라도 추방되지 않고, "신탁"에서 다시 도전할 수 있습니다.' },
];

const ObjectiveRows: React.FC<{ objectives: GuideObjective[]; done: Set<string>; coreId?: string }> = ({ objectives, done, coreId }) => (
  <>
    {objectives.map(o => {
      const isDone = done.has(o.id);
      return (
        <div key={o.id} className={`flex items-start gap-2 p-2 rounded-xl border ${isDone ? 'bg-emerald-100 border-emerald-300' : 'bg-[#eef1f6] border-[#c3cdda]'}`}>
          {isDone ? <CheckCircle2 size={14} className="text-emerald-700 shrink-0 mt-0.5" /> : <Circle size={14} className="text-[#6b7a90] shrink-0 mt-0.5" />}
          <div className="min-w-0">
            <div className={`text-[12px] font-bold ${isDone ? 'text-emerald-700 line-through decoration-emerald-700' : 'text-[#2b3648]'}`}>
              {o.id === coreId && <span className="text-amber-700 mr-1" title="다음 막으로 넘어가는 핵심 목표">★</span>}
              {o.title}
            </div>
            {!isDone && <div className="text-[11px] text-[#5b6a82] mt-0.5">{o.hint}</div>}
          </div>
        </div>
      );
    })}
  </>
);

const ActObjectiveList: React.FC<{ character: Character; act: GuideAct }> = ({ character, act }) => {
  const done = new Set(character.guide?.completedObjectives || []);
  const info = GUIDE_ACTS[act - 1];
  const next = GUIDE_ACTS[act];
  return (
    <div className="space-y-1.5">
      <ObjectiveRows objectives={GUIDE_OBJECTIVES.filter(o => o.act === act && !o.skip?.(character))} done={done} coreId={info.coreObjectiveId} />
      <div className="text-[10px] text-[#6b7a90] pt-1">
        {next
          ? `★ 목표를 이루고 Lv${next.minLevel}에 닿으면 ${next.act}막 「${next.title}」이 열립니다.`
          : `Lv${GUIDE_FORK_LEVEL}에 닿으면 신계와 마계의 갈림길이 열립니다.`}
        {' '}목표는 추천일 뿐, 무엇이든 자유롭게 해도 됩니다.
      </div>
    </div>
  );
};

const PATH_CARDS: { path: GuidePath; desc: string; guideName: string }[] = [
  { path: 'light', guideName: '내 신력 계통의 신의 사자', desc: '신의 사자가 되어 엘라의 자리를 잇거나(계승) 빼앗는다(찬탈).' },
  { path: 'dark', guideName: '마신 임페리얼', desc: '마계 제너럴·마신이 되어 엘라를 쓰러뜨린다. 임페리얼에게 충성하거나 배신한다.' },
];

export const GuideOracleModal: React.FC<Props> = ({ character, dialogueId, onClose, onChoosePath, onChooseDarkEnding }) => {
  const guide = character.guide;
  const currentAct: GuideAct = guide?.act || 1;
  const unlocked = getUnlockedGuideDialogues(character);
  const initialId = dialogueId || unlocked[unlocked.length - 1]?.id || `act${currentAct}_start`;
  const [selectedId, setSelectedId] = React.useState(initialId);
  const [lineIdx, setLineIdx] = React.useState(0);
  const [pendingChoice, setPendingChoice] = React.useState<GuidePath | null>(null);
  const [justChose, setJustChose] = React.useState<GuidePath | null>(null);
  const [pendingDarkChoice, setPendingDarkChoice] = React.useState<DarkEndingChoice | null>(null);
  const [justEnded, setJustEnded] = React.useState<string | null>(null);
  const isDialogueMode = !!dialogueId;

  const dialogue = getGuideDialogue(selectedId, character) || unlocked[unlocked.length - 1];

  // 6단계 AI 색입히기: 자동 팝업 대사에만 새로 만들고, 다시 보기에서는 이 세션에 만든 문장만 보여 준다
  const [flavors, setFlavors] = React.useState<Record<string, string>>({});
  const [flavorLoadingId, setFlavorLoadingId] = React.useState<string | null>(null);
  const dialogueKey = dialogue?.id;
  React.useEffect(() => {
    if (!dialogue || flavors[dialogue.id]) return;
    const cached = getCachedGuideFlavor(dialogue.id, character);
    if (cached) {
      setFlavors(f => ({ ...f, [dialogue.id]: cached }));
      return;
    }
    if (!isDialogueMode || !hasGuideAiKey()) return;
    let alive = true;
    const id = dialogue.id;
    setFlavorLoadingId(id);
    generateGuideFlavor(dialogue, dialogue.lines.map(l => renderGuideLine(l, character)), character).then(text => {
      if (!alive) return;
      setFlavorLoadingId(cur => (cur === id ? null : cur));
      if (text) setFlavors(f => ({ ...f, [id]: text }));
    });
    return () => {
      alive = false;
      setFlavorLoadingId(cur => (cur === id ? null : cur));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dialogueKey]);

  // 새로 받는 신탁은 먼저 장면으로 보여 준다 (다시 보기 · 엔딩 대사는 제외)
  const oracleScene = React.useMemo(
    () => (isDialogueMode && dialogue && !dialogue.id.startsWith('ending_')
      ? { kind: 'oracle' as const, issuer: dialogue.speaker, title: dialogue.title, lines: dialogue.lines.map(l => renderGuideLine(l, character)) }
      : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dialogueKey]
  );

  if (!dialogue) return null;
  const flavor = flavors[dialogue.id];
  const lines = dialogue.lines.map(l => renderGuideLine(l, character));
  // 다시 보기 모드에서는 대사를 한꺼번에 보여 준다
  const showAll = !isDialogueMode;
  const finished = showAll || lineIdx >= lines.length - 1;
  const isForkChoice = dialogue.id === 'fork_choice' && !guide?.path;
  const isPathDialogue = dialogue.id === 'fork_light' || dialogue.id === 'fork_dark';
  const isDarkChoice = dialogue.id === DARK_CHOICE_DIALOGUE_ID && getImperialChoiceStatus(character).available;
  const isChoice = isForkChoice || isDarkChoice;
  const objectiveAct: GuideAct = dialogue.act || currentAct;
  const done = new Set(guide?.completedObjectives || []);

  const close = () => {
    const seen: string[] = [];
    if (isDialogueMode && dialogueId) seen.push(dialogueId);
    if (justChose) seen.push('fork_choice', `fork_${justChose}`);
    if (justEnded) seen.push(justEnded);
    onClose(seen.length > 0 ? Array.from(new Set(seen)) : undefined);
  };
  const confirmDarkChoice = () => {
    if (!pendingDarkChoice || !onChooseDarkEnding) return;
    const choice = pendingDarkChoice;
    setPendingDarkChoice(null);
    if (choice === 'betrayal') {
      // 결전으로 넘어간다: 선택 대사는 본 것으로 기록하고 닫는다 (지면 "신탁"에서 다시)
      close();
      onChooseDarkEnding('betrayal');
      return;
    }
    onChooseDarkEnding('loyal');
    setJustEnded('ending_loyal');
    setSelectedId('ending_loyal');
    setLineIdx(0);
  };
  const advance = () => {
    if (!finished) setLineIdx(i => i + 1);
  };
  const confirmChoice = () => {
    if (!pendingChoice || !onChoosePath) return;
    onChoosePath(pendingChoice);
    setJustChose(pendingChoice);
    setPendingChoice(null);
    setSelectedId(`fork_${pendingChoice}`);
    setLineIdx(0);
  };

  const isDark = dialogue.id === 'fork_dark' || dialogue.speaker === IMPERIAL_SPEAKER || dialogue.id === 'ending_betrayal';

  return (
    <TheaterFirst request={oracleScene} onDone={() => setLineIdx(lines.length - 1)}>
    <div className="game-overlay fixed inset-0 z-[1000] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        className={`border-2 border-[#2c4a73] p-[3px] shadow-[inset_0_0_0_2px_#f4f8fd,0_18px_50px_rgba(0,0,0,.65)] w-full max-w-lg bg-[#cfd9e6]  rounded-3xl flex flex-col max-h-[88vh] overflow-hidden text-slate-100 ${isDark ? ' ' : ' '}`}
        onClick={e => e.stopPropagation()}
      >
        {/* 헤더 */}
        <div className="bg-gradient-to-b from-[#8fc2f2] via-[#4d8bd3] to-[#2f66a8] border-b border-[#2c5488] shadow-[inset_0_1px_0_rgba(255,255,255,.55)] px-5 py-4       flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${isDark ? 'bg-gradient-to-br from-red-500 via-red-700 to-[#eef1f6] text-red-700 shadow-[0_0_20px_rgba(220,38,38,0.5)]' : 'bg-gradient-to-br from-amber-200 via-amber-400 to-orange-500 text-slate-950 shadow-[0_0_20px_rgba(251,191,36,0.5)]'}`}>
              {isDark ? <Skull size={22} /> : <Sun size={22} />}
            </div>
            <div>
              <h3 className={`text-base font-black tracking-wide ${isDark ? 'text-white [text-shadow:0_1px_0_#173a66]' : 'text-white [text-shadow:0_1px_0_#173a66]'}`}>
                {dialogue.speaker === ELLA_SPEAKER ? '엘라의 신탁' : `${dialogue.speaker}의 인도`}
              </h3>
              <p className="text-[11px] text-white [text-shadow:0_1px_0_#173a66]">
                {dialogue.title}
                {guide?.path && !dialogue.title.includes(GUIDE_PATH_LABEL[guide.path]) && <span className={`ml-1.5 font-bold ${guide.path === 'dark' ? 'text-white [text-shadow:0_1px_0_#173a66]' : 'text-white [text-shadow:0_1px_0_#173a66]'}`}>· {GUIDE_PATH_LABEL[guide.path]}</span>}
              </p>
            </div>
          </div>
          <button onClick={close} className="p-1.5 text-[#5b6a82] hover:text-[#2b3648] rounded-xl hover:bg-[#e3e8ef] transition-colors" title="닫기">
            <X size={18} />
          </button>
        </div>

        {/* 다시 보기: 대사 선택 */}
        {!isDialogueMode && unlocked.length > 1 && (
          <div className="px-4 pt-3 flex gap-1.5 flex-wrap shrink-0">
            {unlocked.map(d => (
              <button
                key={d.id}
                onClick={() => { setSelectedId(d.id); setLineIdx(0); setPendingChoice(null); setPendingDarkChoice(null); }}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors ${d.id === dialogue.id ? 'bg-amber-100 text-amber-700 border-amber-400' : 'bg-[#eef1f6] text-[#5b6a82] border-[#c3cdda] hover:text-[#2b3648]'}`}
              >
                {d.title}
              </button>
            ))}
          </div>
        )}

        <div className="p-4 sm:p-5 overflow-y-auto custom-scrollbar space-y-4 text-xs">
          {/* 대사 */}
          <div
            className={`rounded-2xl border border-amber-400 bg-gradient-to-b from-amber-50 to-[#eef1f6] p-4 space-y-2.5 ${!finished ? 'cursor-pointer' : ''}`}
            onClick={advance}
          >
            <div className="text-[11px] font-black text-amber-700">{dialogue.speaker}</div>
            {lines.slice(0, showAll ? lines.length : lineIdx + 1).map((line, i) => (
              <p key={i} className="text-[13px] leading-relaxed text-[#2b3648] animate-in fade-in duration-300">{line}</p>
            ))}
            {finished && flavor && (
              <p className="text-[13px] leading-relaxed text-amber-700 italic animate-in fade-in duration-500 flex gap-1.5" title="AI가 지금의 당신에 맞춰 덧붙인 말">
                <Sparkles size={12} className="shrink-0 mt-1 text-amber-700" />
                <span>{flavor}</span>
              </p>
            )}
            {finished && !flavor && flavorLoadingId === dialogue.id && (
              <p className="text-[12px] text-[#6b7a90] animate-pulse">…</p>
            )}
            {!finished && (
              <div className="flex justify-end text-[10px] text-amber-700 animate-pulse">눌러서 계속 ▼</div>
            )}
          </div>

          {/* 갈림길 선택 */}
          {finished && isForkChoice && (
            <div className="space-y-2 animate-in fade-in duration-300">
              {!pendingChoice ? (
                PATH_CARDS.map(card => (
                  <button
                    key={card.path}
                    onClick={() => setPendingChoice(card.path)}
                    disabled={!onChoosePath}
                    className={`w-full text-left p-3 rounded-2xl border transition-colors ${card.path === 'light' ? 'bg-amber-100 border-amber-400 hover:bg-amber-100' : 'bg-red-100 border-red-400 hover:bg-red-100'}`}
                  >
                    <div className={`flex items-center gap-1.5 text-[13px] font-black ${card.path === 'light' ? 'text-amber-700' : 'text-red-700'}`}>
                      {card.path === 'light' ? <Sun size={15} /> : <Skull size={15} />}
                      {GUIDE_PATH_LABEL[card.path]}
                    </div>
                    <div className="text-[11px] text-[#3d4b61] mt-1">{card.desc}</div>
                    <div className="text-[10px] text-[#6b7a90] mt-0.5">안내자: {card.guideName}</div>
                  </button>
                ))
              ) : (
                <div className="p-3 rounded-2xl border border-rose-400 bg-rose-100 space-y-2.5">
                  <div className="flex items-start gap-2 text-[12px] font-bold text-rose-700">
                    <AlertTriangle size={16} className="shrink-0 mt-0.5 text-rose-700" />
                    <span>
                      「{GUIDE_PATH_LABEL[pendingChoice]}」을 선택하면 되돌릴 수 없습니다.
                      {pendingChoice === 'light'
                        ? ' 당신과 모든 동료는 앞으로 마계 제너럴·마신이 될 수 없습니다.'
                        : ' 당신과 모든 동료는 앞으로 신의 사자가 될 수 없습니다.'}
                    </span>
                  </div>
                  <div className="flex gap-2 justify-end">
                    <button onClick={() => setPendingChoice(null)} className="px-3 py-1.5 rounded-xl bg-[#e3e8ef] hover:bg-[#e3e8ef] text-[11px] font-bold">다시 생각하기</button>
                    <button
                      onClick={confirmChoice}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-black ${pendingChoice === 'light' ? 'bg-amber-500 hover:bg-amber-400 text-slate-950' : 'bg-red-600 hover:bg-red-500 text-white'}`}
                    >
                      {GUIDE_PATH_LABEL[pendingChoice]}로 확정
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 마계의 길 결말 선택 */}
          {finished && isDarkChoice && (
            <div className="space-y-2 animate-in fade-in duration-300">
              {!pendingDarkChoice ? (
                DARK_ENDING_CARDS.map(card => (
                  <button
                    key={card.choice}
                    onClick={() => setPendingDarkChoice(card.choice)}
                    disabled={!onChooseDarkEnding}
                    className={`w-full text-left p-3 rounded-2xl border transition-colors ${card.choice === 'loyal' ? 'bg-[#eef1f6] border-[#c3cdda] hover:bg-[#e3e8ef]' : 'bg-red-100 border-red-400 hover:bg-red-100'}`}
                  >
                    <div className={`flex items-center gap-1.5 text-[13px] font-black ${card.choice === 'loyal' ? 'text-[#2b3648]' : 'text-red-700'}`}>
                      {card.choice === 'loyal' ? <Crown size={15} /> : <Swords size={15} />}
                      {card.label}
                    </div>
                    <div className="text-[11px] text-[#3d4b61] mt-1">{card.desc}</div>
                  </button>
                ))
              ) : (
                <div className="p-3 rounded-2xl border border-rose-400 bg-rose-100 space-y-2.5">
                  <div className="flex items-start gap-2 text-[12px] font-bold text-rose-700">
                    <AlertTriangle size={16} className="shrink-0 mt-0.5 text-rose-700" />
                    <span>{DARK_ENDING_CARDS.find(c => c.choice === pendingDarkChoice)!.confirm}</span>
                  </div>
                  <div className="flex gap-2 justify-end">
                    <button onClick={() => setPendingDarkChoice(null)} className="px-3 py-1.5 rounded-xl bg-[#e3e8ef] hover:bg-[#e3e8ef] text-[11px] font-bold">다시 생각하기</button>
                    <button
                      onClick={confirmDarkChoice}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-black ${pendingDarkChoice === 'loyal' ? 'bg-slate-200 hover:bg-white text-slate-950' : 'bg-red-600 hover:bg-red-500 text-white'}`}
                    >
                      {pendingDarkChoice === 'loyal' ? '충성을 맹세한다' : '결전을 시작한다'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 목표 */}
          {finished && guide?.path && (isPathDialogue || !dialogue.act) && (
            <div className="space-y-2 animate-in fade-in duration-300">
              <div className="flex items-center gap-1.5 text-[12px] font-black text-[#2b3648]">
                <ScrollText size={14} className="text-amber-700" />
                {GUIDE_PATH_LABEL[guide.path]} 목표
              </div>
              <div className="space-y-1.5">
                <ObjectiveRows objectives={GUIDE_PATH_OBJECTIVES.filter(o => o.path === guide.path)} done={done} />
              </div>
            </div>
          )}
          {finished && !isForkChoice && dialogue.act && (
            <div className="space-y-2 animate-in fade-in duration-300">
              <div className="flex items-center gap-1.5 text-[12px] font-black text-[#2b3648]">
                <ScrollText size={14} className="text-amber-700" />
                {objectiveAct}막 「{GUIDE_ACTS[objectiveAct - 1].title}」 목표
              </div>
              <ActObjectiveList character={character} act={objectiveAct} />
            </div>
          )}
        </div>

        <div className="px-4 py-3 border-t border-[#c3cdda] flex justify-end shrink-0">
          {!finished ? (
            <button onClick={advance} className="px-4 py-2 rounded-xl bg-[#e3e8ef] hover:bg-[#e3e8ef] text-[#2b3648] font-bold text-xs flex items-center gap-1 transition-colors">
              다음 <ChevronRight size={14} />
            </button>
          ) : isChoice ? (
            <button onClick={close} className="px-4 py-2 rounded-xl bg-[#e3e8ef] hover:bg-[#e3e8ef] text-[#3d4b61] font-bold text-xs transition-colors">
              {isDarkChoice ? '나중에 답하기' : '나중에 정하기'}
            </button>
          ) : (
            <button onClick={close} className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition-colors">
              신탁을 받는다
            </button>
          )}
        </div>
      </div>
    </div>
    </TheaterFirst>
  );
};

export default GuideOracleModal;
