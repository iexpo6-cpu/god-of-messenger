/**
 * 기능 단축키 (App.tsx에서 옮김).
 * 저장된 단축키 불러오기·동기화, 캔버스에서 기능 창 열기 이벤트, 전역 keydown 처리를 담당한다.
 * effect 본문과 의존성 배열은 옮기기 전과 같다.
 */
import React, { useEffect, useRef, useState } from 'react';
import { loadFeatureHotkeys, eventToHotkey } from '../../utils/featureHotkeys';
import type { ShortcutId } from '../../components/HeaderShortcuts';

type SetBool = (v: boolean) => void;

interface Params {
  view: string;
  handleShortcutAction: (id: ShortcutId) => void;
  isLoading: boolean;
  isSettingsOpen: boolean;
  isSaveLoadOpen: boolean;
  isExitModalOpen: boolean;
  isDevModeOpen: boolean;
  isMobileMenuOpen: boolean;
  requestedCharPanel: { panel: string; nonce: number } | null;
  isSkillBookOpen: boolean;
  isSocialOpen: boolean;
  isMailboxOpen: boolean;
  isBestiaryOpen: boolean;
  isEternalRivalOpen: boolean;
  isQuestLogOpen: boolean;
  isMapOpen: boolean;
  isTacticsOpen: boolean;
  isDashboardOpen: boolean;
  isBaseModalOpen: boolean;
  resultModalData: any;
  dailyReport: any;
  activeSuddenEvent: any;
  setIsSettingsOpen: SetBool;
  setIsSaveLoadOpen: SetBool;
  setIsSkillBookOpen: SetBool;
  setIsSocialOpen: SetBool;
  setIsMailboxOpen: SetBool;
  setIsBestiaryOpen?: SetBool;
  setIsEternalRivalOpen: SetBool;
  setIsQuestLogOpen: SetBool;
  setIsMapOpen: SetBool;
  setIsTacticsOpen: SetBool;
  setIsDashboardOpen: SetBool;
  setIsBaseModalOpen: SetBool;
  setIsMobileMenuOpen: SetBool;
  sceneTypeRef: React.MutableRefObject<string>;
  combatResultDataRef: React.MutableRefObject<any>;
  combatEndedAtRef: React.MutableRefObject<number>;
}

export const useFeatureHotkeys = ({
  view, handleShortcutAction, isLoading, isSettingsOpen, isSaveLoadOpen, isExitModalOpen, isDevModeOpen, isMobileMenuOpen,
  requestedCharPanel, isSkillBookOpen, isSocialOpen, isMailboxOpen, isBestiaryOpen, isEternalRivalOpen, isQuestLogOpen,
  isMapOpen, isTacticsOpen, isDashboardOpen, isBaseModalOpen, resultModalData, dailyReport, activeSuddenEvent,
  setIsSettingsOpen, setIsSaveLoadOpen, setIsSkillBookOpen, setIsSocialOpen, setIsMailboxOpen, setIsBestiaryOpen,
  setIsEternalRivalOpen, setIsQuestLogOpen, setIsMapOpen, setIsTacticsOpen, setIsDashboardOpen, setIsBaseModalOpen,
  setIsMobileMenuOpen, sceneTypeRef, combatResultDataRef, combatEndedAtRef,
}: Params) => {
  const [featureHotkeys, setFeatureHotkeys] = useState<Partial<Record<ShortcutId, string>>>(() => loadFeatureHotkeys());

  useEffect(() => {
    const syncHotkeys = () => {
      setFeatureHotkeys(loadFeatureHotkeys());
    };
    const onHotkeysUpdated = (e: Event) => {
      const custom = e as CustomEvent<Partial<Record<ShortcutId, string>>>;
      if (custom.detail && typeof custom.detail === 'object') {
        setFeatureHotkeys(custom.detail);
      } else {
        syncHotkeys();
      }
    };
    window.addEventListener('shinryoku-hotkeys-updated', onHotkeysUpdated);
    window.addEventListener('storage', syncHotkeys);
    return () => {
      window.removeEventListener('shinryoku-hotkeys-updated', onHotkeysUpdated);
      window.removeEventListener('storage', syncHotkeys);
    };
  }, []);

  // 캔버스 상태창(남은 스탯 포인트 알림 등)에서 기능 창을 열 때
  const handleShortcutActionRef = useRef(handleShortcutAction);
  handleShortcutActionRef.current = handleShortcutAction;
  useEffect(() => {
    const onOpen = (e: Event) => {
      const id = (e as CustomEvent<ShortcutId>).detail;
      if (id) handleShortcutActionRef.current(id);
    };
    window.addEventListener('shinryoku-open-shortcut', onOpen);
    return () => window.removeEventListener('shinryoku-open-shortcut', onOpen);
  }, []);

  const featureHotkeyContextRef = useRef({
    view,
    featureHotkeys,
    handleShortcutAction,
    isLoading,
    isSettingsOpen,
    isSaveLoadOpen,
    isExitModalOpen,
    isDevModeOpen,
    isMobileMenuOpen,
    requestedCharPanel,
    isSkillBookOpen,
    isSocialOpen,
    isMailboxOpen,
    isBestiaryOpen,
    isEternalRivalOpen,
    isQuestLogOpen,
    isMapOpen,
    isTacticsOpen,
    isDashboardOpen,
    isBaseModalOpen,
    resultModalData,
    dailyReport,
    activeSuddenEvent,
  });
  featureHotkeyContextRef.current = {
    view,
    featureHotkeys,
    handleShortcutAction,
    isLoading,
    isSettingsOpen,
    isSaveLoadOpen,
    isExitModalOpen,
    isDevModeOpen,
    isMobileMenuOpen,
    requestedCharPanel,
    isSkillBookOpen,
    isSocialOpen,
    isMailboxOpen,
    isBestiaryOpen,
    isEternalRivalOpen,
    isQuestLogOpen,
    isMapOpen,
    isTacticsOpen,
    isDashboardOpen,
    isBaseModalOpen,
    resultModalData,
    dailyReport,
    activeSuddenEvent,
  };

  useEffect(() => {
    const onGlobalFeatureHotkeyDown = (e: KeyboardEvent) => {
      const ctx = featureHotkeyContextRef.current;
      if (ctx.view !== 'game') return;
      if (document.body.dataset.capturingHotkey === '1') return;
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.isComposing) return;

      const target = e.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) {
          return;
        }
      }

      if (
        sceneTypeRef.current === 'combat' ||
        Boolean(combatResultDataRef.current) ||
        Date.now() - combatEndedAtRef.current < 400
      ) {
        return;
      }

      if (
        ctx.isLoading ||
        ctx.isDevModeOpen ||
        ctx.isExitModalOpen ||
        Boolean(ctx.resultModalData) ||
        Boolean(ctx.dailyReport) ||
        Boolean(ctx.activeSuddenEvent)
      ) {
        return;
      }

      const pressedKey = eventToHotkey(e);
      if (!pressedKey) return;

      let matchedId: ShortcutId | null = null;
      for (const [id, boundKey] of Object.entries(ctx.featureHotkeys)) {
        if (boundKey && boundKey === pressedKey) {
          matchedId = id as ShortcutId;
          break;
        }
      }
      if (!matchedId) return;

      // 이미 해당 모달이 열려 있을 때 같은 단축키를 누르면 토글(닫기)
      if (matchedId === 'settings' && ctx.isSettingsOpen) {
        e.preventDefault();
        setIsSettingsOpen(false);
        return;
      }
      if (matchedId === 'saveload' && ctx.isSaveLoadOpen) {
        e.preventDefault();
        setIsSaveLoadOpen(false);
        return;
      }
      if (matchedId === 'skills' && ctx.isSkillBookOpen) {
        e.preventDefault();
        setIsSkillBookOpen(false);
        return;
      }
      if (matchedId === 'relations' && ctx.isSocialOpen) {
        e.preventDefault();
        setIsSocialOpen(false);
        return;
      }
      if (matchedId === 'mailbox' && ctx.isMailboxOpen) {
        e.preventDefault();
        setIsMailboxOpen(false);
        return;
      }
      if (matchedId === 'bestiary' && ctx.isBestiaryOpen) {
        e.preventDefault();
        setIsBestiaryOpen?.(false);
        return;
      }
      if (matchedId === 'rival' && ctx.isEternalRivalOpen) {
        e.preventDefault();
        setIsEternalRivalOpen(false);
        return;
      }
      if (matchedId === 'quest' && ctx.isQuestLogOpen) {
        e.preventDefault();
        setIsQuestLogOpen(false);
        return;
      }
      if (matchedId === 'map' && ctx.isMapOpen) {
        e.preventDefault();
        setIsMapOpen(false);
        return;
      }
      if (matchedId === 'tactics' && ctx.isTacticsOpen) {
        e.preventDefault();
        setIsTacticsOpen(false);
        return;
      }
      if (matchedId === 'dashboard' && ctx.isDashboardOpen) {
        e.preventDefault();
        setIsDashboardOpen(false);
        return;
      }
      if (matchedId === 'base' && ctx.isBaseModalOpen) {
        e.preventDefault();
        setIsBaseModalOpen(false);
        return;
      }

      if (
        ctx.isMobileMenuOpen &&
        (matchedId === 'character' || matchedId === 'stats' || matchedId === 'items' || matchedId === 'equipment' || matchedId === 'companions')
      ) {
        const panelMap: Record<string, string | null> = {
          character: null,
          stats: 'stats',
          items: 'inventory',
          equipment: 'equip',
          companions: 'companion',
        };
        const currentPanel = ctx.requestedCharPanel?.panel ?? null;
        if (currentPanel === panelMap[matchedId]) {
          e.preventDefault();
          setIsMobileMenuOpen(false);
          return;
        }
      }

      // 다른 모달이 열려 있으면 중복 오픈 방지 (단, 캐릭터 시트 내 탭 전환은 허용)
      const isCharSheetTabSwitch =
        ctx.isMobileMenuOpen &&
        (matchedId === 'character' || matchedId === 'stats' || matchedId === 'items' || matchedId === 'equipment' || matchedId === 'companions');

      const anyOtherModalOpen =
        ctx.isSettingsOpen ||
        ctx.isSaveLoadOpen ||
        (ctx.isMobileMenuOpen && !isCharSheetTabSwitch) ||
        ctx.isSkillBookOpen ||
        ctx.isSocialOpen ||
        ctx.isMailboxOpen ||
        ctx.isBestiaryOpen ||
        ctx.isEternalRivalOpen ||
        ctx.isQuestLogOpen ||
        ctx.isMapOpen ||
        ctx.isTacticsOpen ||
        ctx.isDashboardOpen ||
        ctx.isBaseModalOpen;

      if (anyOtherModalOpen) return;

      e.preventDefault();
      ctx.handleShortcutAction(matchedId);
    };

    window.addEventListener('keydown', onGlobalFeatureHotkeyDown);
    return () => window.removeEventListener('keydown', onGlobalFeatureHotkeyDown);
  }, []);

  return { featureHotkeys, setFeatureHotkeys };
};
