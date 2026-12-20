/**
 * 2.5D 동작 띠(assets/visuals/monster_motion/<id>.webp)를 만들어 둔 NPC.
 * 스프라이트 주소는 도트 시트 그대로 두고, 그릴 때만 띠로 바꾼다. 띠 속 인물은 빈손이라 장착 무기는 게임이 얹는다
 */
const NPC_LOOKS: Record<string, string> = {
    npc_soldier_asia: 'NPC0001',
    npc_soldier_europe: 'NPC0002',
    npc_soldier_magye: 'NPC0003',
    npc_soldier_modern: 'NPC0004',
    npc_civil_merchant: 'NPC0005',
    npc_civil_smith: 'NPC0006'
};

/** 스프라이트 주소가 2.5D 띠가 있는 NPC의 도트 시트면 띠 id */
export const npcLookOf = (url?: string): string | undefined =>
    NPC_LOOKS[url?.match(/assets\/visuals\/sprites\/(\w+)\.png$/)?.[1] ?? ''];
