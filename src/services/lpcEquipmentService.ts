/**
 * 장착 장비 → LPC 파츠 규칙.
 *
 * 아이템은 대부분 절차적으로 생성되므로 아이템마다 파츠를 연결하지 않고
 * "부위 × 무기 종류 × 희귀도" 규칙 + 아이템 이름 키워드로 파츠와 색을 고른다.
 * 파츠 ID는 assets/lpc/manifest.json 기준이며, 없는 ID는 합성 단계에서 조용히 무시된다.
 */
import type { Item, LpcAppearance, LpcEquipSlot, LpcPartSelection, WeaponType } from '../types';

export const LPC_EQUIP_SLOTS: { slot: LpcEquipSlot; label: string }[] = [
    { slot: 'weapon', label: '무기' },
    { slot: 'subWeapon', label: '보조무기·방패' },
    { slot: 'head', label: '머리 장비' },
    { slot: 'body', label: '몸 장비' },
    { slot: 'hand', label: '손 장비' },
    { slot: 'feet', label: '발 장비' },
];

// 희귀도 순서 (ItemRarity 값)
const RARITY_ORDER = ['노말', '마법', '레어', '에픽', '유니크', '전설', '신화'];
// 금속 파츠에 입힐 희귀도 색
const RARITY_METAL_COLOR = ['#8b8f96', '#6f93c9', '#c9a94a', '#9b6bd6', '#e08a3a', '#f2cf4a', '#d94b5c'];
const LEATHER_COLOR = '#6b4a2f';

const rarityTier = (item?: Item | null): number => {
    const idx = RARITY_ORDER.indexOf(String(item?.rarity || ''));
    return idx < 0 ? 0 : idx;
};

const byTier = <T,>(tier: number, table: T[]): T => table[Math.min(table.length - 1, Math.max(0, tier))];

const nameHas = (item: Item | null | undefined, words: string[]) => {
    const n = (item?.name || '').toLowerCase();
    return words.some(w => n.includes(w));
};

/** 무기 종류별 파츠 (희귀도 단계별). null이면 LPC에 맞는 걷기 파츠가 없어 표시하지 않음 */
const WEAPON_PARTS: Record<WeaponType, string[] | null> = {
    Sword: ['weapon_sword_arming', 'weapon_sword_longsword', 'weapon_sword_longsword', 'weapon_sword_saber', 'weapon_sword_saber', 'weapon_sword_glowsword'],
    SubSword: ['weapon_sword_dagger'],
    Spear: ['weapon_polearm_spear'],
    Heavy: ['weapon_polearm_halberd', 'weapon_polearm_halberd', 'weapon_polearm_scythe'],
    Blunt: ['weapon_blunt_mace', 'weapon_blunt_mace', 'weapon_blunt_flail'],
    Axe: ['weapon_blunt_waraxe'],
    Staff: ['weapon_magic_simple', 'weapon_magic_simple', 'weapon_magic_gnarled', 'weapon_magic_gnarled', 'weapon_magic_loop', 'weapon_magic_diamond'],
    Energy: ['weapon_sword_glowsword'],
    Crossbow: ['weapon_ranged_crossbow'],
    Thrown: ['weapon_sword_dagger'],
    // LPC에 걷기용 파츠가 없는 무기 종류
    Bow: null,
    Firearm: null,
    Knuckle: null,
    Grimoire: null,
    Orb: null,
    Shield: null,
};

const SHIELD_PARTS = ['shield_round', 'shield_kite', 'shield_kite', 'shield_crusader', 'shield_crusader', 'shield_spartan', 'shield_spartan'];
const HELMET_PARTS = [
    'hat_cap_leather',
    'hat_helmet_nasal',
    'hat_helmet_norman',
    'hat_helmet_barbuta',
    'hat_helmet_close',
    'hat_helmet_greathelm',
    'hat_helmet_horned',
];

const metal = (tier: number) => byTier(tier, RARITY_METAL_COLOR);

const weaponPart = (item: Item): LpcPartSelection | null => {
    const table = item.weaponType ? WEAPON_PARTS[item.weaponType] : null;
    if (!table) return null;
    return { partId: byTier(rarityTier(item), table) };
};

const headPart = (item: Item): LpcPartSelection => {
    const tier = rarityTier(item);
    if (nameHas(item, ['왕관', 'crown'])) return { partId: 'hat_formal_crown' };
    if (nameHas(item, ['티아라', 'tiara'])) return { partId: 'hat_formal_tiara' };
    if (nameHas(item, ['후드', '두건', 'hood'])) return { partId: 'hat_hood_cloth', color: LEATHER_COLOR };
    if (nameHas(item, ['마법사', '위저드', '마녀', 'wizard', '고깔'])) return { partId: tier >= 4 ? 'hat_magic_celestial' : 'hat_magic_wizard' };
    if (nameHas(item, ['모자', 'hat', '캡'])) return { partId: 'hat_cap_leather', color: LEATHER_COLOR };
    const id = byTier(tier, HELMET_PARTS);
    return { partId: id, color: id === 'hat_cap_leather' ? LEATHER_COLOR : metal(tier) };
};

const bodyParts = (item: Item): LpcPartSelection[] => {
    const tier = rarityTier(item);
    // 갑옷 키워드를 먼저 본다 ("갑옷"에 "옷"이 들어 있으므로 천 옷 판정보다 앞에 둔다)
    if (nameHas(item, ['판금', '플레이트', 'plate'])) {
        return [{ partId: 'torso_armour_plate', color: metal(tier) }, { partId: 'shoulders_legion', color: metal(tier) }];
    }
    if (nameHas(item, ['사슬', 'chain'])) return [{ partId: 'torso_chainmail', color: metal(tier) }];
    if (nameHas(item, ['가죽', 'leather'])) return [{ partId: 'torso_armour_leather', color: LEATHER_COLOR }];
    if (nameHas(item, ['로브', 'robe', '의복', '드레스', '튜닉', '셔츠'])) return []; // 천 옷 계열은 커스텀 상의를 그대로 보여 준다
    if (tier <= 1) return [{ partId: 'torso_armour_leather', color: LEATHER_COLOR }];
    if (tier <= 3) return [{ partId: 'torso_chainmail', color: metal(tier) }];
    return [{ partId: 'torso_armour_plate', color: metal(tier) }, { partId: 'shoulders_legion', color: metal(tier) }];
};

const handPart = (item: Item): LpcPartSelection => {
    const tier = rarityTier(item);
    if (nameHas(item, ['팔찌', '브레이서', 'bracer'])) return { partId: 'arms_bracers', color: metal(tier) };
    return { partId: tier >= 3 ? 'arms_armour' : 'arms_gloves', color: tier >= 3 ? metal(tier) : LEATHER_COLOR };
};

const feetPart = (item: Item): LpcPartSelection => {
    const tier = rarityTier(item);
    if (tier >= 3 || nameHas(item, ['판금', '철', '그리브', 'greave', 'plate'])) return { partId: 'feet_armour', color: metal(tier) };
    return { partId: 'feet_boots_rim', color: LEATHER_COLOR };
};

/** 장비 파츠가 덮어쓰는 커스텀 슬롯 */
const OVERRIDES: Record<LpcEquipSlot, string[]> = {
    weapon: ['weapon'],
    subWeapon: ['shield'],
    head: ['head_gear'],
    body: ['armor'],
    hand: ['hands'],
    feet: ['feet'],
};

/** 파츠 ID 접두어로 슬롯을 판정 (manifest 없이 동기적으로 판단하기 위함) */
const slotOfPartId = (id: string): string => {
    if (id.startsWith('weapon_') || id.startsWith('tool_')) return 'weapon';
    if (id.startsWith('shield_')) return 'shield';
    if (id.startsWith('hat_')) return 'head_gear';
    if (id.startsWith('torso_armour') || id === 'torso_chainmail' || id.startsWith('shoulders_')) return 'armor';
    if (id.startsWith('arms_')) return 'hands';
    if (id.startsWith('feet_')) return 'feet';
    return 'other';
};

type EquipmentLike = Partial<Record<string, Item | null | undefined>> | undefined | null;

/**
 * 커스텀 외형에 장착 장비 외형을 반영한 "실제로 그릴 외형"을 돌려준다.
 * - showEquipment[부위]가 false인 부위는 장비를 무시하고 커스텀 외형을 그대로 둔다
 * - 장비가 보이는 부위는 같은 슬롯의 커스텀 파츠를 장비 파츠로 바꾼다
 */
export const applyEquipmentToLpcAppearance = (appearance: LpcAppearance, equipment: EquipmentLike): LpcAppearance => {
    if (!equipment) return appearance;
    const visible = (slot: LpcEquipSlot) => appearance.showEquipment?.[slot] !== false;
    const added: LpcPartSelection[] = [];
    const replacedSlots = new Set<string>();

    const take = (slot: LpcEquipSlot, parts: (LpcPartSelection | null)[]) => {
        const valid = parts.filter((p): p is LpcPartSelection => !!p);
        if (valid.length === 0) return;
        OVERRIDES[slot].forEach(s => replacedSlots.add(s));
        added.push(...valid);
    };

    const weapon = equipment.weapon;
    const sub = equipment.subWeapon;
    if (weapon && visible('weapon')) take('weapon', [weaponPart(weapon)]);
    if (sub && visible('subWeapon')) {
        if (sub.weaponType === 'Shield' || nameHas(sub, ['방패', 'shield'])) {
            take('subWeapon', [{ partId: byTier(rarityTier(sub), SHIELD_PARTS) }]);
        } else if (!replacedSlots.has('weapon')) {
            // 주무기 외형이 없을 때만 보조무기를 손에 든 모습으로 보여 준다 (무기 레이어는 하나)
            const p = weaponPart(sub);
            if (p) {
                replacedSlots.add('weapon');
                added.push(p);
            }
        }
    }
    if (equipment.head && visible('head')) take('head', [headPart(equipment.head)]);
    if (equipment.body && visible('body')) take('body', bodyParts(equipment.body));
    if (equipment.hand && visible('hand')) take('hand', [handPart(equipment.hand)]);
    if (equipment.feet && visible('feet')) take('feet', [feetPart(equipment.feet)]);

    if (added.length === 0) return appearance;
    const kept = appearance.parts.filter(p => !replacedSlots.has(slotOfPartId(p.partId)));
    return { ...appearance, parts: [...kept, ...added] };
};
