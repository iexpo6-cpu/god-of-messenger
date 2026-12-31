/**
 * 게임 화면 위에 뜨는 전역 모달·오버레이 묶음 (저장/불러오기, 결과창, 각종 기능 창, 이벤트 연출).
 * App.tsx에서 JSX를 그대로 옮긴 컴포넌트다. 필요한 상태·함수는 같은 이름의 props로 받는다.
 */
import { ActionResultModal, AppointmentListModal, AuthModal, BreederMasteryModal, ChefMasteryModal, ChoiceEventModal, ClassEvolutionModal, CompanionStatusModal, CriminalResolutionFlow, DashboardModal, DevPasswordModal, DevTools, EternalRivalModal, FamilyChroniclesModal, GameSettingsModal, MonsterSkillBook, ProfessionMasteryModal, QuantityModal, QuestLogModal, ReactionBoardModal, RelationResolutionModal, SaveLoadModal, SkillBook, SocialNetworkModal, SuccessionModal, TempleConquestResultModal, TempleDefenseEventModal, TournamentPostMatchModal, WeaponMasteryModal } from '../modals/lazyModals';
import SuccessionFlow from './SuccessionFlow';
import { CombatAndTrainingModalsLayer } from '../modals/CombatAndTrainingModalsLayer';
import { advanceGameTime } from '../../services/gameTimeService';
import { calculateItemPrice } from '../../utils';
import { type BaseDefenseReportData, type Character, ClassTier, type CombatState, type CombatStyle, Companion, type DailyReportData, type Enemy, type Item, type Location, type Skill, type WeaponType } from '../../types';
import { CityAndBaseModalsLayer } from '../modals/CityAndBaseModalsLayer';
import { chatWithCompanion } from '../../services/geminiService';
import { checkAndTriggerDateEvent } from '../../services/relationshipEventService';
import { Flame, Grid, Map as MapIcon, ScrollText, Settings, Skull, Sparkles, Sword, User as UserIcon, Users, X } from 'lucide-react';
import { processTimeSkip } from '../../services/timeEngine';
import { motion } from 'framer-motion';
import { WarAndMagyeModalsLayer } from '../modals/WarAndMagyeModalsLayer';
import ChoiceEventSceneOverlay from '../ChoiceEventSceneOverlay';
import RosterStageWatcher from '../RosterStageWatcher';
import DayChangeBanner from '../DayChangeBanner';
import React from 'react';
import { type User } from 'firebase/auth';
import { type ResultData } from '../ActionResultModal';
import { type SuddenEventData } from '../../services/suddenEventService';
import { type TrainingReportData } from '../TrainingReportModal';
import type { TournamentPostMatchData, WorldNewsItem } from '../../types';
import type { Message } from '../../hooks/useGame';

export interface AppOverlaysProps {
  isSaveLoadOpen: boolean;
  saveLoadMode: "save" | "load";
  setIsSaveLoadOpen: React.Dispatch<React.SetStateAction<boolean>>;
  handleSaveLoadSlotSelection: (slotNum: number) => Promise<void>;
  currentUser: User;
  setResultModalData: React.Dispatch<React.SetStateAction<ResultData>>;
  character: Character;
  resultModalData: ResultData;
  setResultActionContext: React.Dispatch<React.SetStateAction<{ type: string; args: any[]; }>>;
  resultActionContext: { type: string; args: any[]; };
  handleResultContinue: () => Promise<void>;
  setCharacter: (update: React.SetStateAction<Character>) => void;
  sceneType: "creation" | "normal" | "combat" | "levelup";
  combatResultData: any;
  setCombatResultData: React.Dispatch<any>;
  activeSuddenEvent: SuddenEventData;
  setActiveSuddenEvent: React.Dispatch<React.SetStateAction<SuddenEventData>>;
  addToLog: (text: string) => void;
  setCityInitialConfig: React.Dispatch<React.SetStateAction<{ district?: any; openHuntMap?: boolean; initialBandId?: string; openInstantDungeonId?: string; }>>;
  setIsCityOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isDungeonOpen: boolean;
  setIsDungeonOpen: React.Dispatch<React.SetStateAction<boolean>>;
  handleUpdateCharacter: (newChar: Character, logMsg?: string | string[], dailyReport?: any) => void;
  setCombatState: (action: React.SetStateAction<CombatState>) => void;
  setSceneType: React.Dispatch<React.SetStateAction<"creation" | "normal" | "combat" | "levelup">>;
  handleBattleTrigger: (enemy: Enemy | Enemy[], combatType?: CombatState["type"], defenseSource?: string, targetCity?: string, targetNation?: string, rebelRankIdx?: number) => void;
  isTacticsOpen: boolean;
  setIsTacticsOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isTrainingModalOpen: boolean;
  setIsTrainingModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  handleExpTraining: (amount?: number, targetId?: string) => void;
  handleStatTraining: (statKey: string, targetId: string, amount?: number) => void;
  handleWeaponTraining: (weaponType: WeaponType, targetId: string, amount?: number) => void;
  trainingInitialTab: "exp" | "stat" | "mastery" | "trainer";
  trainingReportData: TrainingReportData;
  setTrainingReportData: React.Dispatch<React.SetStateAction<TrainingReportData>>;
  isTrainingStyleOpen: boolean;
  setIsTrainingStyleOpen: React.Dispatch<React.SetStateAction<boolean>>;
  handleUpdateCombatStyle: (targetId: string, newStyle: CombatStyle) => void;
  handlePromoteCombatStyle: (targetId: string, newStyle: CombatStyle) => void;
  isTacticalTrainingOpen: boolean;
  setIsTacticalTrainingOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isBestiaryOpen: boolean;
  setIsBestiaryOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isAuthModalOpen: boolean;
  setIsAuthModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  authModalMode: "login" | "signup";
  isQuestLogOpen: boolean;
  setIsQuestLogOpen: React.Dispatch<React.SetStateAction<boolean>>;
  handleCompleteQuest: (questId: string) => void;
  handleAbandonQuest: (questId: string) => void;
  handleToggleTrack: (questId: string) => void;
  isAppointmentListOpen: boolean;
  setIsAppointmentListOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isReactionBoardOpen: boolean;
  setIsReactionBoardOpen: React.Dispatch<React.SetStateAction<boolean>>;
  handleSelectSuccessor: (successor: Companion, inheritedSkill?: Skill) => void;
  handleExitGame: () => void;
  isChroniclesOpen: boolean;
  setIsChroniclesOpen: React.Dispatch<React.SetStateAction<boolean>>;
  quantityModal: { isOpen: boolean; item?: Item; indices: number[]; actionType: "sell" | "discard" | "use" | "deposit" | "withdraw"; };
  handleQuantityConfirm: (quantity: number) => void;
  setQuantityModal: React.Dispatch<React.SetStateAction<{ isOpen: boolean; item?: Item; indices: number[]; actionType: "sell" | "discard" | "use" | "deposit" | "withdraw"; }>>;
  weddingGiftData: { p1: string; p2: string; type: "companion" | "npc"; outcome: string; };
  handleWeddingGiftConfirm: (quantity: number) => void;
  setWeddingGiftData: React.Dispatch<React.SetStateAction<{ p1: string; p2: string; type: "companion" | "npc"; outcome: string; }>>;
  evolvingCompanionIndex: number;
  setEvolvingCompanionIndex: React.Dispatch<React.SetStateAction<number>>;
  pendingEvolutionTier: ClassTier;
  setPendingEvolutionTier: React.Dispatch<React.SetStateAction<ClassTier>>;
  handleAction: (actionText: string, mpCost?: number, stateOverride?: Character) => Promise<any>;
  isMonsterSkillBookOpen: boolean;
  skillBookTarget: Character | Companion;
  setIsMonsterSkillBookOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setSkillBookTarget: React.Dispatch<React.SetStateAction<Character | Companion>>;
  isMapOpen: boolean;
  setIsMapOpen: React.Dispatch<React.SetStateAction<boolean>>;
  mapMode: "travel" | "relocate";
  setMapMode: React.Dispatch<React.SetStateAction<"travel" | "relocate">>;
  mapInitialTargetLocationName: string;
  setMapInitialTargetLocationName: React.Dispatch<React.SetStateAction<string>>;
  handleTravel: (destination: Location, cost: number, days: number, totalMinutes?: number, options?: { skipLoadingAndMonsterAmbush?: boolean; alreadyInAmbushBattle?: boolean; }) => void;
  isCityOpen: boolean;
  cityInitialConfig: { district?: any; openHuntMap?: boolean; initialBandId?: string; openInstantDungeonId?: string; };
  isBaseModalOpen: boolean;
  setIsBaseModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  baseInitialSubModal: { type: string; instanceId?: string; };
  setBaseInitialSubModal: React.Dispatch<React.SetStateAction<{ type: string; instanceId?: string; }>>;
  handleBaseUpgrade: () => void;
  handleBasePurchase: () => void;
  handleCompanionMove: (index: number, toBase: boolean) => void;
  handleAssignment: (companionId: string, instanceId: string) => void;
  handleItemAction: (actionType: "use" | "sell" | "discard" | "equip" | "sell_all" | "deposit" | "withdraw", item: Item, index: number | number[]) => void;
  setTrainingInitialTab: React.Dispatch<React.SetStateAction<"exp" | "stat" | "mastery" | "trainer">>;
  handleSkillResearch: (skillIndex: number, targetId: string) => void;
  handleSkillLimitBreak: (skillIndex: number, targetId: string) => void;
  handleItemEnhancement: (itemIndex: number) => void;
  handleHostParty: (selectedCompanionIndices: number[]) => void;
  handleInteraction: (companionId: string, choice: string) => void;
  handleFacilityUpgrade: (facilityOrInstanceId: string) => void;
  handleExpandGrid: () => void;
  handleRecallMonsterFromFarm: (monsterId: string) => void;
  handleReturnMonsterToFarm: (companionId: string) => void;
  setIsProfessionMasteryOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsChefMasteryOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsBreederMasteryOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setActiveBaseDamageReport: React.Dispatch<React.SetStateAction<BaseDefenseReportData>>;
  isTempleManagementOpen: boolean;
  setIsTempleManagementOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isElfCityOpen: boolean;
  setIsElfCityOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isBeastCityOpen: boolean;
  setIsBeastCityOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isDemonCityOpen: boolean;
  setIsDemonCityOpen: React.Dispatch<React.SetStateAction<boolean>>;
  activeBaseDamageReport: BaseDefenseReportData;
  isBlacksmithModalOpen: boolean;
  setIsBlacksmithModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isAlchemyModalOpen: boolean;
  setIsAlchemyModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isRestModalOpen: boolean;
  setIsRestModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  handleExecuteRest: (days: number, hours?: number) => void;
  restModalInitialDays: number;
  selectedCompanionId: string;
  findCompanionRef: (char: Character, id: string) => Companion | null;
  setSelectedCompanionIndex: React.Dispatch<React.SetStateAction<number>>;
  setSelectedCompanionId: React.Dispatch<React.SetStateAction<string>>;
  handleCompanionIncreaseStat: (statKey: string, amount: number) => void;
  setIsSkillBookOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setWeaponMasteryTarget: React.Dispatch<React.SetStateAction<Character | Companion>>;
  setIsWeaponMasteryOpen: React.Dispatch<React.SetStateAction<boolean>>;
  handleCompanionEquip: (itemIndex: number) => void;
  handleCompanionUnequip: (slot: string) => void;
  handlePartWays: (mode: "temporary" | "permanent" | "beautiful") => void;
  handleReturnToFarm: () => void;
  setMountMonsterId: React.Dispatch<React.SetStateAction<string>>;
  setIsMountTargetModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  handleCompanionGift: (itemIndex: number, amount?: number) => void;
  handleDivorce: () => void;
  handleEquipTitle: (targetId: string, titleId: string | undefined) => void;
  isDashboardOpen: boolean;
  setIsDashboardOpen: React.Dispatch<React.SetStateAction<boolean>>;
  handleEquipItem: (itemIndex: number) => void;
  handleUnequipItem: (slot: string) => void;
  handleSelectCompanion: (id: string | null) => void;
  handleSelectMountedMonster: (id: string) => void;
  handleIncreaseStat: (key: string, label: string, amount: number) => void;
  isWeaponMasteryOpen: boolean;
  weaponMasteryTarget: Character | Companion;
  isProfessionMasteryOpen: boolean;
  isChefMasteryOpen: boolean;
  isBreederMasteryOpen: boolean;
  isSettingsOpen: boolean;
  setIsSettingsOpen: React.Dispatch<React.SetStateAction<boolean>>;
  uiTheme: "classic" | "dark" | "holy";
  setUiTheme: React.Dispatch<React.SetStateAction<"classic" | "dark" | "holy">>;
  combatSpeed: "normal" | "fast";
  handleCombatSpeedChange: (speed: "fast" | "normal") => void;
  defaultPlayerAuto: boolean;
  handleDefaultPlayerAutoChange: (val: boolean) => void;
  defaultCompanionAuto: boolean;
  handleDefaultCompanionAutoChange: (val: boolean) => void;
  autoSaveEnabled: boolean;
  handleAutoSaveEnabledChange: (val: boolean) => void;
  disableSkillEffects: boolean;
  handleDisableSkillEffectsChange: (val: boolean) => void;
  disableBackdropBlur: boolean;
  handleDisableBackdropBlurChange: (val: boolean) => void;
  disableScreenShake: boolean;
  handleDisableScreenShakeChange: (val: boolean) => void;
  disableCommonCompanionInteraction: boolean;
  handleDisableCommonCompanionInteractionChange: (val: boolean) => void;
  isDevModeOpen: boolean;
  setIsDevModeOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isDevPasswordModalOpen: boolean;
  handleDevPasswordConfirm: (password: string) => boolean;
  setIsDevPasswordModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isMobileQuickMenuOpen: boolean;
  setIsMobileQuickMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsEternalRivalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isSkillBookOpen: boolean;
  handleLearnSkill: (skillData: any, tier: string) => Promise<void>;
  isSocialOpen: boolean;
  setIsSocialOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setSocialInitialSelectedId: React.Dispatch<React.SetStateAction<string>>;
  socialInitialSelectedId: string;
  setDailyReport: React.Dispatch<React.SetStateAction<DailyReportData>>;
  setWorldNewsList: React.Dispatch<React.SetStateAction<WorldNewsItem[]>>;
  isMountTargetModalOpen: boolean;
  mountMonsterId: string;
  handleMountMonster: (monsterId: string, targetId: string) => void;
  pendingCriminalResolution: any;
  setPendingCriminalResolution: React.Dispatch<any>;
  isClassNameModalOpen: boolean;
  setSelectedClassTier: React.Dispatch<React.SetStateAction<ClassTier>>;
  selectedClassTier: ClassTier;
  newClassName: string;
  setNewClassName: React.Dispatch<React.SetStateAction<string>>;
  setIsClassNameModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  handleClassNameChange: () => void;
  isNameChangeModalOpen: boolean;
  newName: string;
  setNewName: React.Dispatch<React.SetStateAction<string>>;
  setIsNameChangeModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  handleNameChange: () => void;
  pendingTempleConquest: any;
  setPendingTempleConquest: React.Dispatch<any>;
  pendingRelationResolution: { targetId: string; enemy: Enemy; };
  setPendingRelationResolution: React.Dispatch<React.SetStateAction<{ targetId: string; enemy: Enemy; }>>;
  pendingTournamentPostMatch: TournamentPostMatchData;
  setPendingTournamentPostMatch: React.Dispatch<React.SetStateAction<TournamentPostMatchData>>;
  setMessages: (action: React.SetStateAction<Message[]>) => void;
  isMagyeHeavenWarOpen: boolean;
  setIsMagyeHeavenWarOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isChoiceEventBlockedForMinor: boolean;
  heldChoiceEventId: string;
  handleChoiceEventResolve: (updatedChar: Character, outcomeText: string, selectedIdx: number) => void;
  latestRankUp: { profession: string; level: number; };
  isEternalRivalOpen: boolean;
}

const AppOverlays: React.FC<AppOverlaysProps> = (props) => {
  const {
    isSaveLoadOpen, saveLoadMode, setIsSaveLoadOpen, handleSaveLoadSlotSelection, currentUser, setResultModalData,
    character, resultModalData, setResultActionContext, resultActionContext, handleResultContinue, setCharacter,
    sceneType, combatResultData, setCombatResultData, activeSuddenEvent, setActiveSuddenEvent, addToLog,
    setCityInitialConfig, setIsCityOpen, isDungeonOpen, setIsDungeonOpen, handleUpdateCharacter, setCombatState,
    setSceneType, handleBattleTrigger, isTacticsOpen, setIsTacticsOpen, isTrainingModalOpen, setIsTrainingModalOpen,
    handleExpTraining, handleStatTraining, handleWeaponTraining, trainingInitialTab, trainingReportData, setTrainingReportData,
    isTrainingStyleOpen, setIsTrainingStyleOpen, handleUpdateCombatStyle, handlePromoteCombatStyle, isTacticalTrainingOpen, setIsTacticalTrainingOpen,
    isBestiaryOpen, setIsBestiaryOpen, isAuthModalOpen, setIsAuthModalOpen, authModalMode, isQuestLogOpen,
    setIsQuestLogOpen, handleCompleteQuest, handleAbandonQuest, handleToggleTrack, isAppointmentListOpen, setIsAppointmentListOpen,
    isReactionBoardOpen, setIsReactionBoardOpen, handleSelectSuccessor, handleExitGame, isChroniclesOpen, setIsChroniclesOpen,
    quantityModal, handleQuantityConfirm, setQuantityModal, weddingGiftData, handleWeddingGiftConfirm, setWeddingGiftData,
    evolvingCompanionIndex, setEvolvingCompanionIndex, pendingEvolutionTier, setPendingEvolutionTier, handleAction, isMonsterSkillBookOpen,
    skillBookTarget, setIsMonsterSkillBookOpen, setSkillBookTarget, isMapOpen, setIsMapOpen, mapMode,
    setMapMode, mapInitialTargetLocationName, setMapInitialTargetLocationName, handleTravel, isCityOpen, cityInitialConfig,
    isBaseModalOpen, setIsBaseModalOpen, baseInitialSubModal, setBaseInitialSubModal, handleBaseUpgrade, handleBasePurchase,
    handleCompanionMove, handleAssignment, handleItemAction, setTrainingInitialTab, handleSkillResearch, handleSkillLimitBreak,
    handleItemEnhancement, handleHostParty, handleInteraction, handleFacilityUpgrade, handleExpandGrid, handleRecallMonsterFromFarm,
    handleReturnMonsterToFarm, setIsProfessionMasteryOpen, setIsChefMasteryOpen, setIsBreederMasteryOpen, setActiveBaseDamageReport, isTempleManagementOpen,
    setIsTempleManagementOpen, isElfCityOpen, setIsElfCityOpen, isBeastCityOpen, setIsBeastCityOpen, isDemonCityOpen,
    setIsDemonCityOpen, activeBaseDamageReport, isBlacksmithModalOpen, setIsBlacksmithModalOpen, isAlchemyModalOpen, setIsAlchemyModalOpen,
    isRestModalOpen, setIsRestModalOpen, handleExecuteRest, restModalInitialDays, selectedCompanionId, findCompanionRef,
    setSelectedCompanionIndex, setSelectedCompanionId, handleCompanionIncreaseStat, setIsSkillBookOpen, setWeaponMasteryTarget, setIsWeaponMasteryOpen,
    handleCompanionEquip, handleCompanionUnequip, handlePartWays, handleReturnToFarm, setMountMonsterId, setIsMountTargetModalOpen,
    handleCompanionGift, handleDivorce, handleEquipTitle, isDashboardOpen, setIsDashboardOpen, handleEquipItem,
    handleUnequipItem, handleSelectCompanion, handleSelectMountedMonster, handleIncreaseStat, isWeaponMasteryOpen, weaponMasteryTarget,
    isProfessionMasteryOpen, isChefMasteryOpen, isBreederMasteryOpen, isSettingsOpen, setIsSettingsOpen, uiTheme,
    setUiTheme, combatSpeed, handleCombatSpeedChange, defaultPlayerAuto, handleDefaultPlayerAutoChange, defaultCompanionAuto,
    handleDefaultCompanionAutoChange, autoSaveEnabled, handleAutoSaveEnabledChange, disableSkillEffects, handleDisableSkillEffectsChange, disableBackdropBlur,
    handleDisableBackdropBlurChange, disableScreenShake, handleDisableScreenShakeChange, disableCommonCompanionInteraction, handleDisableCommonCompanionInteractionChange, isDevModeOpen,
    setIsDevModeOpen, isDevPasswordModalOpen, handleDevPasswordConfirm, setIsDevPasswordModalOpen, isMobileQuickMenuOpen, setIsMobileQuickMenuOpen,
    setIsEternalRivalOpen, isSkillBookOpen, handleLearnSkill, isSocialOpen, setIsSocialOpen, setSocialInitialSelectedId,
    socialInitialSelectedId, setDailyReport, setWorldNewsList, isMountTargetModalOpen, mountMonsterId, handleMountMonster,
    pendingCriminalResolution, setPendingCriminalResolution, isClassNameModalOpen, setSelectedClassTier, selectedClassTier, newClassName,
    setNewClassName, setIsClassNameModalOpen, handleClassNameChange, isNameChangeModalOpen, newName, setNewName,
    setIsNameChangeModalOpen, handleNameChange, pendingTempleConquest, setPendingTempleConquest, pendingRelationResolution, setPendingRelationResolution,
    pendingTournamentPostMatch, setPendingTournamentPostMatch, setMessages, isMagyeHeavenWarOpen, setIsMagyeHeavenWarOpen, isChoiceEventBlockedForMinor,
    heldChoiceEventId, handleChoiceEventResolve, latestRankUp, isEternalRivalOpen,
  } = props;
  return (
    <>
      <SaveLoadModal 
        isOpen={isSaveLoadOpen} 
        mode={saveLoadMode} 
        onClose={() => setIsSaveLoadOpen(false)} 
        onSelectSlot={handleSaveLoadSlotSelection} 
        currentUser={currentUser}
        setResultModalData={setResultModalData}
        activeCharacter={character}
      />
      <ActionResultModal data={resultModalData} onClose={() => { setResultModalData(null); setResultActionContext(null); }} onContinue={resultActionContext ? handleResultContinue : undefined} />
      <CombatAndTrainingModalsLayer
        character={character}
        setCharacter={setCharacter}
        sceneType={sceneType}
        combatResultData={combatResultData}
        setCombatResultData={setCombatResultData}
        activeSuddenEvent={activeSuddenEvent}
        setActiveSuddenEvent={setActiveSuddenEvent}
        advanceGameTime={advanceGameTime}
        addToLog={addToLog}
        setCityInitialConfig={setCityInitialConfig}
        setIsCityOpen={setIsCityOpen}
        isDungeonOpen={isDungeonOpen}
        setIsDungeonOpen={setIsDungeonOpen}
        handleUpdateCharacter={handleUpdateCharacter}
        setResultModalData={setResultModalData}
        setCombatState={setCombatState}
        setSceneType={setSceneType}
        handleBattleTrigger={handleBattleTrigger}
        isTacticsOpen={isTacticsOpen}
        setIsTacticsOpen={setIsTacticsOpen}
        isTrainingModalOpen={isTrainingModalOpen}
        setIsTrainingModalOpen={setIsTrainingModalOpen}
        handleExpTraining={handleExpTraining}
        handleStatTraining={handleStatTraining}
        handleWeaponTraining={handleWeaponTraining}
        trainingInitialTab={trainingInitialTab}
        trainingReportData={trainingReportData}
        setTrainingReportData={setTrainingReportData}
        isTrainingStyleOpen={isTrainingStyleOpen}
        setIsTrainingStyleOpen={setIsTrainingStyleOpen}
        handleUpdateCombatStyle={handleUpdateCombatStyle}
        handlePromoteCombatStyle={handlePromoteCombatStyle}
        isTacticalTrainingOpen={isTacticalTrainingOpen}
        setIsTacticalTrainingOpen={setIsTacticalTrainingOpen}
        isBestiaryOpen={isBestiaryOpen}
        setIsBestiaryOpen={setIsBestiaryOpen}
      />
      <AuthModal 
        isOpen={isAuthModalOpen} 
        onClose={() => setIsAuthModalOpen(false)} 
        initialMode={authModalMode}
        onSuccess={(mode) => {
          if (mode === 'login') {
            setResultModalData({
              type: 'success',
              title: '로그인 성공',
              message: '차원의 문이 열렸습니다.\n이제 모든 기기에서 당신의 여정을 이어갈 수 있습니다.',
              items: []
            });
          } else {
            setResultModalData({
              type: 'success',
              title: '회원가입 성공',
              message: '성좌에 당신을 위한 계정이 마련되었습니다.\n이제 모든 기기에서 당신의 기록을 안전하게 보관할 수 있습니다.',
              items: []
            });
          }
        }}
      />
      {isQuestLogOpen && <QuestLogModal character={character} onClose={() => setIsQuestLogOpen(false)} onCompleteQuest={handleCompleteQuest} onAbandonQuest={handleAbandonQuest} onToggleTrack={handleToggleTrack} />}
      <AppointmentListModal character={character} isOpen={isAppointmentListOpen} onClose={() => setIsAppointmentListOpen(false)} onUpdateCharacter={handleUpdateCharacter} />
    {isReactionBoardOpen && <ReactionBoardModal character={character} onUpdateCharacter={handleUpdateCharacter} onClose={() => setIsReactionBoardOpen(false )}  />}
   {character.isDead && (
        <SuccessionFlow
          character={character}
          onSelectSuccessor={handleSelectSuccessor}
          onGameOver={handleExitGame}
        />
      )}
        {isChroniclesOpen && <FamilyChroniclesModal character={character} onClose={() => setIsChroniclesOpen(false)} />}
  <QuantityModal isOpen={quantityModal.isOpen} title={quantityModal.actionType === 'sell' ? '아이템 판매' : quantityModal.actionType === 'discard' ? '아이템 버리기' : quantityModal.actionType === 'use' ? '아이템 사용' : quantityModal.actionType === 'deposit' ? '아이템 보관' : '아이템 꺼내기'} itemName={quantityModal.item?.name || ''} maxQuantity={quantityModal.indices.length} pricePerUnit={quantityModal.item ? calculateItemPrice(quantityModal.item) : 0} onConfirm={handleQuantityConfirm} onClose={() => setQuantityModal({...quantityModal, isOpen: false})} actionType={quantityModal.actionType} />
      <QuantityModal 
    isOpen={!!weddingGiftData} 
    title="축의금 전달" 
    itemName="축의금 (단위: 50,000 G)" 
    maxQuantity={Math.floor(character.money / 50000)} 
    pricePerUnit={50000} 
    onConfirm={handleWeddingGiftConfirm} 
    onClose={() => setWeddingGiftData(null)} 
    actionType="sell" 
  />
      {evolvingCompanionIndex !== null && character.companions[evolvingCompanionIndex] && (
        <ClassEvolutionModal 
          tier={character.companions[evolvingCompanionIndex].classTier === ClassTier.NONE ? ClassTier.FIRST : character.companions[evolvingCompanionIndex].classTier === ClassTier.FIRST ? ClassTier.SECOND : character.companions[evolvingCompanionIndex].classTier === ClassTier.SECOND ? ClassTier.LAST : ClassTier.FINAL} 
          onClose={() => setEvolvingCompanionIndex(null)}
          character={character}
          subject={character.companions[evolvingCompanionIndex]}
          onSubmit={async (name, desc, type) => { 
            const comp = character.companions[evolvingCompanionIndex]; 
            const newComps = [...character.companions]; 
            const tier = comp.classTier === ClassTier.NONE ? ClassTier.FIRST : comp.classTier === ClassTier.FIRST ? ClassTier.SECOND : comp.classTier === ClassTier.SECOND ? ClassTier.LAST : ClassTier.FINAL; 
            newComps[evolvingCompanionIndex] = { 
              ...comp, 
              classTier: tier, 
              shinryokuType: type || comp.shinryokuType, 
              firstClassName: tier === ClassTier.FIRST ? name : comp.firstClassName, 
              secondClassName: tier === ClassTier.SECOND ? name : comp.secondClassName, 
              lastClassName: tier === ClassTier.LAST ? name : comp.lastClassName, 
              finalClassName: tier === ClassTier.FINAL ? name : comp.finalClassName 
            }; 
            setCharacter({ ...character, companions: newComps }); 
            setEvolvingCompanionIndex(null); 
            addToLog(`[시스템] ${comp.name} 전직 완료! (${tier} -> ${name})`); 
          }} 
        />
      )}
      {pendingEvolutionTier && (
        <ClassEvolutionModal 
          tier={pendingEvolutionTier} 
          onClose={() => setPendingEvolutionTier(null)}
          character={character}
          onSubmit={async (name, desc, type) => { 
            const updatedChar = { ...character }; 
            if (pendingEvolutionTier === ClassTier.FIRST) { 
              updatedChar.firstClassName = name; 
              updatedChar.firstClassDescription = desc; 
              updatedChar.shinryokuType = type || "미개방"; 
              updatedChar.classTier = ClassTier.FIRST; 
            } else if (pendingEvolutionTier === ClassTier.SECOND) { 
              updatedChar.secondClassName = name; 
              updatedChar.secondClassDescription = desc; 
              updatedChar.classTier = ClassTier.SECOND; 
            } else if (pendingEvolutionTier === ClassTier.LAST) { 
              updatedChar.lastClassName = name; 
              updatedChar.lastClassDescription = desc; 
              updatedChar.classTier = ClassTier.LAST; 
            } else if (pendingEvolutionTier === ClassTier.FINAL) { 
              updatedChar.finalClassName = name; 
              updatedChar.finalClassDescription = desc; 
              updatedChar.classTier = ClassTier.FINAL; 
            } 
            setCharacter(updatedChar); 
            setPendingEvolutionTier(null); 
            const action = `[전직 수행] ${pendingEvolutionTier} 클래스 전직. 이름: ${name}, 설명: ${desc}${type ? `, 계통: ${type}` : ''} (스킬 생성 금지)`; 
            await handleAction(action, 0, updatedChar); 
          }} 
        />
      )}
      {isMonsterSkillBookOpen && skillBookTarget && 'id' in skillBookTarget && (
        <MonsterSkillBook 
          isOpen={isMonsterSkillBookOpen} 
          onClose={() => { setIsMonsterSkillBookOpen(false); setSkillBookTarget(null); }} 
          monster={skillBookTarget as Companion} 
          character={character}
          onUpdateCharacter={handleUpdateCharacter}
          onUpdateCompanion={(updated) => { setSkillBookTarget(updated); }}
        />
      )}
      <CityAndBaseModalsLayer
        character={character}
        setCharacter={setCharacter}
        sceneType={sceneType}
        isMapOpen={isMapOpen}
        setIsMapOpen={setIsMapOpen}
        mapMode={mapMode}
        setMapMode={setMapMode}
        mapInitialTargetLocationName={mapInitialTargetLocationName}
        setMapInitialTargetLocationName={setMapInitialTargetLocationName}
        handleTravel={handleTravel}
        isCityOpen={isCityOpen}
        setIsCityOpen={setIsCityOpen}
        cityInitialConfig={cityInitialConfig}
        setCityInitialConfig={setCityInitialConfig}
        handleAction={handleAction}
        handleUpdateCharacter={handleUpdateCharacter}
        handleBattleTrigger={handleBattleTrigger}
        setIsDungeonOpen={setIsDungeonOpen}
        isBaseModalOpen={isBaseModalOpen}
        setIsBaseModalOpen={setIsBaseModalOpen}
        baseInitialSubModal={baseInitialSubModal}
        setBaseInitialSubModal={setBaseInitialSubModal}
        handleBaseUpgrade={handleBaseUpgrade}
        handleBasePurchase={handleBasePurchase}
        handleCompanionMove={handleCompanionMove}
        handleAssignment={handleAssignment}
        handleItemAction={handleItemAction}
        setTrainingInitialTab={setTrainingInitialTab}
        setIsTrainingModalOpen={setIsTrainingModalOpen}
        setIsTacticalTrainingOpen={setIsTacticalTrainingOpen}
        setIsTrainingStyleOpen={setIsTrainingStyleOpen}
        handleExpTraining={handleExpTraining}
        handleSkillResearch={handleSkillResearch}
        handleSkillLimitBreak={handleSkillLimitBreak}
        handleItemEnhancement={handleItemEnhancement}
        handleHostParty={handleHostParty}
        handleInteraction={handleInteraction}
        handleFacilityUpgrade={handleFacilityUpgrade}
        handleExpandGrid={handleExpandGrid}
        handleRecallMonsterFromFarm={handleRecallMonsterFromFarm}
        handleReturnMonsterToFarm={handleReturnMonsterToFarm}
        setIsProfessionMasteryOpen={setIsProfessionMasteryOpen}
        setIsChefMasteryOpen={setIsChefMasteryOpen}
        setIsBreederMasteryOpen={setIsBreederMasteryOpen}
        setActiveBaseDamageReport={setActiveBaseDamageReport}
        isTempleManagementOpen={isTempleManagementOpen}
        setIsTempleManagementOpen={setIsTempleManagementOpen}
        isElfCityOpen={isElfCityOpen}
        setIsElfCityOpen={setIsElfCityOpen}
        isBeastCityOpen={isBeastCityOpen}
        setIsBeastCityOpen={setIsBeastCityOpen}
        isDemonCityOpen={isDemonCityOpen}
        setIsDemonCityOpen={setIsDemonCityOpen}
        activeBaseDamageReport={activeBaseDamageReport}
        addToLog={addToLog}
        isBlacksmithModalOpen={isBlacksmithModalOpen}
        setIsBlacksmithModalOpen={setIsBlacksmithModalOpen}
        isAlchemyModalOpen={isAlchemyModalOpen}
        setIsAlchemyModalOpen={setIsAlchemyModalOpen}
        isRestModalOpen={isRestModalOpen}
        setIsRestModalOpen={setIsRestModalOpen}
        handleExecuteRest={handleExecuteRest}
        restModalInitialDays={restModalInitialDays}
      /> 

      {selectedCompanionId && findCompanionRef(character, selectedCompanionId) && (
        <CompanionStatusModal 
          character={character} 
          companion={findCompanionRef(character, selectedCompanionId)!} 
          playerInventory={character.inventory} 
          onClose={() => { setSelectedCompanionIndex(null); setSelectedCompanionId(null); }} 
          onIncreaseStat={handleCompanionIncreaseStat} 
          onOpenSkillBook={() => { 
            const comp = findCompanionRef(character, selectedCompanionId)!; 
            setSkillBookTarget(comp); 
            if (comp.isMonster || comp.monsterData) setIsMonsterSkillBookOpen(true); 
            else setIsSkillBookOpen(true); 
          }} 
          onOpenWeaponMastery={() => { 
            setWeaponMasteryTarget(findCompanionRef(character, selectedCompanionId)!); 
            setIsWeaponMasteryOpen(true); 
          }} 
          onEvolveClass={() => {
            const comp = findCompanionRef(character, selectedCompanionId)!;
            const idx = character.companions.findIndex(c => c.id === comp.id);
            if (idx !== -1) setEvolvingCompanionIndex(idx);
          }} 
          onBattle={handleBattleTrigger}
          onEquipItem={handleCompanionEquip} 
          onUnequipItem={handleCompanionUnequip} 
          onUseItem={(item, idx) => handleItemAction('use', item, idx)} 
          onChat={async (text) => { 
            const comp = findCompanionRef(character, selectedCompanionId)!; 
            const reply = await chatWithCompanion(comp, text, character); 
            const updatedChar = { ...character };
            const c = findCompanionRef(updatedChar, selectedCompanionId)!;
            const newHistory = [...(c.chatHistory || []), { role: 'user' as const, text }, { role: 'companion' as const, text: reply }]; 
            const affMatch = reply.match(/\[AFF([+-]\d+)\]/); 
            const loyMatch = reply.match(/\[LOY([+-]\d+)\]/); 
            if (affMatch) c.affection = Math.max(-100, Math.min(100, c.affection + parseInt(affMatch[1]))); 
            if (loyMatch) c.loyalty = Math.max(-100, Math.min(100, c.loyalty + parseInt(loyMatch[1]))); 
            const cleanReply = reply.replace(/\[(AFF|LOY)[+-]\d+\]/g, '').trim(); 
            newHistory[newHistory.length - 1].text = cleanReply; 
            c.chatHistory = newHistory; 
            handleUpdateCharacter(updatedChar);
            return cleanReply; 
          }} 
          onPartWays={handlePartWays} 
          onReturnToFarm={handleReturnToFarm} 
          onMount={() => {
            setMountMonsterId(selectedCompanionId);
            setIsMountTargetModalOpen(true);
          }}
          onUpdateCharacter={handleUpdateCharacter} 
          onGiftItem={handleCompanionGift} 
          onConfess={async () => { 
            const comp = findCompanionRef(character, selectedCompanionId)!;
            await handleAction(`[동료 고백] 대상: ${comp.name}`); 
            return undefined; 
          }} 
          onClearChat={() => { 
            const updatedChar = { ...character };
            const c = findCompanionRef(updatedChar, selectedCompanionId)!;
            c.chatHistory = []; 
            handleUpdateCharacter(updatedChar);
          }} 
          onDate={() => {
            const comp = findCompanionRef(character, selectedCompanionId)!;
            const updatedChar = { ...character };
            checkAndTriggerDateEvent(updatedChar, comp.id);
            handleUpdateCharacter(updatedChar);
            setSelectedCompanionId(null);
            setSelectedCompanionIndex(null);
          }} 
          onBreakUp={() => {
            const comp = findCompanionRef(character, selectedCompanionId)!;
            handleAction(`[동료 이별] 대상: ${comp.name} (연인 관계 종료)`);
          }} 
          onDivorce={handleDivorce}
          onEquipTitle={(cid, tid) => handleEquipTitle(cid, tid)} 
        />
      )}
      {isDashboardOpen && <div className="game-overlay fixed inset-0 z-[60] flex items-center justify-center bg-black/95 backdrop-blur-md p-4 animate-in fade-in duration-300"><DashboardModal character={character} onClose={() => setIsDashboardOpen(false)} onUseItem={(item, idx) => handleItemAction('use', item, idx)} onEquipItem={handleEquipItem} onUnequipItem={handleUnequipItem} onSellItem={(item, idx) => handleItemAction('sell', item, idx)} onDiscardItem={(item, idx) => handleItemAction('discard', item, idx)} onSelectCompanion={handleSelectCompanion} onSelectMountedMonster={handleSelectMountedMonster} onIncreaseStat={handleIncreaseStat} onEquipTitle={(tid) => handleEquipTitle('player', tid)} /></div>}
      {isWeaponMasteryOpen && <WeaponMasteryModal character={weaponMasteryTarget || character} onClose={() => { setIsWeaponMasteryOpen(false); setWeaponMasteryTarget(null); }} />}
      {isProfessionMasteryOpen && <ProfessionMasteryModal isOpen={isProfessionMasteryOpen} onClose={() => setIsProfessionMasteryOpen(false)} character={character} />}
      {isChefMasteryOpen && <ChefMasteryModal isOpen={isChefMasteryOpen} onClose={() => setIsChefMasteryOpen(false)} character={character} onUpdateCharacter={handleUpdateCharacter} />}
      {isBreederMasteryOpen && <BreederMasteryModal isOpen={isBreederMasteryOpen} onClose={() => setIsBreederMasteryOpen(false)} character={character} onUpdateCharacter={handleUpdateCharacter} />}
      {isSettingsOpen && (
        <GameSettingsModal 
          isOpen={isSettingsOpen} 
          onClose={() => setIsSettingsOpen(false)} 
          uiTheme={uiTheme} 
          onChangeTheme={(t) => setUiTheme(t)} 
          combatSpeed={combatSpeed}
          onChangeCombatSpeed={handleCombatSpeedChange}
          defaultPlayerAuto={defaultPlayerAuto}
          onChangeDefaultPlayerAuto={handleDefaultPlayerAutoChange}
          defaultCompanionAuto={defaultCompanionAuto}
          onChangeDefaultCompanionAuto={handleDefaultCompanionAutoChange}
          autoSaveEnabled={autoSaveEnabled}
          onChangeAutoSaveEnabled={handleAutoSaveEnabledChange}
          disableSkillEffects={disableSkillEffects}
          onChangeDisableSkillEffects={handleDisableSkillEffectsChange}
          disableBackdropBlur={disableBackdropBlur}
          onChangeDisableBackdropBlur={handleDisableBackdropBlurChange}
          disableScreenShake={disableScreenShake}
          onChangeDisableScreenShake={handleDisableScreenShakeChange}
          disableCommonCompanionInteraction={disableCommonCompanionInteraction}
          onChangeDisableCommonCompanionInteraction={handleDisableCommonCompanionInteractionChange}
        />
      )}
      <DevTools isOpen={isDevModeOpen} onClose={() => setIsDevModeOpen(false)} character={character} onUpdate={(newChar) => setCharacter(newChar)} />
      <DevPasswordModal isOpen={isDevPasswordModalOpen} onConfirm={handleDevPasswordConfirm} onClose={() => setIsDevPasswordModalOpen(false)} />
      
      {/* Mobile quick action menu popover/modal */}
      {isMobileQuickMenuOpen && (
        <div 
          className="game-overlay fixed inset-0 z-[1050] flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-200"
          onClick={() => setIsMobileQuickMenuOpen(false)}
        >
          <div 
            className="bg-[#0c1324] border border-white/10 w-full max-w-sm rounded-t-2xl sm:rounded-2xl shadow-[0_0_50px_rgba(251,191,36,.12),0_30px_80px_rgba(0,0,0,.7)] overflow-hidden animate-in slide-in-from-bottom duration-300"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-white/10 flex justify-between items-center bg-[#070b16]/40">
              <h3 className="font-bold text-amber-500 flex items-center gap-2 text-sm">
                <Grid size={16} />
                모험 관리 메뉴
              </h3>
              <button 
                onClick={() => setIsMobileQuickMenuOpen(false)} 
                className="text-slate-400 hover:text-white transition-colors p-1"
                aria-label="닫기"
              >
                <X size={18} />
              </button>
            </div>
            
            <div className="p-4 grid grid-cols-2 gap-3 max-h-[70vh] overflow-y-auto">
              {/* 몬스터 도감 */}
              <button 
                onClick={() => { setIsMobileQuickMenuOpen(false); setIsBestiaryOpen?.(true); }} 
                className="p-3 bg-[#070b16] border border-white/10 hover:border-red-500 rounded-xl flex flex-col items-center justify-center gap-1.5 transition-all active:scale-95 group text-center"
              >
                <div className="w-10 h-10 rounded-full bg-red-950/20 flex items-center justify-center border border-red-900/30 text-slate-400 group-hover:text-red-400">
                  <Skull size={18} />
                </div>
                <span className="text-[11px] font-bold text-slate-200">몬스터 도감</span>
              </button>

              {/* 영원의 라이벌 */}
              <button 
                onClick={() => { setIsMobileQuickMenuOpen(false); setIsEternalRivalOpen(true); }} 
                className="p-3 bg-[#070b16] border border-white/10 hover:border-red-500 rounded-xl flex flex-col items-center justify-center gap-1.5 transition-all active:scale-95 group text-center"
              >
                <div className="w-10 h-10 rounded-full bg-red-950/20 flex items-center justify-center border border-red-900/30 text-red-400 group-hover:text-red-200">
                  <Flame size={18} />
                </div>
                <span className="text-[11px] font-bold text-slate-200">영원의 라이벌</span>
              </button>

              {/* 의뢰 일지 */}
              <button 
                onClick={() => { setIsMobileQuickMenuOpen(false); setIsQuestLogOpen(true); }} 
                className="p-3 bg-[#070b16] border border-white/10 hover:border-amber-500 rounded-xl flex flex-col items-center justify-center gap-1.5 transition-all active:scale-95 group text-center"
              >
                <div className="w-10 h-10 rounded-full bg-[#0c1324] flex items-center justify-center border border-white/10 text-slate-400 group-hover:text-amber-400">
                  <ScrollText size={18} />
                </div>
                <span className="text-[11px] font-bold text-slate-200">의뢰 일지</span>
              </button>



              {/* 지도 / 이동 */}
              <button 
                onClick={() => { setIsMobileQuickMenuOpen(false); setMapMode('travel'); setIsMapOpen(true); }} 
                className="p-3 bg-[#070b16] border border-white/10 hover:border-blue-500 rounded-xl flex flex-col items-center justify-center gap-1.5 transition-all active:scale-95 group text-center"
              >
                <div className="w-10 h-10 rounded-full bg-blue-950/20 flex items-center justify-center border border-blue-900/30 text-slate-400 group-hover:text-blue-400">
                  <MapIcon size={18} />
                </div>
                <span className="text-[11px] font-bold text-slate-200">지도 / 이동</span>
              </button>

              {/* 종합 관리 */}
              <button 
                onClick={() => { setIsMobileQuickMenuOpen(false); setIsDashboardOpen(true); }} 
                className="p-3 bg-[#070b16] border border-white/10 hover:border-amber-500 rounded-xl flex flex-col items-center justify-center gap-1.5 transition-all active:scale-95 group text-center"
              >
                <div className="w-10 h-10 rounded-full bg-amber-950/20 flex items-center justify-center border border-amber-900/30 text-slate-400 group-hover:text-amber-500">
                  <Grid size={18} />
                </div>
                <span className="text-[11px] font-bold text-slate-200">종합 관리</span>
              </button>

              {/* 게임 설정 및 테마 */}
              <button 
                onClick={() => { setIsMobileQuickMenuOpen(false); setIsSettingsOpen(true); }} 
                className="p-3 bg-[#070b16] border border-white/10 hover:border-indigo-500 rounded-xl flex flex-col items-center justify-center gap-1.5 transition-all active:scale-95 group col-span-2 text-center"
              >
                <div className="w-10 h-10 rounded-full bg-indigo-950/20 flex items-center justify-center border border-indigo-900/30 text-slate-400 group-hover:text-indigo-400 mx-auto">
                  <Settings size={18} />
                </div>
                <span className="text-[11px] font-bold text-slate-200">게임 설정 및 테마</span>
              </button>
            </div>
          </div>
        </div>
      )}
      {isSkillBookOpen && (
        <SkillBook 
          isOpen={isSkillBookOpen} 
          onClose={() => { setIsSkillBookOpen(false); setSkillBookTarget(null); }} 
          character={skillBookTarget || character} 
          playerCharacter={character}
          onLearnSkill={handleLearnSkill} 
          onUpdateCharacter={(updatedEntity: any) => {
            if (skillBookTarget && 'id' in skillBookTarget) {
              // 동료 대상일 경우: 전달된 엔티티가 동일한 id를 가진 동료일 때만 동료 슬롯 갱신 (플레이어 캐릭터로 덮어씌워지는 오류 방지)
              if (updatedEntity && 'id' in updatedEntity && updatedEntity.id === (skillBookTarget as Companion).id) {
                const newChar = { ...character };
                let compIndex = newChar.companions.findIndex(c => c.id === (skillBookTarget as Companion).id);
                if (compIndex >= 0) {
                  newChar.companions[compIndex] = updatedEntity;
                  setSkillBookTarget(updatedEntity);
                } else {
                  let inactiveIndex = (newChar.inactiveCompanions || []).findIndex(c => c.id === (skillBookTarget as Companion).id);
                  if (inactiveIndex >= 0) {
                    newChar.inactiveCompanions![inactiveIndex] = updatedEntity;
                    setSkillBookTarget(updatedEntity);
                  }
                }
                setCharacter(newChar);
              }
            } else {
              setCharacter(updatedEntity);
            }
          }} 
        />
      )}
      {isSocialOpen && (
        <SocialNetworkModal 
          character={character} 
          onUpdateCharacter={handleUpdateCharacter} 
          onClose={() => {
              setIsSocialOpen(false);
              setSocialInitialSelectedId(undefined);
          }} 
          initialSelectedId={socialInitialSelectedId}
          onBattle={handleBattleTrigger} 
          onTimeSkip={(newChar, days, logMsg) => {
              const { updatedCharacter, dailyReport: newReport, worldNews: newNews } = processTimeSkip(newChar, days);
              if (newReport) setDailyReport(newReport);
              if (newNews) setWorldNewsList(newNews);
              handleUpdateCharacter(updatedCharacter, logMsg);
          }}
        />
      )} 
      
      {isMountTargetModalOpen && mountMonsterId && (
          <div className="game-overlay fixed inset-0 z-[300] flex items-center justify-center bg-black/90 p-4 animate-in fade-in">
              <div className="bg-[#0c1324] border border-indigo-500 rounded-xl p-6 w-full max-w-sm shadow-[0_0_50px_rgba(251,191,36,.12),0_30px_80px_rgba(0,0,0,.7)] max-h-[90vh] flex flex-col">
                  <h3 className="text-xl font-bold text-white mb-2 flex items-center shrink-0">
                      <Sword className="mr-2 text-indigo-400" size={20}/> 탈것 장착 대상 선택
                  </h3>
                  <p className="text-sm text-slate-400 mb-4 shrink-0">
                      이 몬스터를 누구의 탈것으로 장착하시겠습니까?
                  </p>
                  <div className="space-y-2.5 overflow-y-auto max-h-[50vh] pr-1">
                      <button 
                          onClick={() => handleMountMonster(mountMonsterId, 'player')}
                          className="w-full py-3 bg-[#16203a] hover:bg-slate-700 active:bg-slate-700 text-white rounded-lg border border-amber-200/15 flex items-center justify-between px-4 transition-colors"
                      >
                          <span className="font-bold">플레이어</span>
                          <UserIcon size={16} className="text-slate-500"/>
                      </button>
                      {(character.companions || []).filter(c => c && c.id !== mountMonsterId && !c.mountedMonsterId).map(comp => (
                          <button 
                              key={comp.id}
                              onClick={() => handleMountMonster(mountMonsterId, comp.id)}
                              className="w-full py-3 bg-[#16203a] hover:bg-slate-700 active:bg-slate-700 text-white rounded-lg border border-amber-200/15 flex items-center justify-between px-4 transition-colors"
                          >
                              <span className="font-bold">{comp.name}</span>
                              <Users size={16} className="text-slate-500"/>
                          </button>
                      ))}
                  </div>
                  <button 
                      onClick={() => { setIsMountTargetModalOpen(false); setMountMonsterId(null); }}
                      className="w-full mt-4 py-2 text-slate-400 hover:text-white transition-colors shrink-0 font-medium text-sm"
                  >
                      취소
                  </button>
              </div>
          </div>
      )}

      {pendingCriminalResolution && (
          <CriminalResolutionFlow 
              character={character} 
              criminal={pendingCriminalResolution} 
              onClose={() => setPendingCriminalResolution(null)} 
              onUpdateCharacter={handleUpdateCharacter} 
          />
      )}


      {/* [NEW] 클래스명 변경 모달 */}
      {isClassNameModalOpen && (
        <div className="game-overlay fixed inset-0 bg-black/80 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-[#0c1324] border border-amber-500/30 rounded-2xl p-6 w-full max-w-md shadow-[0_0_50px_rgba(251,191,36,.12),0_30px_80px_rgba(0,0,0,.7)]"
          >
            <div className="flex items-center gap-3 mb-6">
              <div className="p-3 bg-amber-500/20 rounded-xl">
                <ScrollText className="w-6 h-6 text-amber-400" />
              </div>
              <h2 className="text-xl font-bold text-amber-100 italic serif">클래스명 변경</h2>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 uppercase tracking-wider mb-2">변경할 클래스 단계</label>
                <div className="grid grid-cols-2 gap-2">
                  {[ClassTier.FIRST, ClassTier.SECOND, ClassTier.LAST, ClassTier.FINAL].map(tier => (
                    <button
                      key={tier}
                      onClick={() => setSelectedClassTier(tier)}
                      className={`py-2 px-3 rounded-lg text-sm font-medium transition-all ${
                        selectedClassTier === tier 
                          ? 'bg-amber-500 text-slate-900 shadow-lg shadow-amber-500/20' 
                          : 'bg-[#16203a] text-slate-400 hover:bg-slate-700'
                      }`}
                    >
                      {tier}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 uppercase tracking-wider mb-2">새로운 클래스명</label>
                <input
                  type="text"
                  value={newClassName}
                  onChange={(e) => setNewClassName(e.target.value)}
                  placeholder="새로운 이름을 입력하세요"
                  className="w-full bg-[#16203a] border border-amber-200/15 rounded-xl px-4 py-3 text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500/50 transition-all"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 mt-8">
              <button
                onClick={() => setIsClassNameModalOpen(false)}
                className="py-3 rounded-xl bg-[#16203a] text-slate-300 font-medium hover:bg-slate-700 transition-all"
              >
                취소
              </button>
              <button
                onClick={handleClassNameChange}
                disabled={!newClassName.trim()}
                className="py-3 rounded-xl bg-amber-500 text-slate-900 font-bold hover:bg-amber-400 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg shadow-amber-500/20"
              >
                변경 적용
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* [NEW] 이름 변경 모달 */}
      {isNameChangeModalOpen && (
        <div className="game-overlay fixed inset-0 bg-black/80 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-[#0c1324] border border-amber-500/30 rounded-2xl p-6 w-full max-w-md shadow-[0_0_50px_rgba(251,191,36,.12),0_30px_80px_rgba(0,0,0,.7)]"
          >
            <div className="flex items-center gap-3 mb-6">
              <div className="p-3 bg-amber-500/20 rounded-xl">
                <UserIcon className="w-6 h-6 text-amber-400" />
              </div>
              <h2 className="text-xl font-bold text-amber-100 italic serif">이름 변경</h2>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 uppercase tracking-wider mb-2">새로운 이름</label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="새로운 이름을 입력하세요"
                  className="w-full bg-[#16203a] border border-amber-200/15 rounded-xl px-4 py-3 text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500/50 transition-all"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 mt-8">
              <button
                onClick={() => setIsNameChangeModalOpen(false)}
                className="py-3 rounded-xl bg-[#16203a] text-slate-300 font-medium hover:bg-slate-700 transition-all"
              >
                취소
              </button>
              <button
                onClick={handleNameChange}
                disabled={!newName.trim()}
                className="py-3 rounded-xl bg-amber-500 text-slate-900 font-bold hover:bg-amber-400 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg shadow-amber-500/20"
              >
                변경 적용
              </button>
            </div>
          </motion.div>
        </div>
      )}

  {pendingTempleConquest && (
          <TempleConquestResultModal
              character={character}
              targetTempleName={pendingTempleConquest}
              onClose={() => setPendingTempleConquest(null)}
              onUpdateCharacter={handleUpdateCharacter}
          />
      )}

      {pendingRelationResolution && (
          <RelationResolutionModal
              character={character}
              targetId={pendingRelationResolution.targetId}
              enemy={pendingRelationResolution.enemy}
              onClose={() => setPendingRelationResolution(null)}
              onUpdateCharacter={handleUpdateCharacter}
          />
      )}

      {/* 전투 결과·안내 창을 모두 닫은 뒤에 경기장 장면을 시작한다 */}
      {pendingTournamentPostMatch && !combatResultData && !resultModalData && sceneType !== 'combat' && (
          <TournamentPostMatchModal
              data={pendingTournamentPostMatch}
              character={character}
              onClose={() => setPendingTournamentPostMatch(null)}
              onUpdateCharacter={(newChar, logMsg) => {
                  handleUpdateCharacter(newChar);
                  if (logMsg) {
                      setMessages(prev => [...prev, { role: 'ai', text: `[시스템] ${logMsg}` }]);
                  }
                  setPendingTournamentPostMatch(null);
              }}
          />
      )}

      {character.pendingDefenseEvent && (
          <TempleDefenseEventModal 
            character={character}
            event={character.pendingDefenseEvent as any}
            onClose={() => {
                const newChar = { ...character, pendingDefenseEvent: undefined };
                setCharacter(newChar);
            }}
            onUpdateCharacter={handleUpdateCharacter}
            onBattle={(enemy, type, source, targetCity, targetNation) => {
                handleBattleTrigger(enemy, type as any, source, targetCity, targetNation);
                const newChar = { ...character, pendingDefenseEvent: undefined };
                setCharacter(newChar);
            }}
          />
      )}
      


      <WarAndMagyeModalsLayer
        character={character}
        setCharacter={setCharacter}
        handleUpdateCharacter={handleUpdateCharacter}
        handleBattleTrigger={handleBattleTrigger}
        setResultModalData={setResultModalData}
        inCombat={sceneType === 'combat'}
        isMagyeHeavenWarOpen={isMagyeHeavenWarOpen}
        setIsMagyeHeavenWarOpen={setIsMagyeHeavenWarOpen}
      />

      {/* 선택형 이벤트 연출: 얽힌 인물이 걸어와 대사를 한 뒤 선택 창 */}
      <ChoiceEventSceneOverlay character={character} enabled={sceneType !== 'combat' && !isChoiceEventBlockedForMinor} />
      <RosterStageWatcher
        character={character}
        enabled={sceneType !== 'combat'}
        onAlbumChange={(charId, album) => setCharacter(prev => (prev && prev.id === charId ? { ...prev, sceneAlbum: album } : prev))}
      />
      <DayChangeBanner character={character} enabled={sceneType === 'normal'} />

      {/* [NEW] Choice Event Modal */}
      {character.pendingChoiceEvent && character.pendingChoiceEvent.id !== heldChoiceEventId && !isChoiceEventBlockedForMinor && (
          <ChoiceEventModal 
            character={character}
            event={character.pendingChoiceEvent}
            onResolve={handleChoiceEventResolve}
          />
      )}
      
  {/* ... existing modals */}
      {latestRankUp && (
          <motion.div 
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.5 }}
              className="fixed inset-0 z-[2000] flex items-center justify-center pointer-events-none"
          >
              <div className="bg-gradient-to-b from-amber-400 to-amber-600 p-8 md:p-12 rounded-full shadow-[0_0_100px_rgba(245,158,11,0.6)] flex flex-col items-center justify-center animate-bounce border-4 border-white/40">
                  <Sparkles size={64} className="text-white mb-2 drop-shadow-lg" />
                  <h2 className="text-4xl md:text-6xl font-black text-white drop-shadow-2xl italic tracking-tighter">RANK UP!</h2>
                  <div className="bg-black/60 px-6 py-2 rounded-full mt-4 border border-white/20 backdrop-blur-md">
                      <span className="text-amber-200 text-xl font-bold">{latestRankUp.profession} Lv.{latestRankUp.level} 달성!</span>
                  </div>
              </div>
              <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="absolute inset-0 bg-black/40 backdrop-blur-[2px] -z-10"
              />
          </motion.div>
      )}

      {isEternalRivalOpen && (
          <EternalRivalModal
            character={character}
            onClose={() => setIsEternalRivalOpen(false)}
            onUpdateCharacter={handleUpdateCharacter}
            onBattle={handleBattleTrigger}
          />
      )}
    </>
  );
};

export default AppOverlays;
