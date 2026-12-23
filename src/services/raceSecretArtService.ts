/**
 * 엘프·수인 비기 전수: 어떤 비기가 있고, 누가 배울 수 있고, 배우면 무엇이 바뀌는가.
 * 종족 도시 창(ElfCityModal·BeastCityModal)과 비기 전당 화면(RaceSecretArtHallCanvas)이 함께 쓴다.
 */
import { Character, Companion, ClassTier, SkillType } from '../types';

export type SecretArtKind = 'elf' | 'beast';

/** 비기 한 가지를 전수받는 데 드는 마정석 */
export const SECRET_ART_MANA_COST = 100;

export interface SecretArt {
    name: string;
    /** 목록에 보이는 설명 */
    desc: string;
    /** 필요한 종족 평판 */
    req: number;
    /** 기술 설명 문구 */
    effectText: string;
    effectFormula: string;
}

interface SecretArtConfig {
    raceLabel: string;
    repField: 'elfReputation' | 'beastReputation';
    /** 배울 수 있는 신력 계통 */
    shinryoku: string[];
    shinryokuLabel: string;
    logPrefix: string;
    arts: SecretArt[];
}

const CONFIG: Record<SecretArtKind, SecretArtConfig> = {
    elf: {
        raceLabel: '엘프', repField: 'elfReputation', shinryoku: ['초화계'], shinryokuLabel: '초화계', logPrefix: '엘프 비기',
        arts: [
            { name: '자연의 공명', desc: '영구적으로 제어력 10% 상승', req: 50, effectText: '제어력 +10% 상승', effectFormula: 'PASSIVE: [CTRL] +10% (+0.1% per Lv)' },
            { name: '생명의 숨결', desc: '턴마다 최대 체력 1% 추가 재생', req: 80, effectText: '매턴 HP 1% 추가 재생', effectFormula: 'PASSIVE: [HP_REGEN] +1% (+0.1% per Lv)' }
        ]
    },
    beast: {
        raceLabel: '수인', repField: 'beastReputation', shinryoku: ['신체강화계', '무기강화계'], shinryokuLabel: '신체강화계 혹은 무기강화계', logPrefix: '수인 비기',
        arts: [
            { name: '맹수의 위압', desc: '영구적으로 힘 5% 상승', req: 100, effectText: '힘 5% 상승', effectFormula: 'PASSIVE: [STR] +5% (+0.1% per Lv)' },
            { name: '야성의 감각', desc: '영구적으로 치명타 확률 5% 상승', req: 80, effectText: '치명타 확률 5% 상승', effectFormula: 'PASSIVE: [CritChance] +5% (+0.1% per Lv)' }
        ]
    }
};

export const getSecretArts = (kind: SecretArtKind): SecretArt[] => CONFIG[kind].arts;
export const getSecretArtRaceLabel = (kind: SecretArtKind): string => CONFIG[kind].raceLabel;
export const getSecretArtShinryokuLabel = (kind: SecretArtKind): string => CONFIG[kind].shinryokuLabel;
export const getSecretArtRep = (character: Character, kind: SecretArtKind): number => character[CONFIG[kind].repField] || 0;
export const getSecretArtMana = (character: Character): number => character.base?.resources.manaCrystal || 0;

export interface SecretArtTarget {
    id: string; // 'player' 또는 동료 id
    name: string;
    level: number;
    shinryokuType?: string;
    /** 이 비기를 이미 가지고 있는가 */
    has: boolean;
}

/** 이 비기를 배울 수 있는 일행 (신력 계통이 맞는 사람만) */
export const getSecretArtTargets = (character: Character, kind: SecretArtKind, art: SecretArt): SecretArtTarget[] => {
    const ok = (type?: string) => !!type && CONFIG[kind].shinryoku.includes(type);
    const out: SecretArtTarget[] = [];
    if (ok(character.shinryokuType)) {
        out.push({ id: 'player', name: `${character.name} (나)`, level: character.level, shinryokuType: character.shinryokuType, has: !!character.skills?.some(s => s.name === art.name) });
    }
    character.companions.filter(c => ok(c.shinryokuType)).forEach(c =>
        out.push({ id: c.id, name: c.name, level: c.level, shinryokuType: c.shinryokuType, has: !!c.skills?.some(s => s.name === art.name) })
    );
    return out;
};

export type SecretArtResult =
    | { ok: true; character: Character; targetName: string; target: Companion | null; logMsg: string }
    | { ok: false; reason: 'rep' | 'mana' | 'target' | 'has'; message: string };

/** 비기 전수: 마정석을 쓰고 대상에게 패시브 기술을 하나 붙인다 */
export const teachSecretArt = (character: Character, kind: SecretArtKind, art: SecretArt, targetId: string): SecretArtResult => {
    const cfg = CONFIG[kind];
    if (getSecretArtRep(character, kind) < art.req) return { ok: false, reason: 'rep', message: `${cfg.raceLabel} 평판 ${art.req} 이상이 필요합니다.` };
    if (getSecretArtMana(character) < SECRET_ART_MANA_COST) return { ok: false, reason: 'mana', message: `마정석이 부족합니다. (${SECRET_ART_MANA_COST}개 필요)` };
    const targets = getSecretArtTargets(character, kind, art);
    const target = targets.find(t => t.id === targetId);
    if (!target) return { ok: false, reason: 'target', message: `전수받을 '${cfg.shinryokuLabel}' 능력자가 일행에 없습니다.` };
    if (target.has) return { ok: false, reason: 'has', message: `${target.name}은(는) 이미 해당 기술을 보유하고 있습니다.` };

    const skill: any = {
        name: art.name, type: SkillType.PASSIVE, tier: ClassTier.NONE,
        description: `[${cfg.logPrefix}] ${art.effectText}.`,
        effectFormula: art.effectFormula,
        level: 1, maxLevel: 10, currentMastery: 0
    };
    const base = character.base
        ? { ...character.base, resources: { ...character.base.resources, manaCrystal: character.base.resources.manaCrystal - SECRET_ART_MANA_COST } }
        : character.base;
    let next: Character = { ...character, base };
    let companion: Companion | null = null;
    if (targetId === 'player') {
        next = { ...next, skills: [...(character.skills || []), skill] };
    } else {
        next = {
            ...next,
            companions: character.companions.map(c => {
                if (c.id !== targetId) return c;
                companion = { ...c, skills: [...(c.skills || []), skill] };
                return companion;
            })
        };
    }
    return { ok: true, character: next, targetName: targetId === 'player' ? character.name : target.name, target: companion, logMsg: `[${cfg.logPrefix}] ${target.name}에게 '${art.name}' 기술을 전수했습니다.` };
};
