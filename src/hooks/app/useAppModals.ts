/**
 * App 화면의 단순 열림/닫힘 모달 상태 모음 (App.tsx에서 옮김).
 * 로직 없이 true/false만 담는 상태들이다. 초기값과 이름은 옮기기 전과 같다.
 */
import { useState } from 'react';

export const useAppModals = () => {
  const [isExitModalOpen, setIsExitModalOpen] = useState(false);
  const [isCompanionModalOpen, setIsCompanionModalOpen] = useState(false);
  const [isMonsterSkillBookOpen, setIsMonsterSkillBookOpen] = useState(false);
  const [isMapOpen, setIsMapOpen] = useState(false);
  const [isCityOpen, setIsCityOpen] = useState(false);
  const [isLogChatOpen, setIsLogChatOpen] = useState(false);
  const [isMailboxOpen, setIsMailboxOpen] = useState(false);
  const [isMobileFunctionsOpen, setIsMobileFunctionsOpen] = useState(false);
  const [isDungeonOpen, setIsDungeonOpen] = useState(false);
  const [isTranscendentArenaOpen, setIsTranscendentArenaOpen] = useState(false);
  const [isAbyssTowerOpen, setIsAbyssTowerOpen] = useState(false);
  const [isQuestLogOpen, setIsQuestLogOpen] = useState(false);
  const [isAppointmentListOpen, setIsAppointmentListOpen] = useState(false);
  const [isTempleManagementOpen, setIsTempleManagementOpen] = useState(false);
  const [isElfCityOpen, setIsElfCityOpen] = useState(false);
  const [isBeastCityOpen, setIsBeastCityOpen] = useState(false);
  const [isDemonCityOpen, setIsDemonCityOpen] = useState(false);
  const [isSocialOpen, setIsSocialOpen] = useState(false);
  const [isWeaponMasteryOpen, setIsWeaponMasteryOpen] = useState(false);
  const [isEternalRivalOpen, setIsEternalRivalOpen] = useState(false);
  const [isCondolenceModalOpen, setIsCondolenceModalOpen] = useState(false);
  const [isTutorialGuideOpen, setIsTutorialGuideOpen] = useState(false);
  const [isInventoryModalOpen, setIsInventoryModalOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isDevPasswordModalOpen, setIsDevPasswordModalOpen] = useState(false);
  const [isMobileQuickMenuOpen, setIsMobileQuickMenuOpen] = useState(false);
  const [isTopMenuOpen, setIsTopMenuOpen] = useState(false);
  const [isProfessionMasteryOpen, setIsProfessionMasteryOpen] = useState(false);
  const [isChefMasteryOpen, setIsChefMasteryOpen] = useState(false);
  const [isBreederMasteryOpen, setIsBreederMasteryOpen] = useState(false);
  const [isTacticalTrainingOpen, setIsTacticalTrainingOpen] = useState(false);
  const [isTrainingStyleOpen, setIsTrainingStyleOpen] = useState(false);
  const [isMountTargetModalOpen, setIsMountTargetModalOpen] = useState(false);
  const [isMagyeHeavenWarOpen, setIsMagyeHeavenWarOpen] = useState(false);
  const [isCommunicationOpen, setIsCommunicationOpen] = useState(false);
  const [isCommunicationBattleOpen, setIsCommunicationBattleOpen] = useState(false);
  const [isCommunicationSummonOpen, setIsCommunicationSummonOpen] = useState(false);
  const [isCommunicationItemOpen, setIsCommunicationItemOpen] = useState(false);
  const [isClassNameModalOpen, setIsClassNameModalOpen] = useState(false);
  const [isNameChangeModalOpen, setIsNameChangeModalOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isRestModalOpen, setIsRestModalOpen] = useState(false);

  return {
    isExitModalOpen,
    setIsExitModalOpen,
    isCompanionModalOpen,
    setIsCompanionModalOpen,
    isMonsterSkillBookOpen,
    setIsMonsterSkillBookOpen,
    isMapOpen,
    setIsMapOpen,
    isCityOpen,
    setIsCityOpen,
    isLogChatOpen,
    setIsLogChatOpen,
    isMailboxOpen,
    setIsMailboxOpen,
    isMobileFunctionsOpen,
    setIsMobileFunctionsOpen,
    isDungeonOpen,
    setIsDungeonOpen,
    isTranscendentArenaOpen,
    setIsTranscendentArenaOpen,
    isAbyssTowerOpen,
    setIsAbyssTowerOpen,
    isQuestLogOpen,
    setIsQuestLogOpen,
    isAppointmentListOpen,
    setIsAppointmentListOpen,
    isTempleManagementOpen,
    setIsTempleManagementOpen,
    isElfCityOpen,
    setIsElfCityOpen,
    isBeastCityOpen,
    setIsBeastCityOpen,
    isDemonCityOpen,
    setIsDemonCityOpen,
    isSocialOpen,
    setIsSocialOpen,
    isWeaponMasteryOpen,
    setIsWeaponMasteryOpen,
    isEternalRivalOpen,
    setIsEternalRivalOpen,
    isCondolenceModalOpen,
    setIsCondolenceModalOpen,
    isTutorialGuideOpen,
    setIsTutorialGuideOpen,
    isInventoryModalOpen,
    setIsInventoryModalOpen,
    isSettingsOpen,
    setIsSettingsOpen,
    isDevPasswordModalOpen,
    setIsDevPasswordModalOpen,
    isMobileQuickMenuOpen,
    setIsMobileQuickMenuOpen,
    isTopMenuOpen,
    setIsTopMenuOpen,
    isProfessionMasteryOpen,
    setIsProfessionMasteryOpen,
    isChefMasteryOpen,
    setIsChefMasteryOpen,
    isBreederMasteryOpen,
    setIsBreederMasteryOpen,
    isTacticalTrainingOpen,
    setIsTacticalTrainingOpen,
    isTrainingStyleOpen,
    setIsTrainingStyleOpen,
    isMountTargetModalOpen,
    setIsMountTargetModalOpen,
    isMagyeHeavenWarOpen,
    setIsMagyeHeavenWarOpen,
    isCommunicationOpen,
    setIsCommunicationOpen,
    isCommunicationBattleOpen,
    setIsCommunicationBattleOpen,
    isCommunicationSummonOpen,
    setIsCommunicationSummonOpen,
    isCommunicationItemOpen,
    setIsCommunicationItemOpen,
    isClassNameModalOpen,
    setIsClassNameModalOpen,
    isNameChangeModalOpen,
    setIsNameChangeModalOpen,
    isAuthModalOpen,
    setIsAuthModalOpen,
    isRestModalOpen,
    setIsRestModalOpen,
  };
};
