/**
 * 전역 UI 설정 상태 (App.tsx에서 옮김).
 * 테마·전투 속도·기본 자동 전투·연출 끄기 설정을 localStorage와 함께 관리한다. 동작은 옮기기 전과 같다.
 */
import React, { useState } from 'react';
import { Character } from '../../types';

export const useUiPreferences = (setCharacter: (update: React.SetStateAction<Character>) => void) => {
  // 전역 UI 테마 및 전투 속도 설정 상태 및 모달 표시 제어
  const [uiTheme, setUiTheme] = useState<'classic' | 'dark' | 'holy'>(() => {
    return (localStorage.getItem('ui_theme') as 'classic' | 'dark' | 'holy') || 'classic';
  });
  const [combatSpeed, setCombatSpeed] = useState<'fast' | 'normal'>(() => {
    return (localStorage.getItem('combat_speed') as 'fast' | 'normal') || 'normal';
  });
  const [defaultPlayerAuto, setDefaultPlayerAuto] = useState<boolean>(() => {
    return localStorage.getItem('default_player_auto') === 'true';
  });
  const [defaultCompanionAuto, setDefaultCompanionAuto] = useState<boolean>(() => {
    const val = localStorage.getItem('default_companion_auto');
    return val !== null ? val === 'true' : true;
  });
  const [disableSkillEffects, setDisableSkillEffects] = useState<boolean>(() => {
    return localStorage.getItem('game_disable_skill_effects') === 'true';
  });
  const [disableBackdropBlur, setDisableBackdropBlur] = useState<boolean>(() => {
    return localStorage.getItem('game_disable_backdrop_blur') === 'true';
  });
  const [disableScreenShake, setDisableScreenShake] = useState<boolean>(() => {
    return localStorage.getItem('game_disable_screen_shake') === 'true';
  });
  const [disableCommonCompanionInteraction, setDisableCommonCompanionInteraction] = useState<boolean>(() => {
    return localStorage.getItem('game_disable_common_companion_interaction') === 'true';
  });

  const handleCombatSpeedChange = (speed: 'fast' | 'normal') => {
    setCombatSpeed(speed);
    localStorage.setItem('combat_speed', speed);
  };

  const handleDefaultPlayerAutoChange = (val: boolean) => {
    setDefaultPlayerAuto(val);
    localStorage.setItem('default_player_auto', String(val));
  };

  const handleDefaultCompanionAutoChange = (val: boolean) => {
    setDefaultCompanionAuto(val);
    localStorage.setItem('default_companion_auto', String(val));
  };

  const handleDisableSkillEffectsChange = (val: boolean) => {
    setDisableSkillEffects(val);
    localStorage.setItem('game_disable_skill_effects', String(val));
  };

  const handleDisableBackdropBlurChange = (val: boolean) => {
    setDisableBackdropBlur(val);
    localStorage.setItem('game_disable_backdrop_blur', String(val));
  };

  const handleDisableScreenShakeChange = (val: boolean) => {
    setDisableScreenShake(val);
    localStorage.setItem('game_disable_screen_shake', String(val));
  };

  const handleDisableCommonCompanionInteractionChange = (val: boolean) => {
    setDisableCommonCompanionInteraction(val);
    localStorage.setItem('game_disable_common_companion_interaction', String(val));
    setCharacter(prev => prev ? {
      ...prev,
      systemSettings: {
        ...prev.systemSettings,
        disableCommonCompanionInteraction: val
      }
    } : prev);
  };

  return {
    uiTheme, setUiTheme,
    combatSpeed, setCombatSpeed,
    defaultPlayerAuto, setDefaultPlayerAuto,
    defaultCompanionAuto, setDefaultCompanionAuto,
    disableSkillEffects, setDisableSkillEffects,
    disableBackdropBlur, setDisableBackdropBlur,
    disableScreenShake, setDisableScreenShake,
    disableCommonCompanionInteraction, setDisableCommonCompanionInteraction,
    handleCombatSpeedChange,
    handleDefaultPlayerAutoChange,
    handleDefaultCompanionAutoChange,
    handleDisableSkillEffectsChange,
    handleDisableBackdropBlurChange,
    handleDisableScreenShakeChange,
    handleDisableCommonCompanionInteractionChange,
  };
};
