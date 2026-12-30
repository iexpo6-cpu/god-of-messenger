/**
 * 가방 화면 시험 (개발 전용): ?tester=bag — 지금 모습, ?tester=bag&skin=1 — 틀·버튼 시안
 */
import React, { useState } from 'react';
import { InventoryModal } from '../components/InventoryModal';
import { INITIAL_CHARACTER } from '../constants';
import { Character, Item, ItemRarity } from '../types';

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

const BagTester: React.FC = () => {
    const [character, setCharacter] = useState<Character>(() => ({ ...(INITIAL_CHARACTER as Character), name: '테스터', money: 12500, inventory: bag }));
    const skin = new URLSearchParams(window.location.search).has('skin');
    document.documentElement.classList.toggle('ui-skin', skin);
    const noop = () => { };
    return (
        <div className="w-screen h-screen bg-[#070b16]">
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
                onChangeModal={noop}
                onUpdateCharacter={setCharacter}
            />
        </div>
    );
};

export default BagTester;
