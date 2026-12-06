/**
 * 퀘스트 완료·포기·추적 핸들러 (App.tsx에서 옮김).
 * 본문은 옮기기 전과 같고, 필요한 상태와 함수는 인자로 받는다.
 */
import React from 'react';
import { Character, Companion, Item, Quest, MilitaryRank, MercenaryRank, JobType } from '../../types';
import { TEMPLE_MESSENGER_MAP, MERCENARY_RANK_SCORE, START_DATE } from '../../constants';
import { DANGER_REPUTATION_MULT } from '../../mercenaryRankUp';
import { assignRandomCombatStyle } from '../../utils';

interface Params {
  character: Character;
  setCharacter: (update: React.SetStateAction<Character>) => void;
  handleUpdateCharacter: (newChar: Character, logMsg?: string | string[], dailyReport?: any) => void;
  setResultModalData: (data: any) => void;
  addToLog: (text: string) => void;
}

export const useQuestHandlers = ({ character, setCharacter, handleUpdateCharacter, setResultModalData, addToLog }: Params) => {
  const handleCompleteQuest = (questId: string) => {
      let foundQuest: Quest | null = null;
      let isMilitary = false;
      let isOracle = false;

      let nextMercenaryData = character.mercenaryData;
      if (nextMercenaryData?.activeQuests) {
          const idx = nextMercenaryData.activeQuests.findIndex(q => q.id === questId);
          if (idx !== -1) {
              foundQuest = nextMercenaryData.activeQuests[idx];
              nextMercenaryData = {
                  ...nextMercenaryData,
                  activeQuests: nextMercenaryData.activeQuests.filter((_, i) => i !== idx)
              };
          }
      }

      let nextMilitaryData = character.militaryData;
      if (!foundQuest && nextMilitaryData?.activeMissions) {
          const idx = nextMilitaryData.activeMissions.findIndex(q => q.id === questId);
          if (idx !== -1) {
              foundQuest = nextMilitaryData.activeMissions[idx];
              nextMilitaryData = {
                  ...nextMilitaryData,
                  activeMissions: nextMilitaryData.activeMissions.filter((_, i) => i !== idx)
              };
              isMilitary = true;
              if (foundQuest.type === 'DivineOracle') isOracle = true;
          }
      }

      if (!foundQuest) return;
      
      const quest = foundQuest;

      const newChar: Character = {
          ...character,
          mercenaryData: nextMercenaryData,
          militaryData: nextMilitaryData,
          trackedQuestIds: Array.isArray(character.trackedQuestIds)
              ? character.trackedQuestIds.filter(id => id !== questId)
              : character.trackedQuestIds
      };
      
      if (isOracle) {
          newChar.money += quest.rewardGold;
          newChar.currentExp += Math.floor(quest.rewardExp * 0.5); 
          newChar.faith = (newChar.faith || 0) + (quest.rewardFaith || 20);

          if (quest.templeKey && newChar.base?.templePersonnel?.[quest.templeKey]) {
              const tp = newChar.base.templePersonnel[quest.templeKey];
              const personnelIds = [tp.priestId, tp.subPriestId, ...(tp.knightIds || []), ...(tp.butlerIds || []), ...(tp.maidIds || [])].filter(Boolean) as string[];
              
              const expPerPerson = Math.floor(quest.rewardExp / (personnelIds.length || 1));
              const cityKey = quest.templeKey.split('_')[1];
              const requiredJob = TEMPLE_MESSENGER_MAP[cityKey];

              newChar.companions = newChar.companions.map(c => {
                  let added = 0;
                  if (personnelIds.includes(c.id)) added += expPerPerson;
                  if (requiredJob && newChar.job !== requiredJob && c.job === requiredJob) added += quest.rewardExp;
                  return added > 0 ? { ...c, currentExp: c.currentExp + added } : c;
              });

              if (newChar.inactiveCompanions) {
                  newChar.inactiveCompanions = newChar.inactiveCompanions.map(c => {
                      let added = 0;
                      if (personnelIds.includes(c.id)) added += expPerPerson;
                      if (requiredJob && newChar.job !== requiredJob && c.job === requiredJob) added += quest.rewardExp;
                      return added > 0 ? { ...c, currentExp: c.currentExp + added } : c;
                  });
              }
          }

          const logMsg = `[시스템] 신성 신탁 완료: ${quest.title} (보상: ${quest.rewardGold.toLocaleString()}G, 신앙심 +${quest.rewardFaith}, 성전 전체 경험치 분배 완료)`;
          handleUpdateCharacter(newChar, logMsg);
          // [FIX] setResultModalData -> setResultModalData
          setResultModalData({
              type: 'levelup',
              title: '신탁 완수',
              message: `'${quest.title}' 작전을 훌륭히 수행했습니다.\n신의 은총이 성전 전체에 내립니다.`,
              items: [
                  { label: '획득 골드', after: `${quest.rewardGold.toLocaleString()} G` },
                  { label: '신앙심 상승', after: `+${quest.rewardFaith}` },
                  { label: '성전원 경험치', after: `분배됨` }
              ]
          });
      } else {
          newChar.money += quest.rewardGold;
          newChar.currentExp += quest.rewardExp;
          
          let meritGain = 0;
          let repGain = 0;

          if (isMilitary) {
              meritGain = quest.rewardMerit || Math.floor(quest.rewardExp / 200);
              if (newChar.militaryData) {
                  newChar.militaryRank = newChar.militaryRank || MilitaryRank.PVT;
                  newChar.militaryData = {
                      ...newChar.militaryData,
                      merit: (newChar.militaryData.merit || 0) + meritGain,
                      completedMissions: (newChar.militaryData.completedMissions || 0) + 1
                  };
              }
          } else {
              const dangerMult = DANGER_REPUTATION_MULT[quest.danger] || 1;
              const rankScore = MERCENARY_RANK_SCORE[quest.rank as MercenaryRank] || 1;
              repGain = Math.floor(rankScore * 2.4 * dangerMult);
                            
              if (quest.rewardElfRep) {
                  newChar.elfReputation = Math.min(100, (newChar.elfReputation || 0) + quest.rewardElfRep);
              }
              if (quest.rewardBeastRep) {
                  newChar.beastReputation = Math.min(100, (newChar.beastReputation || 0) + quest.rewardBeastRep);
              }
              if (quest.rewardDemonRep) {
                  newChar.demonReputation = Math.min(100, (newChar.demonReputation || 0) + quest.rewardDemonRep);
              }

              // 일반 용병 명성치 및 완료한 퀘스트 수 항상 상승
              const currentMerc = newChar.mercenaryData || {
                  rank: MercenaryRank.F,
                  registeredDate: character.currentDate || START_DATE,
                  completedQuests: 0,
                  reputation: 0,
                  guildId: 'None',
                  isGroupLeader: false,
                  activeQuests: [],
                  availableQuests: []
              };
              newChar.mercenaryData = {
                  ...currentMerc,
                  reputation: (currentMerc.reputation || 0) + repGain,
                  completedQuests: (currentMerc.completedQuests || 0) + 1
              };

              // [NEW] 마인 계약 시 마정석 추가 획득 (마인 평판 반영)
              if (quest.type === 'DemonContract') {
                  const currentRep = newChar.demonReputation || 0;
                  const bonusCrystals = Math.floor(currentRep / 10) * 5; // 평판 10당 5개
                  const crystalGain = 10 + Math.max(0, bonusCrystals);
                  if (newChar.base) {
                      newChar.base = {
                          ...newChar.base,
                          resources: {
                              ...newChar.base.resources,
                              manaCrystal: newChar.base.resources.manaCrystal + crystalGain
                          }
                      };
                  }
              }
          }
       // [ADDED] 동료들에게도 보상 분배 (공훈 및 명성)
          const updateCompanionReward = (c: Companion) => {
              if (c.isDead) return c;
              if (isMilitary && c.job === JobType.SOLDIER) {
                  return { ...c, merit: (c.merit || 0) + meritGain, currentExp: (c.currentExp || 0) + quest.rewardExp };
              }
              if (!isMilitary) {
                  const compRepGain = (c.job === JobType.MERCENARY || c.job === JobType.SOLDIER) ? repGain : Math.floor(repGain * 0.5);
                  return { ...c, reputation: (c.reputation || 0) + compRepGain, currentExp: (c.currentExp || 0) + quest.rewardExp };
              }
              return c;
          };

          newChar.companions = newChar.companions.map(updateCompanionReward);
          
          let logMsg = `[시스템] ${isMilitary ? '군사 임무' : '용병 의뢰'} 완료: ${quest.title} (보상: ${quest.rewardGold.toLocaleString()}G, ${quest.rewardExp.toLocaleString()}EXP${isMilitary ? `, 공훈 +${meritGain}` : `, 명성 +${repGain}`} 수령)`;
          
          // [NEW] 국왕 의뢰 성공 시 호감도 증가
          if (quest.id.startsWith('king_')) {
              const idParts = quest.id.split('_');
              const questNation = idParts[1];
              if (questNation) {
                  newChar.nationalFavorability = {
                      ...(newChar.nationalFavorability || {}),
                      [questNation]: Math.min(1000, (newChar.nationalFavorability?.[questNation] || 0) + 20)
                  };
                  logMsg += `\n[국왕의 신임] ${questNation} 국왕과의 호감도가 상승했습니다! (+20)`;
              }
          }

          // 아이템 수집 퀘스트 완료 시 대상 아이템만 정확히 소모 (기존 일반/장비 아이템 보존)
          if ((quest.type === 'Collection' || quest.type === 'MilitarySupply') && quest.targetName) {
              let remaining = quest.targetAmount || 0;
              const nextInventory: Item[] = [];
              for (const item of newChar.inventory) {
                  if (item.name === quest.targetName && remaining > 0) {
                      const stock = item.stock !== undefined ? item.stock : 1;
                      const consume = Math.min(stock, remaining);
                      remaining -= consume;
                      const leftover = stock - consume;
                      if (leftover > 0) {
                          nextInventory.push(item.stock !== undefined ? { ...item, stock: leftover } : item);
                      }
                  } else {
                      nextInventory.push(item);
                  }
              }
              newChar.inventory = nextInventory;
          }

          // [NEW] 긴급 퀘스트 완료 시 민간인 구조 처리
          let emergencyMsg = '';
          if (quest.isEmergency && quest.civilianToRescue) {
              const civilian = quest.civilianToRescue;
              if (!newChar.socialNetwork) newChar.socialNetwork = [];
              newChar.socialNetwork.push(assignRandomCombatStyle(civilian, false));
              emergencyMsg = `\n[민간인 구조] ${civilian.nation}의 ${civilian.appearance}인 '${civilian.name}'을(를) 무사히 구출했습니다! 깊은 감사를 표하며 인연을 맺었습니다.`;
              logMsg += emergencyMsg;
          }

          handleUpdateCharacter(newChar, logMsg);
          
          // [FIX] setResultModalData -> setResultModalData
          setResultModalData({
              type: 'success',
              title: '임무 완료 보상',
              message: `'${quest.title}' 임무를 성공적으로 완수했습니다!${emergencyMsg}`,
              items: [
                  { label: '획득 골드', after: `+${quest.rewardGold.toLocaleString()} G` },
                  { label: '획득 경험치', after: `+${quest.rewardExp.toLocaleString()} EXP` },
                  ...(isMilitary ? [{ label: '공훈치 획득', after: `+${meritGain} Merit` }] : [{ label: '명성치 획득', after: `+${repGain} RP` }])
              ]
          });
      }
  };

  const handleAbandonQuest = (questId: string) => {
      const newChar = { ...character };
      let abandoned = false;

      if (Array.isArray(newChar.mercenaryData?.activeQuests)) {
          const filtered = newChar.mercenaryData.activeQuests.filter(q => q && q.id !== questId);
          if (filtered.length !== newChar.mercenaryData.activeQuests.length) {
              newChar.mercenaryData.activeQuests = filtered;
              abandoned = true;
          }
      }
      
      if (!abandoned && Array.isArray(newChar.militaryData?.activeMissions)) {
           const filtered = newChar.militaryData.activeMissions.filter(q => q && q.id !== questId);
           if (filtered.length !== newChar.militaryData.activeMissions.length) {
               newChar.militaryData.activeMissions = filtered;
               abandoned = true;
           }
      }

      if (abandoned) {
          // 추적 목록에서도 제거
          if (Array.isArray(newChar.trackedQuestIds)) {
              newChar.trackedQuestIds = newChar.trackedQuestIds.filter(id => id !== questId);
          }
          
          handleUpdateCharacter(newChar, `[시스템] 수행 중인 의뢰를 포기했습니다.`);
          // [FIX] setResultModalData -> setResultModalData
          setResultModalData({
              type: 'info',
              title: '의뢰 포기 완료',
              message: `수행 중이던 의뢰/명령을 포기했습니다.`,
              items: [{ label: '상태', after: '삭제됨' }]
          });
      }
  };

  const handleToggleTrack = (questId: string) => {
    const currentTracked = character.trackedQuestIds || [];
    const isTracked = currentTracked.includes(questId);
    
    let newTracked: string[];
    if (isTracked) {
      newTracked = currentTracked.filter(id => id !== questId);
      addToLog(`[시스템] 퀘스트 추적을 해제했습니다.`);
    } else {
      newTracked = [...currentTracked, questId];
      addToLog(`[시스템] 퀘스트를 추적 목록에 추가했습니다.`);
    }
    
    setCharacter({
      ...character,
      trackedQuestIds: newTracked
    });
  };

  return { handleCompleteQuest, handleAbandonQuest, handleToggleTrack };
};
