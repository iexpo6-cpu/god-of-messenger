/**
 * 이미지 최적화와 소환 코드·대전 코드 생성/해석.
 * utils.ts에서 그대로 옮긴 코드다. 기존 import 경로(utils)는 utils.ts가 다시 내보내서 그대로 쓸 수 있다.
 */
import { Character, Skill, Companion, JobType, ClassTier, TRAINER_RANK_CONFIG, TrainerRank, Enemy, SkillType } from '../types';
import { compressDataSync, decompressDataSync } from './saveDataCompression';
import { getRequiredExp } from './levelAndGrowth';
import { getTierByLevel } from './npcGeneration';
import { generateDefaultVisualUrl } from './enemyGeneration';
import { calculateFinalStats } from './statCalculation';

/**
 * [NEW] 이미지 최적화 (리사이징 및 압축)
 * Firestore 1MB 제한을 고려하여 이미지를 최적화합니다.
 */
export const optimizeImage = async (dataUrl: string, maxWidth: number = 512, maxHeight: number = 512, quality: number = 0.8): Promise<string> => {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = "anonymous"; // CORS 이슈 방지
        img.src = dataUrl;
        img.onload = () => {
            const canvas = document.createElement('canvas');
            let width = img.width;
            let height = img.height;

            // 비율 유지하며 리사이징
            if (width > maxWidth || height > maxHeight) {
                const ratio = Math.min(maxWidth / width, maxHeight / height);
                width = width * ratio;
                height = height * ratio;
            }

            canvas.width = width;
            canvas.height = height;

            const ctx = canvas.getContext('2d');
            if (!ctx) {
                reject(new Error('Canvas context not available'));
                return;
            }

            ctx.drawImage(img, 0, 0, width, height);
            
            // WebP로 압축 (투명도 유지 및 고압축)
            const optimizedDataUrl = canvas.toDataURL('image/webp', quality);
            resolve(optimizedDataUrl);
        };
        img.onerror = (err) => reject(err);
    });
};

/**
 * [MODIFIED] 소환코드 생성 (영입용) - 무기 숙련도 및 전직 상세 기록 포함
 */
export const generateSummonCode = (character: Character, targetId: string): string => {
    try {
        let source: any;
        if (targetId === 'player') {
            source = character;
        } else {
            source = [...character.companions, ...(character.inactiveCompanions || [])].find(c => c.id === targetId);
        }

        if (!source) return "";

        const snapshot = {
            v: 3, // version up with all updated systems
            id: `summon_${Date.now()}_${Math.random().toString(36).substring(7)}`,
            n: source.name,
            l: source.level,
            a: source.age,
            g: source.gender,
            r: source.race,
            nt: source.nation,
            ap: source.appearance,
            ps: source.personality,
            ct: source.classType || "모험가",
            t: source.shinryokuType,
            // [NEW / ADDED COMPANION FIELDS]
            vis: source.visualUrl,
            hs: source.hairStyle,
            eq: source.equipment || {},
            ctac: source.currentTactics,
            tsf: source.tacticsSkillFocus,
            psn: source.preferredSkillName,
            thp: source.tacticsHpThreshold,
            tmp: source.tacticsMpThreshold,
            bp: source.battlePosition,
            br: source.battleRole,
            mm: source.mountedMonster || null,
            // 전직 상세 기록 보존
            c1n: source.firstClassName,
            c1d: source.firstClassDescription,
            c2n: source.secondClassName,
            c2d: source.secondClassDescription,
            cln: source.lastClassName,
            cld: source.lastClassDescription,
            cfn: source.finalClassName,
            cfd: source.finalClassDescription,
            // 무기 숙련도 보존
            wm: source.weaponMastery,
            s: source.stats,
            sk: source.skills.map((s: Skill) => ({
                n: s.name,
                t: s.type,
                ti: s.tier,
                lv: s.level,
                ml: s.maxLevel,
                cm: s.currentMastery,
                r: s.powerRatio,
                m: s.mpCost,
                f: s.effectFormula,
                tr: s.targetType,
                d: s.description,
                // [NEW / ADDED FIELDS]
                st: s.shinryokuType,
                b: s.isBondSkill,
                css: s.isCombatStyleSkill,
                cssrc: s.combatStyleSource,
                i: s.imageUrl || s.icon,
                il: s.illustrationUrl,
                vid: s.videoUrl,
                vt: s.vfxTheme,
                vc: s.vfxColor,
                vs: s.vfxShape,
                buff: s.buffType,
                ail: s.statusEffects,
                iss: s.isSummonSkill,
                sd: s.summonData,
                fa: s.frameAnimation
            })),
            // [NEW] 새로운 전투 계열 및 시스템 추가 데이터
            cs: source.combatStyle,
            tcs: source.targetCombatStyle,
            csp: source.combatStyleProgress,
            rp: source.roleProficiency,
            mr: source.mercenaryRank,
            rep: source.reputation,
            inf: source.infamy,
            bsr: source.blacksmithRank,
            bsm: source.blacksmithMastery,
            trr: source.trainerRank,
            trb: source.trainerBranch,
            trl: source.trainerLevel,
            tre: source.trainerExp,
            prof: source.professions,
            at: source.availableTitles,
            et: source.equippedTitleId
        };
        return compressDataSync(snapshot);
    } catch (e) {
        console.error("Summon code generation failed", e);
        return "";
    }
};

/**
 * [MODIFIED] 소환코드 해석 (영입용) - 무기 숙련도 및 전직 상세 기록 복구 (압축/구형 호환)
 */
export const parseSummonCode = (code: string): { companion: Companion, id: string } => {
    try {
        const data = decompressDataSync(code);
        
        const level = data.l || 1;
        
        const companion: Companion = {
            id: `summoned_${Date.now()}_${Math.floor(Math.random()*1000)}`,
            name: data.n,
            age: data.a,
            gender: data.g,
            race: data.r,
            nation: data.nt,
            appearance: data.ap,
            personality: data.ps,
            classType: data.ct,
            job: JobType.UNEMPLOYED,
            level: level,
            currentExp: 0,
            maxExp: getRequiredExp(level),
            statPoints: 0,
            classTier: getTierByLevel(level),
            shinryokuType: data.t,
            // 전직 상세 기록 복구
            firstClassName: data.c1n,
            firstClassDescription: data.c1d,
            secondClassName: data.c2n,
            secondClassDescription: data.c2d,
            lastClassName: data.cln,
            lastClassDescription: data.cld,
            finalClassName: data.cfn,
            finalClassDescription: data.cfd,
            // 무기 숙련도 복구
            weaponMastery: data.wm || {},
            stats: data.s,
            skills: data.sk.map((s: any) => ({
                name: s.n,
                type: s.t,
                tier: s.ti || ClassTier.FIRST,
                level: s.lv || 1,
                maxLevel: s.ml || 10,
                currentMastery: s.cm || 0,
                powerRatio: s.r,
                mpCost: s.m,
                effectFormula: s.f,
                targetType: s.tr,
                description: s.d,
                // [NEW / ADDED FIELDS RESTORATION]
                shinryokuType: s.st,
                isBondSkill: s.b,
                isCombatStyleSkill: s.css,
                combatStyleSource: s.cssrc,
                imageUrl: s.i,
                icon: s.i,
                illustrationUrl: s.il,
                videoUrl: s.vid,
                vfxTheme: s.vt,
                vfxColor: s.vc,
                vfxShape: s.vs,
                buffType: s.buff,
                statusEffects: s.ail,
                isSummonSkill: s.iss,
                summonData: s.sd,
                frameAnimation: s.fa
            })),
            equipment: data.eq || {},
            inventory: [],
            affection: 30,
            loyalty: 30,
            isTemporary: false,
            // [NEW] 새로운 시스템 복구
            visualUrl: data.vis || (typeof generateDefaultVisualUrl === 'function' ? generateDefaultVisualUrl(data.n || '차원영입자', '제국', '인간', data.g || '남') : undefined),
            hairStyle: data.hs,
            currentTactics: data.ctac,
            tacticsSkillFocus: data.tsf,
            preferredSkillName: data.psn,
            tacticsHpThreshold: data.thp,
            tacticsMpThreshold: data.tmp,
            battlePosition: data.bp,
            battleRole: data.br,
            mountedMonster: data.mm || undefined,
            combatStyle: data.cs,
            targetCombatStyle: data.tcs,
            combatStyleProgress: data.csp || {},
            roleProficiency: data.rp || {},
            mercenaryRank: data.mr,
            reputation: data.rep || 0,
            infamy: data.inf || 0,
            blacksmithRank: data.bsr,
            blacksmithMastery: data.bsm || 0,
            trainerRank: data.trr,
            trainerBranch: data.trb,
            trainerLevel: data.trl || (data.trr && TRAINER_RANK_CONFIG[data.trr as TrainerRank]?.reqLevel) || 1,
            trainerExp: data.tre || 0,
            professions: data.prof || {},
            availableTitles: data.at || [],
            equippedTitleId: data.et
        };

        return { companion, id: data.id || `unknown_${Date.now()}` };
    } catch (e) {
        throw new Error("유효하지 않은 소환코드입니다.");
    }
};
/**
 * [NEW] 배틀코드용 데이터 추출 및 직렬화 (탈것, 장비, 최종스탯, 스킬 이펙트, 컷신 비디오, 일러스트, VFX 포함)
 */
export const generateBattleCode = (character: Character): string => {
    try {
        const playerFinal = calculateFinalStats(character).finalStats;
        const playerMount = character.mountedMonster || (character.mountedMonsterId ? (character.companions.find(c => c.id === character.mountedMonsterId) || character.base?.capturedMonsters?.find((m: any) => m.id === character.mountedMonsterId)) : undefined);

        const snapshot = {
            ver: 3, // version up with mount & equip & full stats
            id: `battle_${Date.now()}_${Math.random().toString(36).substring(7)}`, // 고유 ID
            n: character.name,
            l: character.level,
            t: character.shinryokuType,
            j: character.job,
            g: character.gender,
            vis: character.visualUrl,
            cs: character.combatStyle,
            s: playerFinal, // 장비, 탈것, 칭호, 신성력 등 완제품 최종 스탯
            eq: character.equipment || {}, // 장비 및 신화 옵션
            mm: playerMount ? {
                n: playerMount.name,
                l: playerMount.level,
                vis: playerMount.visualUrl,
                s: playerMount.stats,
                t: playerMount.shinryokuType
            } : null,
            sk: (character.skills || []).map(s => ({
                n: s.name,
                t: s.type,
                ti: s.tier,
                r: s.powerRatio,
                m: s.mpCost,
                f: s.effectFormula,
                tr: s.targetType,
                d: s.description,
                i: s.imageUrl || s.icon,
                il: s.illustrationUrl,
                vid: s.videoUrl,
                vt: s.vfxTheme,
                vc: s.vfxColor,
                b: s.isBondSkill,
                buff: s.buffType,
                ail: s.statusEffects,
                // [NEW / ADDED FIELDS]
                st: s.shinryokuType,
                vs: s.vfxShape,
                css: s.isCombatStyleSkill,
                cssrc: s.combatStyleSource,
                iss: s.isSummonSkill,
                sd: s.summonData,
                fa: s.frameAnimation
            })),
            p: (character.companions || []).filter(c => !c.isDead && !c.name.includes('[수호수]')).map(c => {
                const compFinal = calculateFinalStats(c).finalStats;
                const compMount = c.mountedMonster;
                return {
                    n: c.name,
                    l: c.level,
                    t: c.shinryokuType,
                    j: c.job,
                    g: c.gender,
                    vis: c.visualUrl,
                    cs: c.combatStyle,
                    s: compFinal,
                    eq: c.equipment || {},
                    mm: compMount ? { n: compMount.name, l: compMount.level, vis: compMount.visualUrl, s: compMount.stats, t: compMount.shinryokuType } : null,
                    sk: (c.skills || []).map(sk => ({
                        n: sk.name,
                        t: sk.type,
                        ti: sk.tier,
                        r: sk.powerRatio,
                        m: sk.mpCost,
                        f: sk.effectFormula,
                        tr: sk.targetType,
                        d: sk.description,
                        i: sk.imageUrl || sk.icon,
                        il: sk.illustrationUrl,
                        vid: sk.videoUrl,
                        vt: sk.vfxTheme,
                        vc: sk.vfxColor,
                        b: sk.isBondSkill,
                        buff: sk.buffType,
                        ail: sk.statusEffects,
                        // [NEW / ADDED FIELDS]
                        st: sk.shinryokuType,
                        vs: sk.vfxShape,
                        css: sk.isCombatStyleSkill,
                        cssrc: sk.combatStyleSource,
                        iss: sk.isSummonSkill,
                        sd: sk.summonData,
                        fa: sk.frameAnimation
                    }))
                };
            })
        };
        return compressDataSync(snapshot);
    } catch (e) {
        console.error("Battle code generation failed", e);
        return "";
    }
};

/**
 * [NEW] 배틀코드를 Enemy 배열로 변환 - 탈것, 장비 효과, 스킬 효과, 패시브 분리 및 VFX 완벽 복원 (압축/구형 호환)
 */
export const parseBattleCode = (code: string): { enemies: Enemy[], id: string } => {
    try {
        const data = decompressDataSync(code);
        const enemies: Enemy[] = [];

        // 1. 플레이어 캐릭터를 보스로 변환
        const bossVisual = data.vis || data.v || data.visualUrl || generateDefaultVisualUrl(data.n || '차원도전자', '제국', '인간', data.g || '남');
        
        // 스킬 분류 (패시브 스킬 분리 & 액티브 스킬 복원)
        const allBossSkills = data.sk || [];
        const passiveSkills: Skill[] = [];
        const activeSkills: Skill[] = [];

        allBossSkills.forEach((s: any) => {
            const skillObj: Skill = {
                id: `pvp_skill_${s.n}`,
                name: s.n,
                type: s.t || SkillType.PHYSICAL,
                tier: s.ti || ClassTier.FINAL,
                powerRatio: s.r !== undefined ? s.r : (s.t === SkillType.BUFF ? 0 : 1.5),
                mpCost: s.m || 0,
                effectFormula: s.f || (s.t === SkillType.BUFF ? 'BUFF:ATK_UP' : '1.0 * ATK'),
                targetType: s.tr || (s.t === SkillType.BUFF ? 'self' : 'single'),
                level: 10,
                maxLevel: 10,
                currentMastery: 100,
                description: s.d || "차원 도전자로부터 전승된 고유 기술",
                imageUrl: s.i,
                icon: s.i,
                illustrationUrl: s.il,
                videoUrl: s.vid || s.vu,
                vfxTheme: s.vt,
                vfxColor: s.vc,
                isBondSkill: s.b,
                buffType: s.buff,
                statusEffects: s.ail,
                // [NEW / ADDED FIELDS RESTORATION]
                shinryokuType: s.st,
                vfxShape: s.vs,
                isCombatStyleSkill: s.css,
                combatStyleSource: s.cssrc,
                isSummonSkill: s.iss,
                summonData: s.sd,
                frameAnimation: s.fa
            };

            if (s.t === SkillType.PASSIVE || s.type === SkillType.PASSIVE) {
                passiveSkills.push(skillObj);
            } else {
                activeSkills.push(skillObj);
            }
        });

        const bossStats = { ...(data.s || {}) };
        const bossHp = bossStats.maxHp || bossStats.hp || 1000;
        bossStats.maxHp = bossHp;
        bossStats.hp = bossHp;

        // 패시브 스킬 효과 사전 반영 (스탯 보너스)
        passiveSkills.forEach(ps => {
            if (ps.effectFormula?.includes('ATK') || ps.name.includes('공격') || ps.name.includes('근력')) {
                bossStats.atk = Math.round((bossStats.atk || 50) * 1.15);
            }
            if (ps.effectFormula?.includes('DEF') || ps.name.includes('방어') || ps.name.includes('체력')) {
                bossStats.def = Math.round((bossStats.def || 50) * 1.15);
                bossStats.maxHp = Math.round(bossStats.maxHp * 1.1);
                bossStats.hp = bossStats.maxHp;
            }
        });

        const bossName = data.mm ? `[PVP] ${data.n} (탑승: ${data.mm.n})` : `[PVP] ${data.n}`;

        enemies.push({
            id: `pvp_boss_${Date.now()}`,
            name: bossName,
            level: data.l,
            hp: bossStats.maxHp,
            maxHp: bossStats.maxHp,
            stats: bossStats,
            shinryokuType: data.t || '무기강화계',
            statusEffects: [],
            isBoss: true,
            job: data.j,
            gender: data.g,
            combatStyle: data.cs,
            visualUrl: bossVisual,
            equipment: data.eq || {},
            passiveSkills: passiveSkills,
            description: `Lv.${data.l} ${data.t || '능력자'} (${data.j || '도전자'}).${data.mm ? ` 탈것 [${data.mm.n}]에 탑승한 상태입니다.` : ''}`,
            skills: activeSkills // 패시브 스킬이 배제된 액티브/버프 스킬만 등록
        });

        // 1-1. 탈것이 있는 경우 탈것을 보스의 소환수로 파티에 참전
        if (data.mm) {
            enemies.push({
                id: `pvp_mount_${Date.now()}`,
                name: `[탑승수] ${data.mm.n}`,
                level: data.mm.l || data.l,
                hp: data.mm.s?.maxHp || 1200,
                maxHp: data.mm.s?.maxHp || 1200,
                stats: { ...(data.mm.s || {}), maxHp: data.mm.s?.maxHp || 1200, hp: data.mm.s?.maxHp || 1200 },
                shinryokuType: data.mm.t || data.t || '야수계',
                statusEffects: [],
                visualUrl: data.mm.vis || 'https://images.unsplash.com/photo-1579783902614-a3fb3927b675?auto=format&fit=crop&q=80&w=400',
                description: `${data.n}의 전용 탑승 몬스터입니다.`,
                skills: [{
                    id: `mount_atk_${Date.now()}`,
                    name: '맹렬한 돌진',
                    type: SkillType.PHYSICAL,
                    tier: ClassTier.SECOND,
                    powerRatio: 1.3,
                    mpCost: 0,
                    effectFormula: '1.2 * ATK',
                    targetType: 'single',
                    level: 5,
                    maxLevel: 10,
                    currentMastery: 50,
                    description: '전방으로 돌진하여 강한 타격을 입힙니다.'
                }]
            });
        }

        // 2. 동료들을 정예병으로 변환
        (data.p || []).forEach((c: any) => {
            const compVisual = c.vis || c.v || c.visualUrl || generateDefaultVisualUrl(c.n || '동료', '제국', '인간', c.g || '남');
            
            const compPassiveSkills: Skill[] = [];
            const compActiveSkills: Skill[] = [];

            (c.sk || []).forEach((sk: any) => {
                const skillObj: Skill = {
                    id: `pvp_comp_skill_${sk.n}`,
                    name: sk.n,
                    type: sk.t || SkillType.PHYSICAL,
                    tier: sk.ti || ClassTier.SECOND,
                    powerRatio: sk.r !== undefined ? sk.r : (sk.t === SkillType.BUFF ? 0 : 1.2),
                    mpCost: sk.m || 0,
                    effectFormula: sk.f || (sk.t === SkillType.BUFF ? 'BUFF:ATK_UP' : '1.0 * ATK'),
                    targetType: sk.tr || (sk.t === SkillType.BUFF ? 'self' : 'single'),
                    level: 5,
                    maxLevel: 10,
                    currentMastery: 50,
                    description: sk.d || "차원 동료의 지원 기술",
                    imageUrl: sk.i,
                    icon: sk.i,
                    illustrationUrl: sk.il,
                    videoUrl: sk.vid || sk.vu,
                    vfxTheme: sk.vt,
                    vfxColor: sk.vc,
                    isBondSkill: sk.b,
                    buffType: sk.buff,
                    statusEffects: sk.ail,
                    // [NEW / ADDED FIELDS RESTORATION]
                    shinryokuType: sk.st,
                    vfxShape: sk.vs,
                    isCombatStyleSkill: sk.css,
                    combatStyleSource: sk.cssrc,
                    isSummonSkill: sk.iss,
                    summonData: sk.sd,
                    frameAnimation: sk.fa
                };

                if (sk.t === SkillType.PASSIVE || sk.type === SkillType.PASSIVE) {
                    compPassiveSkills.push(skillObj);
                } else {
                    compActiveSkills.push(skillObj);
                }
            });

            const compStats = { ...(c.s || {}) };
            const compHp = compStats.maxHp || compStats.hp || 800;
            compStats.maxHp = compHp;
            compStats.hp = compHp;

            enemies.push({
                id: `pvp_comp_${c.n}_${Date.now()}`,
                name: `${c.n}`,
                level: c.l,
                hp: compStats.maxHp,
                maxHp: compStats.maxHp,
                stats: compStats,
                shinryokuType: c.t || '화염계',
                statusEffects: [],
                job: c.j,
                gender: c.g,
                combatStyle: c.cs,
                visualUrl: compVisual,
                equipment: c.eq || {},
                passiveSkills: compPassiveSkills,
                description: `${data.n}의 호위 동료 (${c.j || '호위무사'})입니다.`,
                skills: compActiveSkills // 패시브 제외 액티브/버프 스킬만 포함
            });
        });

        return { enemies, id: data.id || `unknown_${Date.now()}` };
    } catch (e) {
        console.error("Invalid battle code", e);
        throw new Error("유효하지 않은 배틀코드입니다.");
    }
};
