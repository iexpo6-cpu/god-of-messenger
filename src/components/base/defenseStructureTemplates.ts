/**
 * 기지 방어 시설에 지을 수 있는 방어 구조물 목록.
 * BaseModal.tsx와 시설 화면(defensePanel.tsx)이 함께 쓰려고 BaseModal.tsx에서 그대로 옮겼다.
 */
export const DEFENSE_STRUCTURE_TEMPLATES = [
  {
    key: 'wooden_barricade',
    name: '목재 바리케이드',
    desc: '임시로 목재를 덧대어 적의 전진을 지연시키는 기본적인 방어 시설입니다.',
    defense: 150,
    cost: { gold: 0, wood: 50, stone: 10, iron: 0, manaCrystal: 0 }
  },
  {
    key: 'stone_wall',
    name: '석조 방벽',
    desc: '단단한 석재와 철보강재로 이루어져 적들의 강력한 물리 공격을 차단합니다.',
    defense: 300,
    cost: { gold: 0, wood: 30, stone: 120, iron: 20, manaCrystal: 0 }
  },
  {
    key: 'steel_spike_trap',
    name: '강철 가시 함정',
    desc: '지면에 예리한 강철 가시들을 촘촘히 심어 침입자들에게 치명적인 피해를 줍니다.',
    defense: 500,
    cost: { gold: 0, wood: 40, stone: 20, iron: 80, manaCrystal: 0 }
  },
  {
    key: 'mana_shield_generator',
    name: '마력 보호막 장치',
    desc: '고농축 마정석의 힘을 활성화해 기지 전역에 장벽 형태의 에너지막을 펼칩니다.',
    defense: 1000,
    cost: { gold: 0, wood: 50, stone: 50, iron: 50, manaCrystal: 30 }
  },
  {
    key: 'fortress_great_turret',
    name: '요새화 대포탑',
    desc: '수많은 철재와 마력을 융합한 자주식 포탄으로, 접근하는 적들을 원거리에서 포격합니다.',
    defense: 2000,
    cost: { gold: 2000, wood: 100, stone: 300, iron: 150, manaCrystal: 50 }
  }
];
