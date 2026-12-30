/**
 * 가방 화면 시험 (개발 전용): ?tester=bag (&view=stats|equip|companion|skills), 창 위 버튼으로도 옮겨 간다
 */
import React, { useState } from 'react';
import { InventoryModal } from '../components/InventoryModal';
import StatsModal from '../components/StatsModal';
import EquipmentModal from '../components/EquipmentModal';
import SkillBook from '../components/SkillBook';
import CompanionModal from '../components/CompanionModal';
import { CompanionStatusModal } from '../components/CompanionStatusModal';
import type { GamePanel } from '../components/common/gameWindow';
import { INITIAL_CHARACTER } from '../constants';
import { Character, CombatStyle, Item, ItemRarity } from '../types';

const item = (name: string, type: string, rarity: ItemRarity, extra: Partial<Item> = {}): Item =>
    ({ name, type, rarity, description: `${name} (시험용)`, ...extra } as Item);

const bag: Item[] = [
    item('강철 장검', '무기', ItemRarity.RARE, { enhancement: 3 } as Partial<Item>),
    item('가죽 갑옷', '갑옷', ItemRarity.MAGIC),
    item('은빛 반지', '장신구', ItemRarity.EPIC, { locked: true }),
    item('전설의 창', '무기', ItemRarity.LEGENDARY, { favorite: true }),
    ...Array.from({ length: 5 }, () => item('체력 물약', '물약', ItemRarity.NORMAL)),
    ...Array.from({ length: 3 }, () => item('마력 물약', '물약', ItemRarity.NORMAL)),
    item('늑대 가죽', '기타', ItemRarity.NORMAL),
    item('마정석', '기타', ItemRarity.UNIQUE)
];

const mates = ['아린', '카일'].map((name, i) => ({
    ...(INITIAL_CHARACTER as any), id: `mate${i}`, name, job: '검사', gender: i ? '남성' : '여성', age: '20세', level: 7 + i,
    hp: 120, maxHp: 150, mp: 40, maxMp: 60, currentExp: 30, maxExp: 100, affinity: 50, skills: [],
    combatStyle: CombatStyle.SWORDSMAN, unlockedCombatStyles: [CombatStyle.SWORDSMAN, CombatStyle.ARCHER]
}));

const BagTester: React.FC = () => {
    const [character, setCharacter] = useState<Character>(() => ({ ...(INITIAL_CHARACTER as Character), name: '테스터', money: 12500, inventory: bag, statPoints: 7, equipment: { weapon: bag[0], body: bag[1], accessory: bag[2] }, companions: mates }) as Character);
    const [view, setView] = useState<GamePanel>(() => (new URLSearchParams(window.location.search).get('view') as GamePanel) || 'inventory');
    const noop = () => { };
    const [detail, setDetail] = useState<any>(null);
    return (
        <div className="w-screen h-screen bg-[#070b16]">
            {view === 'stats' && <StatsModal character={character} onClose={noop} onIncreaseStat={noop} onChangeModal={setView} />}
            {view === 'equip' && <EquipmentModal character={character} onClose={noop} onUnequipItem={noop} onChangeModal={setView} />}
            {view === 'companion' && <CompanionModal character={character} onClose={noop} onChangeModal={setView} {...({ onSelectCompanion: (c: any) => setDetail(typeof c === 'number' ? character.companions[c] : c), onZoom: noop, onDismissCompanion: noop } as any)} {...({ companions: character.companions, inactiveCompanions: [] } as any)} />}
            {detail && <CompanionStatusModal {...(new Proxy({}, { get: () => noop }) as any)} character={character} companion={detail} playerInventory={[]} onClose={() => setDetail(null)} />}
            {(view as string) === 'skills' && <SkillBook {...({ isOpen: true, onClose: noop, onLearnSkill: noop } as any)} character={character.companions[0]} playerCharacter={character} onUpdateCharacter={noop as any} />}
            {view === 'inventory' && (
                <InventoryModal
                    character={character}
                    onClose={noop}
                    onUseItem={noop}
                    onEquipItem={noop}
                    onSellClick={noop}
                    onDiscardClick={noop}
                    onToggleLock={noop}
                    onToggleFavorite={noop}
                    onAutoSell={noop}
                    onChangeModal={setView}
                    onUpdateCharacter={setCharacter}
                />
            )}
        </div>
    );
};

export default BagTester;
