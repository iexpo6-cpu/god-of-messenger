import { Bg3BossBar, Bg3MetalStyle, Bg3PortraitRing } from './Bg3Hud';
import { drawPoolLife, drawRain, drawRisers, riseColorOf, weatherOf, wetMood, type Bg3Weather } from './bg3Living';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { bossKindOf, bossMaxPhase, bossPhaseInfo, buildBossTelegraphs, clampBossHp, drawTelegraph, isInTelegraph, raiseBossPhase, TELEGRAPH_COLOR, telegraphBlasts, telegraphLabelAt } from '../../services/bg3BossPhase';
import { drawBossPhaseScars, makeBossPhaseScar, playBossPhaseSound, type Bg3PhaseScar } from '../../services/bg3PhaseFx';
import { bossFormsSeen } from '../../services/bossFormSeen';
import CutsceneYouTube from '../CutsceneYouTube';
import Bg3TutorialOverlay, { clearBg3Tutorial, isBg3TutorialReserved } from './Bg3TutorialOverlay';
import { bgmManager } from '../../services/bgmManager';
import { Character, ClassTier, Companion, Enemy, JobType, Skill, SkillType } from '../../types';
import { SHINRYOKU_AFFINITY } from '../../constants';
import {
    absorbBg3ShieldAndMana,
    ARENA_H,
    ARENA_W,
    Bg3ArenaTheme,
    Bg3ArenaTier,
    Bg3BossTelegraph,
    Bg3Obstacle,
    Bg3SkillTargeting,
    Bg3SurfacePool,
    Bg3Unit,
    buildBg3AllyUnits,
    buildBg3EnemyUnits,
    reinforceWarEnemies,
    WAR_MAX_COMPANIONS,
    buildBg3Initiative,
    calculateBg3Damage,
    createBg3SummonUnits,
    createBg3SurfaceFromSkill,
    distPx,
    extractStatusEffectsFromSkill,
    hasBg3LineOfSight,
    planBg3Move,
    isBg3SegmentWalkable,
    truncateBg3Path,
    generateBg3Arena,
    getBg3SharedAllyGroup,
    getBg3SkillTargeting,
    isPointInConeZone,
    isPointInSquareZone,
    isPointWalkable,
    metersToPx,
    PX_PER_METER,
    pxToMeters,
    resolveBg3Shove
} from '../../services/bg3ArenaEngine';
import {
    getCachedCityAssetImage,
    getPropAssetUrl,
    getTerrainTileUrl,
    loadCityAssetImage
} from '../../services/cityAssetManifest';
import {
    DIRECTION_ROW_MAP,
    drawFallbackChibiSprite,
    getCachedRpgSpriteImage,
    loadRpgSpriteImage,
    SpriteDirection
} from '../../services/rpgSpriteManifest';
import { getCityBackgroundImage } from '../../services/cityBackgroundManifest';
import { getCachedMonsterSprite, loadTransparentMonsterSprite } from '../../services/monsterCutoutCache';
import { getRegisteredSkillImage } from '../../services/visualManager';
import { getSkillIconComponent } from '../../services/rpgIconService';
import { formatCompactKorean, calculateDamage, generateLoot } from '../../utils';
import {
    applyShinryokuBreakHit,
    getAllyMaxBreakGauge,
    getEnemyMaxBreakGauge,
    isShinryokuWeaknessHit,
    isUnitShinryokuBroken,
    recoverAllyBreakGauge
} from '../../services/shinryokuBreakService';
import { checkSkillParticipantsMp } from '../../services/BondSkillService';
import { MESSENGER_VIDEOS, MESSENGER_VIDEO_DURATIONS, BOSS_ENTRANCE_VIDEOS, bossVideoNameOf } from '../../messengerVideoData';
import { CombatVFXOverlay, combatVfxBus, preloadSkillFrameAnimations, planFrameEffectTiming, getFrameAnimDurationMs, planImpactDelayMs } from '../CombatVFX';
import { isCombined, isCombinedAtCaster, planHitDelayMs } from '../../services/skillPerformance';
import { drawAura, drawCustomAura, getAuraImage, resolveAura } from '../../services/auraService';
import { drawCustomHitFx, type CustomHitFx } from '../../services/customFx';
import { battlePixelRatio, textWidth, cachedLayer, drawGlow, drawGlowImage, drawLabel, filteredImage } from './canvasCache';
import { isLowSpec, perfStart } from '../../services/perfMode';
import { getStageArt as getFxImage } from '../../utils/stageCanvasKit';
import { isUploadedSprite, drawRestWeapon, restHandOf, drawHandWeapon, attachMeleeFx, drawHeldWeapon, heldMotionOf, ARMED_ATTACK_MS, castMotionMs, drawWeaponFx, facingOf, isRangedWeaponFx, isWeaponFxOff,loadWeaponFx, weaponFxKind, weaponGradeOf, type WeaponFx, type WeaponSwing, enemyWeaponFxKind } from '../../services/weaponFxService';
import { armedArtOf, drawArmed } from '../../services/armedSprites';
import { applyUnitMotion, poseFrameOf, type AttackMotion } from '../../services/unitMotion';
import { getStageArt } from '../../utils/stageCanvasKit';
import { getLpcActionPose, lpcAttackHasWeapon, lpcHasWeapon } from '../../services/lpcCompositeService';
import { bossBaseSize } from '../../services/bossSizes';
import { getMonsterArt, monsterSheetUrl, monsterFrameOf, monsterScale, monsterLookSheetUrl, MONSTER_SHEET_FRAMES } from '../../services/monsterSheets';
import { bossSheetOf, bossFormSheetOf, bossFormArtOf, bossFrame, applyBossMotion, preloadBossSheet } from '../../services/bossSheets';
import { drawBossAura, drawAttackFx, drawHitFx } from '../../services/monsterFx';
import { handOf } from '../../services/handAnchor';
import { drawStatusIcon, statusIconIndex } from '../../services/statusIconService';
import { drawTierFx, tierFxOf, type TierFx } from '../../services/tierFxService';
import { pushHitParticles, stepAndDrawParticle, drawHitSlash, drawHitShockwave, drawImpactFlash, drawCritVignette, knockbackFactor, type HitParticleKind, type ImpactFlash, drawFloatText, inferFloatKind, type FloatKind, elementFxKindOf, makeElementFx, pushElementParticles, drawElementFx, type ElementFx, pushDissolveParticles, drawBattleEndBand } from './bg3HitFx';
import { SkillSelector } from '../combat/SkillSelector';
import { ItemSelectionModal } from '../combat/ItemSelectionModal';
import { CombatQuickSlots } from '../combat/CombatQuickSlots';
import { CombatShortcutKeybindModal } from '../CombatShortcutKeybindModal';
import { loadCombatKeybinds, formatKeyDisplay, useCombatKeybindHandler } from '../../services/combatKeybindService';
import {
    applyBg3CombatStartPassives,
    applyBg3ConsumableItem,
    applyBg3DamageWithShieldAndRevival,
    applyBg3PostAttackHooks,
    applyBg3SkillBuffs,
    applyBg3SkillDebuffs,
    getBg3UnitDetailedStats,
    getEchoAftershockDamage,
    getFocusFusionDamageMultiplier,
    isBg3ResurrectionSkill,
    processBg3TurnStart,
    syncUnitFromSourceEntity
} from '../../services/bg3CombatSyncBridge';
import {
    BG3_AIM_COLORS,
    Bg3AimPreview,
    computeBg3AimPreview,
    findBg3AttackApproach,
    drawAimPill,
    drawAimTargetArrow,
    drawAimTargetRing,
    getBg3MoveStopPoint,
    getBg3UnitHeadTopY,
    JUMP_RANGE_METERS,
    getBg3JumpReach,
    SHOVE_RANGE_METERS
} from './bg3AimPreview';
import { getBg3AiSmartness, planBg3AiAction } from '../../services/bg3AiPlanner';
import {
    buildTournamentCrowdCast,
    buildTournamentTopSeats,
    drawCrowd,
    drawTournamentTopBackdrop,
    getArenaDecks,
    getTournamentTopRect,
    resolveTournamentOpponentSprite
} from '../../utils/tournamentArenaView';
import { BG3_SURFACE_INFO, Bg3SurfaceOp, applyBg3SurfaceOps, getBg3SurfaceTurnEffect } from '../../services/bg3ElementCombos';
import { drawWithDash, playDashFx } from '../../services/canvasDash';
import { canTeleportAttack } from '../../services/skillZoneService';
import { BODY_SCALE, drawSlimBar, enterStand, FOOT, FX_LIFT, loadTiltAngle, MONSTER_SCALE, PROP_SCALE, saveTiltAngle, standAt, TEXT_LIFT, TILT, TILT_MAX, TILT_MIN } from './bg3Tilt';
import { applyCine, fitPairZoom, loadCinematic, newCine, saveCinematic, stepCine } from './bg3Camera';
import { addGroundMark, arenaPropUrls, castShadow, drawArenaProp, drawForeground, drawGroundMarks, obstacleTip, propHeight, shadowOf, silhouette, surfaceArt, surfaceTip, type GroundMark } from './bg3Props';
import { drawMoodLight, drawMoodMotes, moodOf, type MoodLight } from './bg3Mood';
import { getMoveSkillColor } from '../../services/bg3ElementCombos';
import { playMoveSound } from '../../services/moveSfx';
import { planBg3Tactic, getBg3TargetBias, type Bg3TacticPlan, type Bg3TacticSettings } from '../../services/bg3Tactics';
import { attackSoundOf, playBattleSfx, playFloatSfx, preloadBattleSfx } from '../../services/battleSfx';

// 전투불능 동료 무덤(비석) 커스텀 이미지 로더 (향후 assets/visuals/gravestone.png 생성 시 자동 반영, 미존재 시 스타일리시 캔버스 비석 폴백)
let gravestoneImgCache: HTMLImageElement | null = null;
let gravestoneImgAttempted = false;
const getGravestoneImage = (): HTMLImageElement | null => {
    if (gravestoneImgAttempted) return gravestoneImgCache;
    gravestoneImgAttempted = true;
    const base = (import.meta as any).env?.BASE_URL || './';
    const img = new Image();
    img.onload = () => {
        gravestoneImgCache = img;
    };
    img.onerror = () => {
        gravestoneImgCache = null;
    };
    img.src = `${base.endsWith('/') ? base : `${base}/`}assets/visuals/gravestone.png`;
    return null;
};

// 일반 사냥 도망 구역 마법진 이미지 로더
let escapePortalImgCache: HTMLImageElement | null = null;
let escapePortalImgAttempted = false;
const getEscapePortalImage = (): HTMLImageElement | null => {
    if (escapePortalImgAttempted) return escapePortalImgCache;
    escapePortalImgAttempted = true;
    const base = (import.meta as any).env?.BASE_URL || './';
    const img = new Image();
    img.onload = () => {
        escapePortalImgCache = img;
    };
    img.onerror = () => {
        escapePortalImgCache = null;
    };
    img.src = `${base.endsWith('/') ? base : `${base}/`}assets/visuals/escape_portal.png`;
    return null;
};

// 전리품 드롭 이미지 캐시 (수루룩 드롭 연출용)
const MAX_LOOT_IMG_CACHE = 150;
const lootImgCache = new Map<string, HTMLImageElement | null>();
const getCachedLootImage = (url?: string): HTMLImageElement | null => {
    if (!url) return null;
    if (lootImgCache.has(url)) return lootImgCache.get(url) || null;
    if (lootImgCache.size >= MAX_LOOT_IMG_CACHE) {
        const oldestKey = lootImgCache.keys().next().value;
        if (oldestKey) lootImgCache.delete(oldestKey);
    }
    lootImgCache.set(url, null);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => lootImgCache.set(url, img);
    img.onerror = () => lootImgCache.set(url, null);
    img.src = url;
    return null;
};

const getRarityGlowColor = (rarity?: string): string => {
    const r = String(rarity || '').toLowerCase();
    if (r.includes('mythic') || r.includes('신화') || r.includes('절대')) return '#fbbf24';
    if (r.includes('legend') || r.includes('전설')) return '#f97316';
    if (r.includes('epic') || r.includes('영웅') || r.includes('유일')) return '#c084fc';
    if (r.includes('rare') || r.includes('희귀')) return '#38bdf8';
    if (r.includes('uncommon') || r.includes('고급')) return '#34d399';
    return '#cbd5e1';
};

/** 연무장 / 토너먼트장 전용 바닥·링·울타리·깃발 렌더링 */
const drawThemedArenaGround = (ctx: CanvasRenderingContext2D, arenaW: number, arenaH: number, theme: Bg3ArenaTheme, now: number) => {
    const cx = arenaW * 0.5;
    const cy = arenaH * 0.5;

    if (theme === 'training_ground') {
        // 원목 도장 바닥
        const woodGrad = ctx.createRadialGradient(cx, cy, 80, cx, cy, arenaW * 0.72);
        woodGrad.addColorStop(0, '#6b4c2e');
        woodGrad.addColorStop(0.65, '#4b331e');
        woodGrad.addColorStop(1, '#2b1c10');
        ctx.fillStyle = woodGrad;
        ctx.fillRect(0, 0, arenaW, arenaH);

        // 원목 마루판 결 라인
        ctx.save();
        ctx.strokeStyle = 'rgba(20, 10, 4, 0.28)';
        ctx.lineWidth = 1.5;
        for (let y = 48; y < arenaH; y += 48) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(arenaW, y);
            ctx.stroke();
        }
        ctx.restore();

        // 중앙 모래 대련 원형 바닥 + 대련 원형 라인
        const ringR = Math.min(arenaW, arenaH) * 0.34;
        const sandGrad = ctx.createRadialGradient(cx, cy, 20, cx, cy, ringR);
        sandGrad.addColorStop(0, 'rgba(217, 179, 124, 0.42)');
        sandGrad.addColorStop(0.85, 'rgba(180, 138, 84, 0.34)');
        sandGrad.addColorStop(1, 'rgba(120, 82, 42, 0.15)');
        ctx.fillStyle = sandGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.strokeStyle = 'rgba(253, 230, 138, 0.55)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(253, 230, 138, 0.32)';
        ctx.lineWidth = 2;
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        ctx.arc(cx, cy, ringR * 0.55, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // 중앙 십자 대련 기준선
        ctx.strokeStyle = 'rgba(253, 230, 138, 0.22)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - ringR, cy);
        ctx.lineTo(cx + ringR, cy);
        ctx.moveTo(cx, cy - ringR);
        ctx.lineTo(cx, cy + ringR);
        ctx.stroke();
        ctx.restore();

        // 연무장 경계 울타리 (내부 가장자리)
        const pad = 20;
        ctx.save();
        ctx.strokeStyle = '#926239';
        ctx.lineWidth = 6;
        ctx.strokeRect(pad, pad, arenaW - pad * 2, arenaH - pad * 2);
        ctx.strokeStyle = '#5c3a1e';
        ctx.lineWidth = 2;
        ctx.strokeRect(pad + 6, pad + 6, arenaW - (pad + 6) * 2, arenaH - (pad + 6) * 2);

        const drawPost = (px: number, py: number) => {
            ctx.fillStyle = '#3e2511';
            ctx.beginPath();
            ctx.arc(px, py, 7, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#b47b48';
            ctx.beginPath();
            ctx.arc(px, py, 4.5, 0, Math.PI * 2);
            ctx.fill();
        };
        for (let x = pad; x <= arenaW - pad; x += 96) {
            drawPost(x, pad);
            drawPost(x, arenaH - pad);
        }
        for (let y = pad + 96; y < arenaH - pad; y += 96) {
            drawPost(pad, y);
            drawPost(arenaW - pad, y);
        }
        ctx.restore();
        return;
    }

    if (theme === 'tournament') {
        // 토너먼트 콜로세움 바닥
        const stoneGrad = ctx.createRadialGradient(cx, cy, 80, cx, cy, arenaW * 0.72);
        stoneGrad.addColorStop(0, '#8a7f70');
        stoneGrad.addColorStop(0.65, '#6f6659');
        stoneGrad.addColorStop(1, '#575047');
        ctx.fillStyle = stoneGrad;
        ctx.fillRect(0, 0, arenaW, arenaH);

        const rail = 12;

        // 중앙 토너먼트 대결 링 & 문양
        const ringR = Math.min(arenaW, arenaH) * 0.33;
        ctx.save();
        ctx.fillStyle = 'rgba(245, 158, 11, 0.09)';
        ctx.beginPath();
        ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(251, 191, 36, 0.72)';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(251, 191, 36, 0.36)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, ringR * 0.72, 0, Math.PI * 2);
        ctx.stroke();

        // 중앙 문양 (교차 검 & 별)
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.42)';
        ctx.lineWidth = 3;
        for (let k = 0; k < 4; k++) {
            const ang = (k * Math.PI) / 2 + Math.PI / 4;
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(ang) * 18, cy + Math.sin(ang) * 18);
            ctx.lineTo(cx + Math.cos(ang) * (ringR * 0.36), cy + Math.sin(ang) * (ringR * 0.36));
            ctx.stroke();
        }
        ctx.fillStyle = 'rgba(251, 191, 36, 0.38)';
        ctx.beginPath();
        ctx.arc(cx, cy, 16, 0, Math.PI * 2);
        ctx.fill();

        // 토너먼트 깃발 배너 4개 (모서리 내측)
        const banners: Array<[number, number, string]> = [
            [rail + 46, rail + 42, '#ef4444'],
            [arenaW - rail - 46, rail + 42, '#ef4444'],
            [rail + 46, arenaH - rail - 42, '#3b82f6'],
            [arenaW - rail - 46, arenaH - rail - 42, '#3b82f6']
        ];
        banners.forEach(([bx, by, bColor]) => {
            ctx.fillStyle = '#fde68a';
            ctx.fillRect(bx - 2, by - 22, 4, 44);
            ctx.fillStyle = bColor;
            ctx.beginPath();
            ctx.moveTo(bx + 2, by - 20);
            ctx.lineTo(bx + 26, by - 12);
            ctx.lineTo(bx + 2, by - 2);
            ctx.closePath();
            ctx.fill();
        });
        ctx.restore();
    }
};

/** 연무장 전용 무기 거치대 커스텀 캔버스 드로잉 */
const drawTrainingGroundProp = (ctx: CanvasRenderingContext2D, obs: Bg3Obstacle): boolean => {
    if (obs.id.startsWith('obs_tg_rack')) {
        ctx.save();
        // 무기 거치대 프레임
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(obs.x - 20, obs.y + 18);
        ctx.lineTo(obs.x - 12, obs.y - 18);
        ctx.lineTo(obs.x + 12, obs.y - 18);
        ctx.lineTo(obs.x + 20, obs.y + 18);
        ctx.moveTo(obs.x - 16, obs.y + 4);
        ctx.lineTo(obs.x + 16, obs.y + 4);
        ctx.stroke();
        // 검/창 실루엣 3자루
        [-10, 0, 10].forEach(dx => {
            ctx.strokeStyle = '#cbd5e1';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(obs.x + dx, obs.y + 14);
            ctx.lineTo(obs.x + dx, obs.y - 22);
            ctx.stroke();
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(obs.x + dx - 4, obs.y - 4);
            ctx.lineTo(obs.x + dx + 4, obs.y - 4);
            ctx.stroke();
        });
        ctx.restore();
        return true;
    }
    return false;
};
import {
    BookOpen,
    Bot,
    FastForward,
    Footprints,
    Heart,
    RotateCcw,
    Shield,
    Sparkles,
    Sword,
    X,
    Zap
} from 'lucide-react';

export interface Bg3BattleResult {
    /** 이번 전투에서 본 보스 해방 단계 (보스 그림 코드 → 단계) */
    bossForms?: Record<string, number>;
    isVictory: boolean;
    isRetreat?: boolean;
    turns: number;
    playerFinalHp: number;
    playerFinalMp?: number;
    companionFinalHps: Record<string, number>;
    companionFinalMps?: Record<string, number>;
    defeatedEnemyCount: number;
    /** 유닛별('player' 또는 companion.id) 사용 스킬 횟수 -> 스킬 숙련도 반영용 */
    usedSkillsByUnit?: Record<string, Record<string, number>>;
    /** 유닛별('player' 또는 companion.id) 공격/스킬 행동 횟수 -> 무기 숙련도 반영용 */
    attackCountByUnit?: Record<string, number>;
    /** 전투 종료 시 플레이어/동료 잔여 상태이상(버프 포함) -> 전투 종료 후 1턴 감소 반영용 */
    playerFinalStatusEffects?: any[];
    companionFinalStatusEffects?: Record<string, any[]>;
    /** 몬스터 처치 순간 전장에 수루룩 드롭 연출로 이미 굴려진 확정 전리품 목록 */
    preRolledLoot?: any[];
}

export interface Bg3ArenaCanvasProps {
    character: Character;
    companions?: Companion[];
    enemies: Enemy[];
    title?: string;
    subtitle?: string;
    region?: string;
    nation?: string;
    city?: string;
    isLargeWar?: boolean;
    arenaTier?: Bg3ArenaTier;
    /** 날씨를 정해 둘 때만 넘긴다. 없으면 전투마다 저절로 정해진다 */
    weather?: Bg3Weather;
    arenaTheme?: Bg3ArenaTheme;
    /** 경기장 그림과 관중을 정하는 대회 (없으면 진행 중인 학교 토너먼트 기준) */
    crowdKey?: string;
    isOneOnOne?: boolean;
    challengerCompanionId?: string;
    canFlee?: boolean;
    onUpdateCharacter?: (newChar: Character, logMsg?: string) => void;
    onComplete: (result: Bg3BattleResult) => void;
    onRetreat?: () => void;
}

type ActionMode = 'move' | 'attack' | 'skill' | 'shove' | 'jump' | 'item';

interface ProjectileFx {
    id: string;
    sx: number;
    sy: number;
    tx: number;
    ty: number;
    color: string;
    startTime: number;
    duration: number;
    radius: number;
}

interface SlashArcFx {
    id: string;
    x: number;
    y: number;
    angle: number;
    color: string;
    startTime: number;
    duration: number;
    scale: number;
}

interface ExplosionRingFx {
    id: string;
    x: number;
    y: number;
    maxRadius: number;
    color: string;
    startTime: number;
    duration: number;
}

interface ParticleFx {
    x: number;
    y: number;
    vx: number;
    vy: number;
    size: number;
    color: string;
    life: number;
    maxLife: number;
    kind?: HitParticleKind;
}

interface FloatTextFx {
    id: string;
    x: number;
    y: number;
    text: string;
    color: string;
    scale: number;
    startTime: number;
    duration: number;
    kind?: FloatKind;
    drift?: number;
    amount?: number;
    hits?: number;
    targetKey?: string;
}

interface WalkAnim {
    unitId: string;
    sx: number;
    sy: number;
    tx: number;
    ty: number;
    isJump: boolean;
    startTime: number;
    duration: number;
}

interface ReactionPrompt {
    defender: Bg3Unit;
    attacker: Bg3Unit;
    incomingDamage: number;
    resolve: (parry: boolean) => void;
}


/** 쓰러진 적이 바래며 흩어져 사라지는 시간 */
const DISSOLVE_MS = 700;

const waitMs = (ms: number) => new Promise<void>(resolve => window.setTimeout(resolve, ms));

const calcDir = (dx: number, dy: number): SpriteDirection => {
    if (Math.abs(dx) > Math.abs(dy)) return dx >= 0 ? 'right' : 'left';
    return dy >= 0 ? 'down' : 'up';
};

const CURSOR_SKILL_TARGET = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><circle cx="16" cy="16" r="11" fill="none" stroke="#fbbf24" stroke-width="2.2"/><circle cx="16" cy="16" r="4" fill="none" stroke="#38bdf8" stroke-width="2"/><line x1="16" y1="1" x2="16" y2="8" stroke="#fbbf24" stroke-width="2"/><line x1="16" y1="24" x2="16" y2="31" stroke="#fbbf24" stroke-width="2"/><line x1="1" y1="16" x2="8" y2="16" stroke="#fbbf24" stroke-width="2"/><line x1="24" y1="16" x2="31" y2="16" stroke="#fbbf24" stroke-width="2"/></svg>')}") 16 16, crosshair`;
const CURSOR_ATTACK_SWORD = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M5 27 L11 21 M8 18 L14 24 M11 21 L26 6 L27 5 L21 6 L6 21 Z" fill="#fb7185" stroke="#fef08a" stroke-width="1.8" stroke-linejoin="round"/></svg>')}") 6 26, pointer`;

/** 큰 토너먼트장에 들어섰을 때 경기장 전체를 비추는 시간과 다가가는 시간 */
const ARENA_INTRO_HOLD_MS = 900;
const ARENA_INTRO_ZOOM_MS = 1500;

export const Bg3ArenaCanvas: React.FC<Bg3ArenaCanvasProps> = ({
    character,
    companions,
    enemies,
    title = '전술 전투',
    subtitle = '자유 이동 · 전술 전투',
    region,
    nation,
    city,
    isLargeWar = false,
    arenaTier,
    weather: fixedWeather,
    arenaTheme = 'default',
    crowdKey,
    isOneOnOne = false,
    challengerCompanionId,
    canFlee = false,
    onUpdateCharacter,
    onComplete,
    onRetreat
}) => {
    const resolvedCompanions = useMemo(() => {
        if (isOneOnOne || challengerCompanionId) return [];
        const baseList =
            companions && companions.length > 0
                ? companions
                : (character.companions || []).filter(c => c && (c.stats?.hp ?? 1) > 0);
        // 장착된 탈것 몬스터는 별도 동료 유닛으로 중복 출격하지 않도록 제외 (탈것 자동 협공 1회 전용!)
        const mountedIds = new Set<string>();
        if (character.mountedMonster?.id) mountedIds.add(character.mountedMonster.id);
        if (character.mountedMonsterId) mountedIds.add(character.mountedMonsterId);
        (character.companions || []).forEach(c => {
            if (c?.mountedMonster?.id) mountedIds.add(c.mountedMonster.id);
            if (c?.mountedMonsterId) mountedIds.add(c.mountedMonsterId);
        });
        const isWarField = (arenaTier || (isLargeWar ? 'war' : 'boss')) === 'war';
        return baseList.filter(c => c && !mountedIds.has(c.id)).slice(0, isWarField ? WAR_MAX_COMPANIONS : 6);
    }, [isOneOnOne, challengerCompanionId, companions, character.companions, character.mountedMonster, character.mountedMonsterId, arenaTier, isLargeWar]);

    const resolvedArenaTier: Bg3ArenaTier = arenaTier || (isLargeWar ? 'war' : 'boss');

    const [arenaSeed] = useState(() => Math.floor(Math.random() * 1e9));
    const arena = useMemo(
        () =>
            generateBg3Arena({
                region: region || character.currentLocation?.region,
                nation: nation || character.currentLocation?.nation,
                city: city || character.currentLocation?.city,
                title,
                subtitle,
                isLargeWar: resolvedArenaTier === 'war',
                arenaTier: resolvedArenaTier,
                arenaTheme,
                seed: arenaSeed
            }),
        [region, nation, city, character.currentLocation, title, subtitle, resolvedArenaTier, arenaTheme, arenaSeed]
    );
    const arenaW = arena.width;
    const arenaH = arena.height;
    // 토너먼트장: 관중석을 채울 실제 캐릭터들과 상대 선수 외형 (전투 중 캐릭터 상태가 바뀌어도 자리가 바뀌지 않게 고정)
    const isTournamentArena = arena.arenaTheme === 'tournament';
    // 대회 규모(교내·국가·세계·아레나)에 따라 경기장 크기와 관중 수가 달라진다
    const tournamentArtKey = crowdKey || character.schoolData?.currentTournament?.key;
    const introStartRef = useRef(performance.now());
    const tournamentCharacterRef = useRef(character);
    const tournamentSeats = useMemo(() => {
        if (!isTournamentArena) return [];
        const c = tournamentCharacterRef.current;
        return buildTournamentTopSeats(arenaW, arenaH, buildTournamentCrowdCast(c, tournamentArtKey), tournamentArtKey);
    }, [isTournamentArena, arenaW, arenaH, tournamentArtKey]);
    const crowdExciteUntilRef = useRef(0);
    const [, setConsumedFortTick] = useState(0);

    const fallbackBgUrl = useMemo(() => {
        const info = getCityBackgroundImage({
            region: region || character.currentLocation?.region,
            nation: nation || character.currentLocation?.nation,
            city: city || character.currentLocation?.city
        });
        return info?.url || info?.fallbackUrl || '';
    }, [region, nation, city, character.currentLocation]);

    const bgImageUrl = useMemo(() => {
        const base = (import.meta as any).env?.BASE_URL || './';
        const prefix = `${base.endsWith('/') ? base : `${base}/`}assets/visuals/bg3_arenas/`;
        if (arena.arenaTheme === 'tournament') return `${prefix}bg3_arena_tournament.jpg`;
        if (arena.arenaTheme === 'training_ground') return `${prefix}bg3_arena_training.jpg`;

        const reg = region || character.currentLocation?.region || '';
        const nat = nation || character.currentLocation?.nation || '';
        const textHint = `${title || ''} ${subtitle || ''} ${reg} ${nat}`;
        if (reg === '신계' || arena.cultureKey.startsWith('shingye') || nat.includes('신계')) {
            return `${prefix}bg3_arena_divine.jpg`;
        }
        if (
            reg === '마계' ||
            arena.cultureKey === 'magye' ||
            arena.cultureKey === 'abyssalon' ||
            nat.includes('마계') ||
            /심연|마계|균열|재앙|신화/.test(textHint)
        ) {
            return `${prefix}bg3_arena_abyss.jpg`;
        }
        if (arena.cultureKey === 'sylvanar') return `${prefix}bg3_arena_sylvanar.jpg`;
        if (arena.cultureKey === 'feraldia') return `${prefix}bg3_arena_feraldia.jpg`;
        if (arena.cultureKey === 'south_asia' || arena.cultureKey === 'southeast_asia') {
            return `${prefix}bg3_arena_south_asia.jpg`;
        }
        if (
            arena.cultureKey === 'central_asia' ||
            arena.cultureKey === 'middle_east' ||
            arena.cultureKey === 'north_africa'
        ) {
            return `${prefix}bg3_arena_arid.jpg`;
        }
        if (arena.cultureKey === 'west_africa' || arena.cultureKey === 'south_africa') {
            return `${prefix}bg3_arena_africa.jpg`;
        }
        if (arena.cultureKey === 'southern_europe') return `${prefix}bg3_arena_southern_europe.jpg`;
        if (arena.cultureKey === 'northern_europe') return `${prefix}bg3_arena_northern_europe.jpg`;
        if (
            arena.cultureKey === 'north_america' ||
            arena.cultureKey === 'south_america' ||
            arena.cultureKey === 'oceania'
        ) {
            return `${prefix}bg3_arena_americas.jpg`;
        }
        if (
            reg === '동아시아' ||
            arena.cultureKey === 'korea' ||
            arena.cultureKey === 'japan' ||
            arena.cultureKey === 'china' ||
            arena.cultureKey === 'asia' ||
            /한국|일본|중국|동양|동아시아|서울|도쿄|베이징|한양|경주/.test(textHint)
        ) {
            return `${prefix}bg3_arena_east_asia.jpg`;
        }
        return `${prefix}bg3_arena_forest.jpg`;
    }, [arena.arenaTheme, arena.cultureKey, region, nation, character.currentLocation, title, subtitle]);

    const [units, setUnits] = useState<Bg3Unit[]>(() => {
        const allies = buildBg3AllyUnits(
            character,
            resolvedCompanions,
            region || character.currentLocation?.region,
            nation || character.currentLocation?.nation,
            arenaW,
            arenaH,
            challengerCompanionId,
            resolvedArenaTier === 'war'
        );
        const foes = buildBg3EnemyUnits(
            resolvedArenaTier === 'war' ? reinforceWarEnemies(enemies, resolvedCompanions.length) : enemies,
            region || character.currentLocation?.region,
            nation || character.currentLocation?.nation,
            arenaW,
            arenaH,
            resolvedArenaTier === 'war'
        );
        // sourceEntity의 statusEffects / stats를 전투 세션 전용으로 안전하게 복제 후 전투 시작 패시브 적용
        const cloned = [...allies, ...foes].map(u => {
            if (!u.sourceEntity) return u;
            const src: any = u.sourceEntity;
            const clonedSrc = {
                ...src,
                stats: src.stats ? { ...src.stats } : undefined,
                statusEffects: Array.isArray(src.statusEffects) ? src.statusEffects.map((e: any) => ({ ...e })) : []
            };
            return { ...u, sourceEntity: clonedSrc };
        });
        const afterPassives = applyBg3CombatStartPassives(cloned).units;
        // [FIX] 패시브/최종스탯 반영 후에도 모든 몬스터는 전투 시작 시 무조건 HP 100% 완충 보장!
        // (sourceEntity.stats.maxHp는 원본 유지하여 calculateFinalStats 이중 배율 방지!)
        return afterPassives.map(u => {
            if (u.team !== 'enemy') return u;
            const fullHp = Math.max(u.maxHp, u.hp, 1);
            if (u.sourceEntity) {
                (u.sourceEntity as any).hp = fullHp;
                (u.sourceEntity as any).maxHp = fullHp;
                if ((u.sourceEntity as any).stats) {
                    (u.sourceEntity as any).stats.hp = fullHp;
                }
            }
            return { ...u, hp: fullHp, maxHp: fullHp };
        });
    });
    const unitsRef = useRef<Bg3Unit[]>(units);
    useEffect(() => {
        unitsRef.current = units;
    }, [units]);
    const commitUnits = useCallback((updater: Bg3Unit[] | ((prev: Bg3Unit[]) => Bg3Unit[])) => {
        const next = typeof updater === 'function' ? updater(unitsRef.current) : updater;
        unitsRef.current = next;
        setUnits(next);
        return next;
    }, []);

    const [surfaces, setSurfaces] = useState<Bg3SurfacePool[]>(() => arena.initialSurfaces);
    const surfacesRef = useRef<Bg3SurfacePool[]>(surfaces);
    surfacesRef.current = surfaces;

    const [telegraphs, setTelegraphs] = useState<Bg3BossTelegraph[]>([]);
    const telegraphsRef = useRef<Bg3BossTelegraph[]>(telegraphs);
    telegraphsRef.current = telegraphs;

    const [initiativeOrder, setInitiativeOrder] = useState<string[]>(() => buildBg3Initiative(units));
    const [turnIdx, setTurnIdx] = useState<number>(0);
    const [roundNum, setRoundNum] = useState<number>(1);
    const [activeUnitId, setActiveUnitId] = useState<string>(() => buildBg3Initiative(units)[0] || '');

    const [actionMode, setActionMode] = useState<ActionMode>('move');
    const [selectedSkill, setSelectedSkill] = useState<Skill | null>(null);
    const [showSkillBook, setShowSkillBook] = useState<boolean>(false);
    const [showItemModal, setShowItemModal] = useState<boolean>(false);
    const [pendingItemUse, setPendingItemUse] = useState<{
        item: any;
        quantity: number;
        rangeMeters: number;
        isEnemyTarget: boolean;
        isRevive: boolean;
    } | null>(null);

    // 전투 캔버스가 열려 있는 동안은 어디서 열렸든(본 화면·전쟁 전술 창) 전투 음악, 닫히면 원래 곡으로
    useEffect(() => bgmManager.pushOverride('battle'), []);

    // 전투 시작 및 아군 턴 전환 시 항상 [자유이동] 모드가 우선 선택되도록 강제 초기화!
    useEffect(() => {
        setActionMode('move');
        setSelectedSkill(null);
        setPendingItemUse(null);
    }, [activeUnitId]);
    const [hoveringEnemy, setHoveringEnemy] = useState<boolean>(false);
    const [isBusy, setIsBusy] = useState<boolean>(false);
    const isBusyRef = useRef<boolean>(false);
    isBusyRef.current = isBusy;
    const setBusySafe = useCallback((v: boolean) => {
        isBusyRef.current = v;
        setIsBusy(v);
    }, []);
    const aiTurnLockRef = useRef<string>('');
    const mountAttackedTurnKeyRef = useRef<string>('');
    const mountedRef = useRef<boolean>(true);
    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
        };
    }, []);
    const [autoBattle, setAutoBattle] = useState<boolean>(false);
    // 동료(와 소환수)만 전술대로 자동. 다음 전투에도 유지한다
    const [companionAuto, setCompanionAuto] = useState<boolean>(() => {
        try { return localStorage.getItem('rpg_bg3_companion_auto') === '1'; } catch { return false; }
    });
    const toggleCompanionAuto = () => setCompanionAuto(v => {
        try { localStorage.setItem('rpg_bg3_companion_auto', v ? '0' : '1'); } catch { /* 저장 못 해도 이번 전투엔 적용 */ }
        return !v;
    });
    const tacticBuffedRef = useRef<Set<string>>(new Set());
    const playerTargetRef = useRef<string | null>(null);
    // 첫 전투 안내. 읽는 동안에는 적도 움직이지 않는다
    const [tutorialOpen, setTutorialOpen] = useState<boolean>(() => !isLargeWar && isBg3TutorialReserved(character.name));
    const closeTutorial = useCallback(() => setTutorialOpen(false), []);
    // 한 번 뜨면 바로 예약을 지운다 (안내를 닫지 않고 나가도 다음 전투에는 뜨지 않는다)
    useEffect(() => {
        if (tutorialOpen) clearBg3Tutorial(character.name);
    }, [tutorialOpen, character.name]);
    const [fastMode, setFastMode] = useState<boolean>(false);
    const [bannerMsg, setBannerMsg] = useState<string>('전투 개시! 바닥을 눌러 이동하거나 스킬을 선택하세요.');
    const [combatLogs, setCombatLogs] = useState<Array<{ id: string; round: number; text: string; tone?: 'info' | 'dmg' | 'heal' | 'warn' }>>([
        { id: 'init_0', round: 1, text: `⚔️ [${title}] 전투 개시! (${Math.round(arenaW / PX_PER_METER)}m × ${Math.round(arenaH / PX_PER_METER)}m 전장)`, tone: 'info' }
    ]);
    const [showLogDrawer, setShowLogDrawer] = useState<boolean>(false);
    // 모바일(< 768px)에서는 인연 패널을, 스탯 패널은 어디서나 접은 채로 시작해 전장을 넓게 보인다
    const [statsPanelOpen, setStatsPanelOpen] = useState<boolean>(false);
    const [bondPanelOpen, setBondPanelOpen] = useState<boolean>(() =>
        typeof window !== 'undefined' ? window.innerWidth >= 768 : false
    );
    const [bottomBuffsOpen, setBottomBuffsOpen] = useState<boolean>(false);
    const pushCombatLog = useCallback((text: string, tone: 'info' | 'dmg' | 'heal' | 'warn' = 'info', r = 1) => {
        setCombatLogs(prev => [{ id: `log_${Date.now()}_${Math.random()}`, round: r, text, tone }, ...prev].slice(0, 120));
    }, []);
    const [battleEnded, setBattleEnded] = useState<'victory' | 'defeat' | null>(null);
    const battleEndedRef = useRef<'victory' | 'defeat' | null>(null);
    const [reactionPrompt, setReactionPrompt] = useState<ReactionPrompt | null>(null);
    // 모바일(< 768px)은 화면이 작아 인물이 작게 보이므로 처음부터 조금 더 확대해서 시작한다
    const mobileZoom = typeof window !== 'undefined' && window.innerWidth < 768 ? 1.3 : 1;
    const [zoom, setZoom] = useState<number>(() => +((isLargeWar ? 1.65 : 1.38) * mobileZoom).toFixed(2));
    const [overviewMode, setOverviewMode] = useState<boolean>(false);
    const defaultZoomRef = useRef(+((isLargeWar ? 1.85 : 1.5) * mobileZoom).toFixed(2));
    const overviewModeRef = useRef(false);
    // 비스듬히 내려다보는 시점 (대회장도 다른 전투와 같다)
    const tilted = true;
    /** 카메라 연출(시전·처치·보스 단계에서 다가가기). 끄면 카메라가 차례인 유닛만 따라간다 */
    const [cineOn, setCineOn] = useState(loadCinematic);
    const cineRef = useRef(newCine());
    /** 큰 기술을 쓰는 동안 주위를 어둡게 하는 정도 */
    const dimRef = useRef({ now: 0, to: 0, until: 0 });
    const [viewMenuOpen, setViewMenuOpen] = useState(false);
    const lastKillRef = useRef<{ x: number; y: number } | null>(null);
    const cineOnRef = useRef(false);
    const bossBarIdRef = useRef<string | null>(null);
    /** 지금 나오는 기술 이펙트와 피해 숫자를 다 볼 수 있는 시각 */
    const effectEndRef = useRef(0);
    const waitEffect = async (atLeast: number) => waitMs(Math.max(atLeast, Math.min(4000, effectEndRef.current - performance.now())));
    /** 이번 차례에 가졌던 가장 큰 이동력. 지금 이보다 적으면 한 번이라도 움직인 것이다 */
    const turnMetersRef = useRef({ key: '', max: 0 });
    cineOnRef.current = cineOn && tilted && !overviewMode;
    const playShot = useCallback((x: number, y: number, zoomBy: number, ms: number) => {
        if (cineOnRef.current) cineRef.current.shot = { x, y, zoom: zoomBy, until: performance.now() + ms };
    }, []);
    /** 카메라 각도: now 는 그리는 값, to 는 목표. 매 프레임 부드럽게 따라간다 (다시 렌더하지 않게 ref) */
    const tiltRef = useRef((() => { const a = loadTiltAngle(); return { now: a, to: a }; })());
    const tiltSliderRef = useRef<HTMLInputElement | null>(null);
    const setTiltAngle = (angle: number) => {
        const to = Math.max(TILT_MIN, Math.min(TILT_MAX, angle));
        tiltRef.current.to = to;
        if (tiltSliderRef.current) tiltSliderRef.current.value = String(TILT_MIN + TILT_MAX - to);
        saveTiltAngle(to);
    };
    const tiltAngleRef = useRef(setTiltAngle);
    tiltAngleRef.current = setTiltAngle;
    /** 전장 위에 뜬 위·아래 메뉴의 높이. 인물이 메뉴에 가리지 않게 카메라 가운데를 옮긴다 */
    const rootRef = useRef<HTMLDivElement | null>(null);
    const topHudRef = useRef<HTMLDivElement | null>(null);
    const bottomHudRef = useRef<HTMLDivElement | null>(null);
    const hudRef = useRef({ top: 0, bottom: 0, toTop: 0, toBottom: 0 });
    useEffect(() => {
        const measure = () => {
            const top = topHudRef.current?.offsetHeight || 0;
            const bottom = bottomHudRef.current?.offsetHeight || 0;
            const first = hudRef.current.toBottom === 0;
            hudRef.current = { ...hudRef.current, toTop: top, toBottom: bottom, ...(first ? { top, bottom } : {}) };
            rootRef.current?.style.setProperty('--hud-top', `${top}px`);
            rootRef.current?.style.setProperty('--hud-bottom', `${bottom}px`);
        };
        measure();
        const ro = new ResizeObserver(measure);
        if (topHudRef.current) ro.observe(topHudRef.current);
        if (bottomHudRef.current) ro.observe(bottomHudRef.current);
        return () => ro.disconnect();
    }, []);
    /** 옆모습 인물이 왼쪽을 보는지. 걷거나 공격한 쪽을 멈춘 뒤에도 계속 본다 */
    const faceRef = useRef<Record<string, { left: boolean; dir: string }>>({});
    /** 화면에 그린 몸 크기. 몸을 눌러도 그 유닛을 고르게 한다 */
    const drawnBodyRef = useRef<Record<string, number>>({});
    overviewModeRef.current = overviewMode;
    const [activeVideo, setActiveVideo] = useState<{ url: string; duration: number } | null>(null);
    const videoOnRef = useRef(false);
    videoOnRef.current = !!activeVideo;
    const [combatKeybinds, setCombatKeybinds] = useState<string[]>(() => loadCombatKeybinds());
    const [showKeybindModal, setShowKeybindModal] = useState<boolean>(false);
    const mountDashAnimsRef = useRef<
        Array<{
            id: string;
            mountName: string;
            visualUrl?: string;
            sx: number;
            sy: number;
            tx: number;
            ty: number;
            startTime: number;
            duration: number;
        }>
    >([]);
    // 처치 순간 수루룩 전리품 드롭 연출 & 확정 전리품 저장소
    const preRolledLootRef = useRef<any[]>([]);
    const lootDropAnimsRef = useRef<
        Array<{
            id: string;
            name: string;
            imageUrl?: string;
            rarityColor: string;
            sx: number;
            sy: number;
            tx: number;
            ty: number;
            startTime: number;
            duration: number;
        }>
    >([]);

    // 인연 게이지 (동료별 0~100, 매 라운드 +5 / 치명타 +10, 100 도달 시 인연 스킬 해방!)
    const [bondGauges, setBondGauges] = useState<Record<string, number>>(() => {
        const init: Record<string, number> = {};
        resolvedCompanions.forEach(c => {
            if (c?.id) init[c.id] = 30;
        });
        return init;
    });
    const chargeBondGauges = useCallback((delta: number) => {
        setBondGauges(prev => {
            const next: Record<string, number> = {};
            Object.keys(prev).forEach(k => {
                next[k] = Math.min(100, (prev[k] || 0) + delta);
            });
            return next;
        });
    }, []);

    // QTE (JUST IMPACT 타이밍 바)
    const [qteEnabled, setQteEnabled] = useState<boolean>(true);
    const [qtePrompt, setQtePrompt] = useState<{ skillName: string; startTime: number; duration: number } | null>(null);
    // 💞 인연 합체기 듀얼 visualUrl 컷인 배너 (시전자 + 인연 파트너 초상화가 중앙으로 합체!)
    const [bondCutIn, setBondCutIn] = useState<{
        skillName: string;
        casterName: string;
        casterVisualUrl?: string;
        partnerName: string;
        partnerVisualUrl?: string;
    } | null>(null);
    const qteResolveRef = useRef<((res: { grade: 'JUST' | 'GOOD' | 'MISS'; mult: number; extraBreak: number; mpPaybackPct: number }) => void) | null>(null);

    const resolveQteNow = useCallback((forcedGrade?: 'JUST' | 'GOOD' | 'MISS') => {
        const resolver = qteResolveRef.current;
        if (!resolver) return;
        qteResolveRef.current = null;
        let grade: 'JUST' | 'GOOD' | 'MISS' = forcedGrade || 'GOOD';
        if (!forcedGrade && qtePrompt) {
            const elapsed = performance.now() - qtePrompt.startTime;
            const pos = Math.min(1, Math.max(0, elapsed / qtePrompt.duration));
            const distFromCenter = Math.abs(pos - 0.5);
            if (distFromCenter <= 0.13) grade = 'JUST';
            else if (distFromCenter <= 0.30) grade = 'GOOD';
            else grade = 'MISS';
        }
        setQtePrompt(null);
        if (grade === 'JUST') resolver({ grade: 'JUST', mult: 1.25, extraBreak: 1, mpPaybackPct: 0.2 });
        else if (grade === 'GOOD') resolver({ grade: 'GOOD', mult: 1.0, extraBreak: 0, mpPaybackPct: 0 });
        else resolver({ grade: 'MISS', mult: 0.85, extraBreak: 0, mpPaybackPct: 0 });
    }, [qtePrompt]);

    const runQteIfEnabled = useCallback(
        (skillName: string, isAutoOrAi: boolean): Promise<{ grade: 'JUST' | 'GOOD' | 'MISS'; mult: number; extraBreak: number; mpPaybackPct: number }> => {
            if (!qteEnabled || isAutoOrAi) {
                return Promise.resolve({ grade: 'GOOD', mult: 1.0, extraBreak: 0, mpPaybackPct: 0 });
            }
            return new Promise(resolve => {
                const dur = 920;
                qteResolveRef.current = resolve;
                setQtePrompt({ skillName, startTime: performance.now(), duration: dur });
                window.setTimeout(() => {
                    if (qteResolveRef.current === resolve) {
                        qteResolveRef.current = null;
                        setQtePrompt(null);
                        resolve({ grade: 'GOOD', mult: 1.0, extraBreak: 0, mpPaybackPct: 0 });
                    }
                }, dur + 40);
            });
        },
        [qteEnabled]
    );

    useEffect(() => {
        if (!qtePrompt) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.code === 'Space' || e.key === 'Enter') {
                e.preventDefault();
                resolveQteNow();
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [qtePrompt, resolveQteNow]);
    const cameraRef = useRef<{ x: number; y: number }>({ x: arenaW * 0.5, y: arenaH - 280 });
    const cameraTargetRef = useRef<{ x: number; y: number }>({ x: arenaW * 0.5, y: arenaH - 280 });
    const panDragRef = useRef<{ dragging: boolean; lastX: number; lastY: number; tilt?: boolean }>({ dragging: false, lastX: 0, lastY: 0 });
    // 태블릿/모바일 터치 핀치 줌 & 1손가락/2손가락 드래그 카메라 패닝 · 스킬 범위 조준 상태
    const touchGestureRef = useRef<{
        mode: 'none' | 'pan' | 'pinch' | 'aim';
        startX: number;
        startY: number;
        lastX: number;
        lastY: number;
        moved: boolean;
        pinchStartDist: number;
        pinchStartZoom: number;
    }>({ mode: 'none', startX: 0, startY: 0, lastX: 0, lastY: 0, moved: false, pinchStartDist: 0, pinchStartZoom: 1 });
    // 스킬 숙련도 & 무기 숙련도 반영용 전투 행동 누적 추적기
    const usedSkillsByUnitRef = useRef<Record<string, Record<string, number>>>({});
    const attackCountByUnitRef = useRef<Record<string, number>>({});

    const containerRef = useRef<HTMLDivElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const [viewportSize, setViewportSize] = useState<{ w: number; h: number }>({ w: 1280, h: 720 });
    const hoverWorldRef = useRef<{ x: number; y: number } | null>(null);
    const rightClickStartRef = useRef<{ x: number; y: number } | null>(null);
    // 마우스가 지금 "누를 수 없는" 곳 위에 있는지 (커서를 금지 모양으로)
    const [hoverInvalid, setHoverInvalid] = useState<boolean>(false);
    useEffect(() => { preloadBattleSfx(); }, []);
    /** 화면에서 몸을 눌렀을 때 누구를 고를지: 때릴 때는 적만 */
    const pickTeamRef = useRef<'enemy' | 'enemyFirst' | 'any'>('any');

    // On-field real-time VFX refs (Layer B)
    const projectilesRef = useRef<ProjectileFx[]>([]);
    const slashArcsRef = useRef<SlashArcFx[]>([]);
    const explosionsRef = useRef<ExplosionRingFx[]>([]);
    const particlesRef = useRef<ParticleFx[]>([]);
    const floatsRef = useRef<FloatTextFx[]>([]);
    const walkAnimRef = useRef<WalkAnim | null>(null);
    const dashUnitRef = useRef<string | null>(null);
    // 전쟁에서 적 병사가 한꺼번에 진군할 때의 걷기 (유닛마다 따로)
    const groupWalkRef = useRef<Record<string, WalkAnim>>({});
    const lungeMapRef = useRef<Record<string, { dx: number; dy: number; until: number }>>({});
    const attackRef = useRef<Record<string, AttackMotion>>({});
    // 보스 전용 동작: 지금 쓰는 스킬과 처음 화면에 나온 시각
    const bossCastRef = useRef<Record<string, { start: number; index: number; count: number; angle: number }>>({});
    const bossBornRef = useRef<Record<string, number>>({});
    // 통합 프레임 재생 중에는 시전자 스프라이트를 숨긴다 (프레임 그림에 시전자가 이미 그려져 있다)
    const hiddenWindowRef = useRef<Record<string, { from: number; until: number }>>({});
    const hurtRef = useRef<Record<string, { start: number; angle: number }>>({});
    const swingMapRef = useRef<Record<string, WeaponSwing>>({});
    const weaponFxRef = useRef<WeaponFx[]>([]);
    const customHitFxRef = useRef<CustomHitFx[]>([]);
    const tierFxRef = useRef<TierFx[]>([]);
    const hitFlashRef = useRef<Record<string, number>>({});
    // 카메라가 멈춰 있을 때 그대로 다시 찍는 배경·바닥 한 장
    const backdropRef = useRef<{ canvas: HTMLCanvasElement | null; key: string; lastKey: string }>({ canvas: null, key: '', lastKey: '' });
    const shakeRef = useRef<{ intensity: number; until: number }>({ intensity: 0, until: 0 });
    // 보스 해방이 남긴 바닥 균열·색
    const phaseScarsRef = useRef<Bg3PhaseScar[]>([]);
    // 타격감: 맞는 순간 섬광 · 밀려남 · 아주 짧은 정지 · 치명타 테두리
    const impactFlashesRef = useRef<ImpactFlash[]>([]);
    const knockRef = useRef<Record<string, { dx: number; dy: number; start: number; dur: number }>>({});
    const hitStopUntilRef = useRef(0);
    const critAtRef = useRef(0);
    /** 폭발 그을음과 갈라진 바닥 */
    const groundMarksRef = useRef<GroundMark[]>([]);
    /** 체력바에 잠깐 남는, 깎이기 전 체력 비율 */
    const hpTrailRef = useRef<Record<string, { shown: number; hp: number; at: number }>>({});
    const frontFadeRef = useRef<[number, number]>([1, 1]);
    const elementFxRef = useRef<ElementFx[]>([]);
    // 처치 연출: 쓰러진 시각(흩어지며 사라짐) · 승패가 갈린 시각(가운데 띠)
    const deathAtRef = useRef<Record<string, number>>({});
    const battleEndFxRef = useRef<{ kind: 'victory' | 'defeat'; at: number } | null>(null);
    const bgImgRef = useRef<HTMLImageElement | null>(null);
    const [, setAssetTick] = useState<number>(0);

    const activeUnit = useMemo(() => units.find(u => u.id === activeUnitId && u.hp > 0) || null, [units, activeUnitId]);
    const sharedAllyGroup = useMemo(
        () => getBg3SharedAllyGroup(initiativeOrder, turnIdx, units),
        [initiativeOrder, turnIdx, units]
    );
    const isPlayerTurn = Boolean(activeUnit && activeUnit.team === 'ally' && !battleEnded);
    // 아래쪽 퀵 슬롯·버튼 줄이 차례마다 사라졌다 나타나지 않게, 적 차례에는 마지막 아군을 (누를 수 없게) 보여 준다
    const lastAllyIdRef = useRef<string | null>(null);
    if (activeUnit?.team === 'ally') lastAllyIdRef.current = activeUnit.id;
    const hudUnit = activeUnit?.team === 'ally'
        ? activeUnit
        : units.find(u => u.id === lastAllyIdRef.current) || units.find(u => u.isPlayer) || null;

    // 캐릭터 전용 테마곡: 테마곡이 있는 플레이어·커스텀 동료의 차례에는 그 곡, 다른 차례에는 전투 곡
    const activeThemeUrl = useMemo(() => {
        if (!activeUnit || battleEnded) return null;
        if (activeUnit.id === 'bg3_player') return (character as any)?.bgmUrl || null;
        if (activeUnit.id.startsWith('bg3_comp_')) {
            const compId = activeUnit.id.slice('bg3_comp_'.length);
            const comp: any = (character?.companions || []).find((c: any) => String(c?.id) === compId);
            return comp?.isCustom && comp?.bgmUrl ? comp.bgmUrl : null;
        }
        return null;
    }, [activeUnit?.id, battleEnded, character]);
    useEffect(() => {
        bgmManager.playTheme(activeThemeUrl);
    }, [activeThemeUrl]);
    useEffect(() => () => bgmManager.playTheme(null), []);

    const currentTargeting: Bg3SkillTargeting | null = useMemo(() => {
        if (!activeUnit) return null;
        if (actionMode === 'attack') return getBg3SkillTargeting(activeUnit, null);
        if (actionMode === 'skill' && selectedSkill) return getBg3SkillTargeting(activeUnit, selectedSkill);
        return null;
    }, [activeUnit, actionMode, selectedSkill]);

    /**
     * 마우스 위치에서 "지금 누르면 일어날 일" 미리보기 (그리기·커서 모양이 같은 판정을 쓴다).
     * 이동 모드에서 적 위에 올리면 클릭 시처럼 기본 공격으로 본다.
     */
    const buildAimPreview = (pt: { x: number; y: number }, caster: Bg3Unit): Bg3AimPreview => {
        const live = unitsRef.current;
        let targeting = currentTargeting;
        if (actionMode === 'move' && caster.hasAction) {
            const overEnemy = live.some(u => u.team === 'enemy' && u.hp > 0 && distPx(pt.x, pt.y, u.x, u.y) <= u.radius + 14);
            if (overEnemy) targeting = getBg3SkillTargeting(caster, null);
        }
        return computeBg3AimPreview({
            mode: targeting && actionMode === 'move' ? 'attack' : actionMode,
            caster,
            pt,
            targeting: actionMode === 'move' || actionMode === 'attack' || actionMode === 'skill' ? targeting : null,
            units: live,
            obstacles: arena.obstacles,
            arenaW,
            arenaH,
            isResurrectionSkill: actionMode === 'skill' && isBg3ResurrectionSkill(selectedSkill),
            item: actionMode === 'item' && pendingItemUse
                ? {
                      name: pendingItemUse.item?.name || '아이템',
                      rangeMeters: pendingItemUse.rangeMeters,
                      isEnemyTarget: pendingItemUse.isEnemyTarget,
                      isRevive: pendingItemUse.isRevive
                  }
                : null
        });
    };

    /** 스킬·아이템·밀치기·도약 조준을 취소하고 이동 모드로 (ESC / 우클릭 / 취소 버튼) */
    const cancelAiming = useCallback((): boolean => {
        if (actionMode === 'move') return false;
        setActionMode('move');
        setSelectedSkill(null);
        setPendingItemUse(null);
        setBannerMsg('조준을 취소했습니다.');
        return true;
    }, [actionMode]);

    // Preload background, terrain, SRPG props, enemy tokens, and ally sprites
    useEffect(() => {
        let alive = true;
        if (bgImageUrl) {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => {
                if (alive) {
                    bgImgRef.current = img;
                    setAssetTick(t => t + 1);
                }
            };
            img.onerror = () => {
                if (!alive || !fallbackBgUrl || fallbackBgUrl === bgImageUrl) return;
                const fb = new Image();
                fb.crossOrigin = 'anonymous';
                fb.onload = () => {
                    if (alive) {
                        bgImgRef.current = fb;
                        setAssetTick(t => t + 1);
                    }
                };
                fb.src = fallbackBgUrl;
            };
            img.src = bgImageUrl;
        }
        const urls = new Set<string>();
        urls.add(getTerrainTileUrl(arena.cultureKey, 'ground'));
        arena.obstacles.forEach(o => urls.add(getPropAssetUrl('srpg', o.part)));
        if (tilted) arenaPropUrls(arena.obstacles, arena.cultureKey).forEach(url => urls.add(url));
        // 원소 지면 6종 고급 PNG 에셋 사전 로드
        ['surface_fire', 'surface_water', 'surface_ice', 'surface_poison', 'surface_holy', 'surface_electrified'].forEach(sp =>
            urls.add(getPropAssetUrl('srpg', sp))
        );
        getGravestoneImage();
        getEscapePortalImage();
        // 그림이 하나 올 때마다 전투 화면 전체를 다시 그리지 않고, 한 프레임에 한 번만 다시 그린다
        const doneLoad = perfStart('전투 그림 받기');
        let pending = 0;
        let tickQueued = false;
        const queueTick = () => {
            if (!alive || tickQueued) return;
            tickQueued = true;
            requestAnimationFrame(() => {
                tickQueued = false;
                if (alive) setAssetTick(t => t + 1);
            });
        };
        const track = (p: Promise<unknown>) => {
            pending++;
            p.then(queueTick, queueTick).finally(() => {
                if (--pending === 0) doneLoad(`${unitsRef.current.length}명`);
            });
        };
        unitsRef.current.forEach(u => {
            if (u.enemyTokenPart) urls.add(getPropAssetUrl('srpg', u.enemyTokenPart));
            if (u.team === 'enemy' && u.visualUrl) track(loadTransparentMonsterSprite(u.visualUrl));
            if (u.team === 'enemy' && u.isBoss) preloadBossSheet(u.visualUrl);
            if (u.mountVisualUrl) track(loadTransparentMonsterSprite(u.mountVisualUrl));
            if (u.mountVisualUrl) { const ms = monsterSheetUrl(u.mountVisualUrl); if (ms) getStageArt(ms); } // 탈것 동작 띠도 미리 받아 둔다
            track(loadRpgSpriteImage(u.spriteUrl));
        });
        urls.forEach(url => track(loadCityAssetImage(url)));

        // 모든 참여 유닛 스킬의 커스텀 프레임 애니메이션 사전 로드 (CombatInterface.tsx와 동일)
        const allSkills = unitsRef.current.flatMap(u => u.skills || []);
        if (allSkills.length > 0) {
            preloadSkillFrameAnimations(allSkills);
        }

        // 보스 입장 동영상 자동 감지 및 재생 (BOSS_ENTRANCE_VIDEOS)
        // 보스 몬스터에게만 재생한다 (분신·부하는 이름에 보스 이름이 들어 있어도 재생하지 않는다)
        const detectedBossName = unitsRef.current
            .filter(u => u.team === 'enemy' && u.isBoss)
            .map(u => bossVideoNameOf(u.name))
            .find(Boolean);
        let videoTimer: number | null = null;
        if (detectedBossName) {
            const vData = BOSS_ENTRANCE_VIDEOS[detectedBossName];
            if (vData?.url) {
                setActiveVideo({ url: vData.url, duration: vData.duration });
                videoTimer = window.setTimeout(() => {
                    if (alive) setActiveVideo(null);
                }, vData.duration);
            }
        }

        return () => {
            alive = false;
            if (videoTimer !== null) window.clearTimeout(videoTimer);
        };
    }, [arena, bgImageUrl]);

    // ResizeObserver for 100% full-viewport canvas
    useEffect(() => {
        const el = containerRef.current;
        if (!el) return;
        const update = () => {
            const rect = el.getBoundingClientRect();
            if (rect.width > 100 && rect.height > 100) {
                setViewportSize({ w: Math.floor(rect.width), h: Math.floor(rect.height) });
            }
        };
        update();
        const ro = new ResizeObserver(update);
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    // 전장이 넓어 화면에 다 맞춘 배율로는 인물과 글자가 너무 작다: 화면 크기를 재면 한 번, 읽을 만한 배율까지 올린다
    const zoomFittedRef = useRef(false);
    useEffect(() => {
        const el = containerRef.current;
        if (zoomFittedRef.current || !el) return;
        const { width, height } = el.getBoundingClientRect();
        if (width <= 100 || height <= 100) return;
        zoomFittedRef.current = true;
        const target = (width < 640 ? 0.4 : 0.55) * (isLargeWar ? 0.85 : 1);
        const need = target / Math.min(width / arenaW, (height - hudRef.current.toTop - hudRef.current.toBottom) / (arenaH * (tilted ? TILT : 1)));
        const next = +Math.min(7, Math.max(zoom, need)).toFixed(2);
        defaultZoomRef.current = next;
        setZoom(next);
    }, [viewportSize]);

    // Auto-focus camera on active unit turn (unless overview mode is enabled)
    useEffect(() => {
        if (overviewMode) {
            cameraTargetRef.current = { x: arenaW * 0.5, y: arenaH * 0.5 };
            return;
        }
        const cur = unitsRef.current.find(u => u.id === activeUnitId && u.hp > 0);
        if (cur) {
            cameraTargetRef.current = { x: cur.x, y: cur.y };
        }
    }, [activeUnitId, overviewMode, arenaW, arenaH]);

    // 전투를 시작하면(입장 영상·안내가 끝난 뒤) 적 쪽을 한 번 비추고 돌아온다
    const enemyPeekDoneRef = useRef(false);
    useEffect(() => {
        if (enemyPeekDoneRef.current || activeVideo || tutorialOpen) return;
        let back = 0;
        const go = window.setTimeout(() => {
            const foes = unitsRef.current.filter(u => u.team === 'enemy' && u.hp > 0);
            if (foes.length === 0) return;
            enemyPeekDoneRef.current = true;
            const focus = foes.filter(u => u.isBoss);
            const list = focus.length > 0 ? focus : foes;
            cameraTargetRef.current = { x: list.reduce((s, u) => s + u.x, 0) / list.length, // 보스는 발 위치가 기준이라 몸이 화면에 들어오게 위를 본다
                y: list.reduce((s, u) => s + u.y, 0) / list.length - (focus.length > 0 ? 130 : 0) };
            playShot(cameraTargetRef.current.x, cameraTargetRef.current.y, focus.length > 0 ? 1.22 : 1.08, 1500);
            setBannerMsg(`👁️ 적 ${foes.length}명 발견`);
            back = window.setTimeout(() => {
                const cur = unitsRef.current.find(u => u.id === activeUnitIdRef.current && u.hp > 0);
                if (cur) cameraTargetRef.current = { x: cur.x, y: cur.y };
            }, 1500);
        }, 600);
        return () => {
            window.clearTimeout(go);
            if (back) window.clearTimeout(back);
        };
    }, [activeVideo, tutorialOpen]);
    const activeUnitIdRef = useRef(activeUnitId);
    activeUnitIdRef.current = activeUnitId;

    // WASD / Arrow keys camera panning on vast battlefield
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (showSkillBook || reactionPrompt || showKeybindModal || activeVideo) return;
            if (e.key === 'PageUp' || e.key === 'PageDown') {
                e.preventDefault();
                tiltAngleRef.current(tiltRef.current.to + (e.key === 'PageUp' ? -0.08 : 0.08));
                return;
            }
            const step = 140;
            if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') {
                setOverviewMode(false);
                cameraTargetRef.current.y = Math.max(160, cameraTargetRef.current.y - step);
            } else if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') {
                setOverviewMode(false);
                cameraTargetRef.current.y = Math.min(arenaH - 160, cameraTargetRef.current.y + step);
            } else if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') {
                setOverviewMode(false);
                cameraTargetRef.current.x = Math.max(220, cameraTargetRef.current.x - step);
            } else if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') {
                setOverviewMode(false);
                cameraTargetRef.current.x = Math.min(arenaW - 220, cameraTargetRef.current.x + step);
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [showSkillBook, reactionPrompt, showKeybindModal, activeVideo, arenaW, arenaH]);

    /** 이동·도약 중에는 자기 몸 뒤의 땅을 가리킬 수 있어야 한다 */
    const pickSelfRef = useRef(false);
    pickSelfRef.current = actionMode === 'skill' || actionMode === 'item';
    const hostileAim = actionMode === 'attack' || actionMode === 'shove'
        || (actionMode === 'item' && !!pendingItemUse?.isEnemyTarget)
        || (actionMode === 'skill' && !!activeUnit && !!selectedSkill && !getBg3SkillTargeting(activeUnit, selectedSkill).isSupport && !getBg3SkillTargeting(activeUnit, selectedSkill).isTeleport);
    pickTeamRef.current = hostileAim ? 'enemy' : actionMode === 'move' && activeUnit?.hasAction ? 'enemyFirst' : 'any';
    if (hostileAim) pickSelfRef.current = false;

    const weather = fixedWeather || (arenaTheme === 'tournament' ? 'clear' : weatherOf(arena.cultureKey, arenaSeed));
    const mood = useMemo(() => wetMood(moodOf(arena.cultureKey, character.currentTime), weather), [arena.cultureKey, character.currentTime, weather]);
    const sunShadow = useMemo(() => shadowOf(character.currentTime), [character.currentTime]);

    /** 카메라가 전장 끝을 넘어 빈 곳을 비추지 않게 한다. 위쪽은 키 큰 보스가 보이게 조금 더 연다 */
    const clampCam = useCallback((x: number, y: number, scale: number, tilt: number) => {
        const hud = hudRef.current;
        const halfW = viewportSize.w / scale / 2;
        const halfH = Math.max(120, viewportSize.h - hud.top - hud.bottom) / (scale * tilt) / 2;
        const fit = (v: number, half: number, size: number, before: number, after: number) => {
            const lo = half - before, hi = size - half + after;
            return lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, v));
        };
        return { x: fit(x, halfW, arenaW, 30, 30), y: fit(y, halfH, arenaH, Math.min(320, halfH * 0.6), 20) };
    }, [viewportSize, arenaW, arenaH]);

    // World <-> Screen transform with smooth camera pan & zoom
    const getTransform = useCallback((settled = false) => {
        // 토너먼트장 전체 보기는 첫 단 관중석까지 들어오게 물러난다 (큰 경기장을 다 담으면 싸우는 모습이 너무 작다)
        const fit = overviewMode && isTournamentArena ? getTournamentTopRect(arenaW, arenaH) : { w: arenaW, h: arenaH };
        const hud = hudRef.current;
        const tilt = tilted ? tiltRef.current.now : 1;
        const visibleH = Math.max(120, viewportSize.h - hud.top - hud.bottom);
        // 각도를 바꿔도 배율은 그대로 둔다. 전체 보기만 실제 각도에 맞춘다
        const fitScale = Math.min(viewportSize.w / fit.w, visibleH / (fit.h * (tilted && !overviewMode ? TILT : tilt)));
        const effZoom = overviewMode ? 1.0 : zoom;
        let scale = Math.max(0.24, fitScale * effZoom);
        let camX = overviewMode ? arenaW * 0.5 : cameraRef.current.x;
        let camY = overviewMode ? arenaH * 0.5 : cameraRef.current.y;
        // 큰 대회는 경기장 전체를 한 번 보여 준 뒤 선수에게 다가간다
        if (isTournamentArena && getArenaDecks(tournamentArtKey) > 1) {
            const t = performance.now() - introStartRef.current;
            if (t < ARENA_INTRO_HOLD_MS + ARENA_INTRO_ZOOM_MS) {
                const whole = getTournamentTopRect(arenaW, arenaH, tournamentArtKey);
                const far = Math.min(scale, Math.min(viewportSize.w / whole.w, visibleH / whole.h));
                const p = Math.max(0, (t - ARENA_INTRO_HOLD_MS) / ARENA_INTRO_ZOOM_MS);
                const ease = p * p * (3 - 2 * p);
                scale = far * Math.pow(scale / far, ease);
                camX = arenaW * 0.5 + (camX - arenaW * 0.5) * ease;
                camY = arenaH * 0.5 + (camY - arenaH * 0.5) * ease;
            }
        }
        if (tilted && !overviewMode) {
            const c = applyCine(cineRef.current, camX, camY, scale, settled);
            camX = c.x; camY = c.y; scale = c.scale;
            // 치명타 순간 화면이 짧게 다가온다
            const sinceCrit = performance.now() - critAtRef.current;
            if (!settled && cineOnRef.current && sinceCrit < 260) scale *= 1 + 0.05 * (1 - sinceCrit / 260);
            const kept = clampCam(camX, camY, scale, tilt);
            camX = kept.x; camY = kept.y;
        }
        const offsetX = viewportSize.w * 0.5 - camX * scale;
        const offsetY = hud.top + visibleH * 0.5 - camY * scale * tilt;
        return { scale, offsetX, offsetY, tilt };
    }, [viewportSize, zoom, overviewMode, arenaW, arenaH, isTournamentArena, tournamentArtKey, tilted, clampCam]);

    const screenToWorld = useCallback(
        (clientX: number, clientY: number) => {
            const canvas = canvasRef.current;
            if (!canvas) return null;
            const rect = canvas.getBoundingClientRect();
            const { scale, offsetX, offsetY, tilt } = getTransform();
            const wx = (clientX - rect.left - offsetX) / scale;
            const wy = (clientY - rect.top - offsetY) / (scale * tilt);
            if (tilted) {
                // 세워 그린 몸은 바닥 좌표보다 위에 보인다. 몸을 가리키면 그 유닛의 자리로 본다 (앞에 선 유닛 먼저)
                const px = clientX - rect.left, py = clientY - rect.top;
                // 때리는 중에는 적만, 이동 중에는 겹쳐 있으면 적이 먼저
                const aim = pickTeamRef.current;
                const body = [...unitsRef.current]
                    .filter(u => (u.hp > 0 || (u.team === 'ally' && !u.isSummon)) && (u.id !== activeUnitIdRef.current || pickSelfRef.current))
                    .filter(u => aim !== 'enemy' || (u.team === 'enemy' && u.hp > 0))
                    .sort((a, b) => (aim === 'enemyFirst' ? Number(b.team === 'enemy' && b.hp > 0) - Number(a.team === 'enemy' && a.hp > 0) : 0) || b.y - a.y)
                    .find(u => {
                        const size = (drawnBodyRef.current[u.id] || 72) * scale;
                        const dx = Math.abs(px - (offsetX + u.x * scale));
                        const up = offsetY + (u.y + FOOT / 2) * scale * tilt - py;
                        return dx <= Math.min(size * 0.24, 70) && up >= 0 && up <= Math.min(size * 0.72, 200);
                    });
                if (body) return { x: body.x, y: body.y };
            }
            return { x: Math.max(10, Math.min(arenaW - 10, wx)), y: Math.max(10, Math.min(arenaH - 10, wy)) };
        },
        [getTransform, arenaW, arenaH, tilted]
    );

    // VFX helpers
    // amount·targetKey를 넘기면 같은 대상에 짧은 간격으로 들어온 피해를 한 숫자로 합쳐 보여 준다 (연타)
    const addFloatText = useCallback((x: number, y: number, text: string, color: string, scale = 1, amount?: number, targetKey?: string) => {
        const nowTs = performance.now();
        const kind = inferFloatKind(text);
        playFloatSfx(kind, text);
        if (amount != null && targetKey && (kind === 'dmg' || kind === 'crit')) {
            const prev = floatsRef.current.find(
                f => f.targetKey === targetKey && f.amount != null && (f.kind === 'dmg' || f.kind === 'crit') && nowTs - f.startTime < 420
            );
            if (prev) {
                const isCrit = prev.kind === 'crit' || kind === 'crit';
                prev.amount = (prev.amount || 0) + amount;
                prev.hits = (prev.hits || 1) + 1;
                prev.kind = isCrit ? 'crit' : 'dmg';
                prev.text = `${isCrit ? 'CRIT! ' : ''}-${formatCompactKorean(prev.amount)}`;
                prev.color = isCrit ? '#fde047' : color;
                prev.scale = Math.max(prev.scale, scale) * 1.04;
                prev.startTime = nowTs;
                return;
            }
        }
        floatsRef.current.push({
            id: `ft_${Date.now()}_${Math.random()}`,
            x,
            y,
            text,
            color,
            scale,
            startTime: nowTs,
            duration: kind === 'crit' ? 1400 : kind === 'miss' ? 900 : 1250,
            kind,
            drift: (Math.random() - 0.5) * 36,
            amount,
            hits: 1,
            targetKey
        });
    }, []);

    const spawnParticles = useCallback((x: number, y: number, color: string, count = 18, speed = 3.2) => {
        pushHitParticles(particlesRef.current, x, y, color, count, speed);
    }, []);

    const triggerShake = useCallback((intensity = 9, ms = 260) => {
        shakeRef.current = { intensity, until: performance.now() + ms };
    }, []);

    const spawnKillBurst = useCallback(
        (target: Bg3Unit) => {
            const nowTs = performance.now();
            lastKillRef.current = { x: target.x, y: target.y };
            explosionsRef.current.push({
                id: `kill_${Date.now()}_${Math.random()}`,
                x: target.x,
                y: target.y,
                maxRadius: 96,
                color: '#f43f5e',
                startTime: nowTs,
                duration: 540
            });
            spawnParticles(target.x, target.y, '#fbbf24', 28, 4.8);
            spawnParticles(target.x, target.y, '#f43f5e', 24, 3.8);
            // 쓰러진 적은 바로 사라지지 않고 하얗게 바래며 빛가루로 흩어진다
            if (target.team === 'enemy' || target.isSummon) {
                deathAtRef.current[target.id] = nowTs;
                pushDissolveParticles(particlesRef.current, target.x, target.y, target.isBoss ? '#fde047' : '#fda4af', Boolean(target.isBoss));
            }
            addFloatText(target.x, target.y - 34, `💀 ${target.name} 처치!`, '#fde047', 1.35);
            triggerShake(13, 340);

            // 몬스터 처치 시 확정 전리품 롤 + 수루룩 전리품 이미지 분수 연출!
            if (target.team === 'enemy' && target.sourceEntity) {
                try {
                    const drops = generateLoot(target.sourceEntity as Enemy, nation || character.currentLocation?.nation, character) || [];
                    if (drops.length > 0) {
                        preRolledLootRef.current.push(...drops);
                        const total = drops.length;
                        drops.forEach((item: any, idx: number) => {
                            const spreadAngle = total === 1
                                ? -Math.PI / 2
                                : -Math.PI * 0.85 + (Math.PI * 0.7 * idx) / Math.max(1, total - 1);
                            const dist = 46 + (idx % 3) * 20;
                            const tx = target.x + Math.cos(spreadAngle) * dist;
                            const ty = target.y + Math.sin(spreadAngle) * dist * 0.55 + 10;
                            const imgUrl = item.imageUrl || item.visualUrl || undefined;
                            if (imgUrl) getCachedLootImage(imgUrl);
                            lootDropAnimsRef.current.push({
                                id: `loot_${Date.now()}_${idx}_${Math.random()}`,
                                name: item.name || '전리품',
                                imageUrl: imgUrl,
                                rarityColor: getRarityGlowColor(item.rarity),
                                sx: target.x,
                                sy: target.y - 8,
                                tx,
                                ty,
                                startTime: nowTs + idx * 70, // 순식간에 수루룩 퍼지는 스태거!
                                duration: 2500
                            });
                        });
                        pushCombatLog(
                            `🎁 [${target.name}] 전리품 드롭: ${drops.map((d: any) => d.name).join(', ')}`,
                            'heal',
                            roundNum
                        );
                    }
                } catch {
                    // ignore safely
                }
            }
        },
        [addFloatText, spawnParticles, triggerShake, nation, character, pushCombatLog, roundNum]
    );

    const emitDualLayerVfx = useCallback(
        async (
            caster: Bg3Unit,
            targets: Bg3Unit[],
            centerX: number,
            centerY: number,
            skill: Skill | null,
            targeting: Bg3SkillTargeting
        ) => {
            let now = performance.now();
            // 프레임 이펙트가 시작하는 시점(타격 칸). 데미지 시점 계산에 쓴다
            let frameDelayMsPlanned: number | undefined;
            // 통합 프레임이면 무기 동작·돌진·둥근 탄 없이 프레임 그림만 재생한다
            const combinedFx = !!(skill?.frameAnimation?.enabled && skill.frameAnimation.frames?.length && isCombined(skill.frameAnimation) && targets[0]);

            // Layer A: CombatInterface.tsx와 100% 동일한 커스텀 프레임 애니메이션 + 컷신 일러스트 + 파이널 동영상 + 신력 VFX!
            if (skill || targeting.shape !== 'single' || caster.isBoss) {
                const srcEntity: any = caster.sourceEntity || {};
                const isFinalOrBondTier = Boolean(
                    skill &&
                        (skill.tier === ClassTier.FINAL ||
                            skill.tier === ClassTier.BOND ||
                            (skill as any).isBondSkill ||
                            (skill as any).isBond)
                );
                const isCutinTier = Boolean(skill && (skill.tier === ClassTier.LAST || isFinalOrBondTier));
                const autoCutinMode =
                    typeof window !== 'undefined'
                        ? localStorage.getItem('game_auto_caster_cutin_mode') || 'last_and_final'
                        : 'last_and_final';

                // 이펙트 영상: 개조실에 등록한 영상이 먼저, 없으면 파이널 클래스 사자 전용 영상
                let video: { url: string; duration: number } | undefined;
                const ownVideo = skill?.videoUrl?.trim();
                if (ownVideo) {
                    // 영상 파일은 끝날 때 닫힌다(길어도 20초). 유튜브는 끝을 알 수 없어 4.5초
                    video = { url: ownVideo, duration: /youtu\.?be/.test(ownVideo) ? 4500 : 20000 };
                } else if (skill && skill.tier === ClassTier.FINAL) {
                    const job = (srcEntity.job || '') as JobType;
                    const gender = String(srcEntity.gender || '').toLowerCase().includes('여') ? 'female' : 'male';
                    const videoMap = (MESSENGER_VIDEOS as any)[job];
                    const vDur = (MESSENGER_VIDEO_DURATIONS as any)[job];
                    const vUrl = videoMap && vDur ? (gender === 'female' ? videoMap.female : videoMap.male) : undefined;
                    if (vUrl) video = { url: vUrl, duration: vDur };
                }
                if (video) {
                    setActiveVideo(video);
                    // 동영상이 끝나거나 건너뛸 때까지 기술을 멈춰 둔다
                    const endAt = performance.now() + video.duration;
                    await waitMs(200);
                    while (mountedRef.current && videoOnRef.current && performance.now() < endAt) await waitMs(80);
                    if (mountedRef.current) setActiveVideo(null);
                    now = performance.now();
                }

                // 컷신 일러스트 결정 (스킬 전용 일러스트 우선 -> 라스트/파이널/인연 자동 시전자 컷인)
                let illustrationUrl: string | undefined = undefined;
                if (skill && !video && isCutinTier && autoCutinMode !== 'off') {
                    if (skill.illustrationUrl) {
                        illustrationUrl = skill.illustrationUrl;
                    } else if (
                        skill.imageUrl &&
                        (skill.imageUrl.startsWith('http') || skill.imageUrl.startsWith('/') || skill.imageUrl.startsWith('data:'))
                    ) {
                        illustrationUrl = skill.imageUrl;
                    } else if (
                        autoCutinMode === 'last_and_final' ||
                        (autoCutinMode === 'final_only' && isFinalOrBondTier)
                    ) {
                        illustrationUrl =
                            caster.visualUrl ||
                            srcEntity.visualUrl ||
                            srcEntity.imageUrl ||
                            srcEntity.monsterData?.visualUrl ||
                            srcEntity.defaultVisualUrl;
                    }
                }

                const frameAnimation = skill?.frameAnimation?.enabled ? skill.frameAnimation : undefined;
                const resolvedTier = targeting.isSupport
                    ? 'BUFF'
                    : skill?.type === SkillType.DEBUFF
                    ? 'DEBUFF'
                    : (skill as any)?.isBondSkill
                    ? 'BOND'
                    : ((skill?.tier as ClassTier) || ClassTier.FIRST);

                // 컷인을 먼저 끝까지 보여 주고, 그다음에 이펙트와 피해가 전장에 나온다
                if (illustrationUrl) {
                    const cutinMs = fastMode ? 1100 : 1650;
                    combatVfxBus.emit({
                        id: `bg3_cutin_${Date.now()}`,
                        shinryokuType: (skill as any)?.shinryokuType || targeting.shinryokuType,
                        tier: resolvedTier,
                        isAoe: false,
                        attackerName: caster.name,
                        targetName: targets[0]?.name || '전장',
                        skillName: skill?.name || '전술 강타',
                        duration: cutinMs,
                        cutinMs,
                        illustrationUrl,
                        foe: caster.team === 'enemy',
                        quiet: true,
                        cutinOnly: true
                    });
                    await waitMs(cutinMs);
                    now = performance.now();
                }

                let vfxDuration = resolvedTier === ClassTier.FINAL || resolvedTier === 'BOND'
                    ? 1300
                    : resolvedTier === ClassTier.LAST
                    ? 1000
                    : fastMode
                    ? 600
                    : 920;

                let frameDelayMs: number | undefined;
                let hitDelayMs = 0;
                if (frameAnimation && frameAnimation.frames && frameAnimation.frames.length > 0) {
                    // 시전 동작이 있으면 정해 둔 타격 칸이 재생되는 순간에 이펙트를 시작한다
                    const isAllyCaster = caster.team === 'ally' && !caster.isSummon;
                    const ownPoseFrames = isAllyCaster && (skill as any)?.castPose ? Math.max(1, (skill as any)?.castPoseFrames || 4) : 0;
                    const weaponPose = isAllyCaster && !!weaponFxKind(caster.sourceEntity) && !!targets[0] && !targeting.isSupport && !isWeaponFxOff();
                    // 통합 프레임은 그림 안에 시전 동작이 들어 있어 별도 동작을 기다리지 않는다
                    const poseFrames = isCombined(frameAnimation) ? 0 : ownPoseFrames || (weaponPose ? 4 : 0);
                    hitDelayMs = targets[0] ? planHitDelayMs(frameAnimation, poseFrames, ownPoseFrames ? castMotionMs(ownPoseFrames) : ARMED_ATTACK_MS) : 0;
                    const plan = planFrameEffectTiming(frameAnimation, false, vfxDuration, hitDelayMs);
                    vfxDuration = plan.duration;
                    frameDelayMs = plan.frameDelayMs;
                    frameDelayMsPlanned = plan.frameDelayMs;
                    // 통합 프레임: 재생하는 동안 시전자를 숨기고 대상 쪽을 보게 한다
                    if (isCombined(frameAnimation) && targets[0]) {
                        // 시전자 자리에서 재생할 때만 숨긴다 (대상 위·날아감·뻗음이면 시전자는 그대로 보인다)
                        if (isCombinedAtCaster(frameAnimation)) {
                            const fromAt = now + plan.frameDelayMs;
                            hiddenWindowRef.current[caster.id] = { from: fromAt, until: fromAt + getFrameAnimDurationMs(frameAnimation) + 60 };
                        }
                        const faceAngle = Math.atan2(targets[0].y - caster.y, targets[0].x - caster.x);
                        setUnits(prev => prev.map(u => (u.id === caster.id ? { ...u, dir: facingOf(faceAngle) } : u)));
                    }
                }

                // 피격 대상(또는 AoE 중심)의 정확한 캔버스 화면 좌표(px) + 스킬 범위에 정확히 비례하는 VFX 크기 계산!
                const impactWorldX = targets.length === 1 ? targets[0].x : centerX;
                const impactWorldY = targets.length === 1 ? targets[0].y : centerY;
                const base = getTransform(true).scale / (cineRef.current.shot?.zoom || 1);
                const bigCast = resolvedTier === ClassTier.LAST || resolvedTier === ClassTier.FINAL || resolvedTier === 'BOND';
                const want = bigCast ? 1.3 : caster.isBoss ? 1.05 : fastMode ? 1.04 : skill ? 1.18 : 1.1;
                const lookUp = caster.isBoss || targets.some(x => x.isBoss) ? 60 : 20;
                playShot(
                    (caster.x + impactWorldX) / 2,
                    (caster.y + impactWorldY) / 2 - lookUp,
                    fitPairZoom((caster.x - impactWorldX) * base, (caster.y - impactWorldY) * base * tiltRef.current.now, viewportSize.w, viewportSize.h - hudRef.current.toTop - hudRef.current.toBottom, want),
                    Math.max(skill ? vfxDuration : 0, fastMode ? 420 : 760)
                );
                if (bigCast) dimRef.current = { ...dimRef.current, to: 0.26, until: performance.now() + vfxDuration };
                // 화면 효과는 카메라가 다가가 멈춘 자리에 맞춘다
                const { scale, offsetX, offsetY, tilt } = getTransform(true);
                const targetScreenPos = {
                    x: Math.max(48, Math.min(viewportSize.w - 48, offsetX + impactWorldX * scale)),
                    y: Math.max(48, Math.min(viewportSize.h - 48, offsetY + impactWorldY * scale * tilt - (tilted ? FX_LIFT * scale : 0)))
                };

                // 단일 스킬: 적 토큰보다 넉넉한 일정한 크기(190px) / 광역 스킬: 실제 스킬 범위(m)의 화면 px 크기 그대로!
                let vfxPixelSize = 190;
                if (targeting.shape === 'circle') {
                    vfxPixelSize = Math.round(Math.max(180, Math.min(920, metersToPx(targeting.aoeRadiusMeters) * 2 * scale)));
                } else if (targeting.shape === 'cone') {
                    vfxPixelSize = Math.round(Math.max(180, Math.min(920, metersToPx(targeting.rangeMeters) * 1.35 * scale)));
                } else if (targeting.shape === 'square') {
                    const maxDimM = Math.max(targeting.squareWidthMeters || 5, targeting.squareLengthMeters || 10);
                    vfxPixelSize = Math.round(Math.max(180, Math.min(920, metersToPx(maxDimM) * scale)));
                }

                // 클래스 등급이 높을수록 크게: 파이널이 타격 범위를 꽉 채우고, 그 아래 등급은 범위 안에서 작아진다
                const tierSizeRatio: Partial<Record<ClassTier, number>> = {
                    [ClassTier.FIRST]: 0.6,
                    [ClassTier.SECOND]: 0.73,
                    [ClassTier.LAST]: 0.86,
                    [ClassTier.FINAL]: 1
                };
                vfxPixelSize = Math.round(vfxPixelSize * (tierSizeRatio[skill?.tier as ClassTier] ?? 1));
                // 프레임 이펙트는 이펙트를 만들 때 정한 크기·위치 값이 이 상자에 비례해 줄어든다.
                // 단일 대상(136px × 등급 비율)처럼 너무 작은 상자에서는 이펙트가 점처럼 보이므로 최소 크기를 둔다
                if (frameAnimation && frameAnimation.playMode !== 'fullscreen') {
                    // 단일 대상은 더 크게(360px), 범위 스킬은 260px 이상
                    vfxPixelSize = Math.max(vfxPixelSize, targeting.shape === 'single' ? 360 : 260);
                }

                if (skill) effectEndRef.current = performance.now() + vfxDuration;
                combatVfxBus.emit({
                    id: `bg3_vfx_${Date.now()}`,
                    shinryokuType: (skill as any)?.shinryokuType || targeting.shinryokuType,
                    tier: resolvedTier,
                    isAoe: targeting.shape !== 'single',
                    attackerName: caster.name,
                    targetName: targets[0]?.name || '전장',
                    skillName: skill?.name || '전술 강타',
                    duration: vfxDuration,
                    vfxTheme: skill?.vfxTheme,
                    vfxColor: skill?.vfxColor || targeting.vfxColor,
                    vfxShape: skill?.vfxShape,
                    vfxScale: (skill as any)?.vfxScale,
                    frameAnimation,
                    foe: caster.team === 'enemy',
                    // 영상을 본 뒤에는 기술 이름 띠를 띄우지 않는다
                    quiet: !!video,
                    frameDelayMs,
                    targetScreenPos,
                    // 시전자 손·가슴 높이 (시전자 위 / 날아감 / 뻗음 방식에서 쓴다)
                    casterScreenPos: {
                        x: Math.max(24, Math.min(viewportSize.w - 24, offsetX + caster.x * scale)),
                        y: Math.max(24, Math.min(viewportSize.h - 24, offsetY + caster.y * scale * tilt - 18 * scale * (tilted ? BODY_SCALE : 1)))
                    },
                    vfxPixelSize
                });
            }

            // Layer B: On-Field Canvas Projectiles / Lunge / Slash Arc / AoE Ring
            // 아군의 주무기 연출: 근접 무기는 근접 기술에, 원거리 무기는 원거리 기술에만
            const fxKind = caster.team === 'ally' && !caster.isSummon && !combinedFx ? weaponFxKind(caster.sourceEntity) : null;
            const weaponKind = fxKind && isRangedWeaponFx(fxKind) === !!targeting.isRanged && (targeting.isRanged || targets[0]) ? fxKind : null;
            // 휘두르고 쏘는 소리 (보조 기술은 회복·보호막 숫자 소리만 낸다)
            if (!targeting.isSupport) playBattleSfx(attackSoundOf(weaponKind, !!skill, !!targeting.isRanged));
            // 무기를 손에 든 동작이 있으면 효과를 휘두르고 쏘는 순간에 맞춰 늦춘다
            let armedRanged = false;
            let armedMelee = false;
            // LPC 무기 파츠를 든 인물은 파츠의 무기 동작을 쓰고 게임 무기 그림은 덧그리지 않는다
            const lpcArmed = lpcAttackHasWeapon(caster.spriteUrl) || isUploadedSprite(caster.spriteUrl);
            if (weaponKind) {
                const grade = weaponGradeOf(caster.sourceEntity);
                const art = (caster.sourceEntity as any)?.customWeaponArt?.[weaponKind];
                loadWeaponFx(weaponKind, grade, art);
                const dest = targeting.isRanged && targets.length !== 1 ? { x: centerX, y: centerY } : { x: targets[0].x, y: targets[0].y };
                const startAt = performance.now();
                const angle = Math.atan2(dest.y - caster.y, dest.x - caster.x);
                // 무기 이펙트를 끄면 손에 든 무기 그림도 그리지 않는다
                if (!isWeaponFxOff() && !lpcArmed) swingMapRef.current[caster.id] = { kind: weaponKind, grade, art, start: startAt, angle };
                // 휘두르는 동안 상대 쪽을 본다
                setUnits(prev => prev.map(u => (u.id === caster.id ? { ...u, dir: facingOf(angle) } : u)));
                armedRanged = !isWeaponFxOff() && !!targeting.isRanged;
                armedMelee = !isWeaponFxOff() && !targeting.isRanged;
                const customFx = (caster.sourceEntity as any)?.customWeaponFx?.[weaponKind];
                if (customFx) getFxImage(customFx.url);
                if (!isWeaponFxOff()) weaponFxRef.current.push({
                    kind: weaponKind,
                    owner: caster.id,
                    art: customFx,
                    start: startAt + (targeting.isRanged ? 160 : 170),
                    flight: targeting.isRanged ? (fastMode ? 130 : 210) : 0,
                    from: { x: caster.x, y: caster.y - 12 },
                    to: { x: dest.x, y: dest.y - 12 },
                    color: (caster.sourceEntity as any)?.weaponFxColor
                });
            }

            // 무기 종류와 기술 거리가 맞지 않아도(근접 무기로 원거리 기술 등) 맨주먹이 아니라 든 무기 동작으로 나간다 (효과·탄은 기술 것 그대로)
            const poseWeapon = weaponKind || (fxKind && targets[0] && !targeting.isSupport && !isWeaponFxOff() ? fxKind : null);
            if (!weaponKind && poseWeapon) {
                const grade = weaponGradeOf(caster.sourceEntity);
                const art = (caster.sourceEntity as any)?.customWeaponArt?.[poseWeapon];
                loadWeaponFx(poseWeapon, grade, art);
                const aimAngle = Math.atan2(targets[0].y - caster.y, targets[0].x - caster.x);
                if (!lpcArmed) swingMapRef.current[caster.id] = { kind: poseWeapon, grade, art, start: performance.now(), angle: aimAngle };
                setUnits(prev => prev.map(u => (u.id === caster.id ? { ...u, dir: facingOf(aimAngle) } : u)));
            }

            // 개조실에서 올린 시전 동작이 있으면 아군 스킬에 한해 무기 동작 대신 쓴다 (보조 기술도 포함)
            const castPose: string | undefined = caster.team === 'ally' && !caster.isSummon && !combinedFx ? (skill as any)?.castPose : undefined;
            // 보스는 시트에 그 스킬의 동작 줄이 있으면 그것을 보여 준다 (강화 기술 포함)
            if (caster.team === 'enemy' && caster.isBoss) {
                const list: any[] = (caster.sourceEntity as any)?.skills || [];
                const index = list.findIndex(x => x?.name === (skill as any)?.name);
                const at = targets[0] || caster;
                if (index >= 0) bossCastRef.current[caster.id] = { start: performance.now(), index, count: list.length, angle: Math.atan2(at.y - caster.y, at.x - caster.x) };
            }
            // 공격 동작 (올린 시전 동작이 없는 보조 기술은 빼고)
            if (targets[0] && !combinedFx && (!targeting.isSupport || castPose)) {
                const armed = poseWeapon && !isWeaponFxOff() ? { style: heldMotionOf(poseWeapon), ms: ARMED_ATTACK_MS, weapon: poseWeapon } : {};
                const aim = Math.atan2(targets[0].y - caster.y, targets[0].x - caster.x);
                attackRef.current[caster.id] = { start: performance.now(), angle: aim, ranged: !!targeting.isRanged, ...armed, ...(castPose ? { castPose, castFrames: (skill as any)?.castPoseFrames || 4, ms: castMotionMs((skill as any)?.castPoseFrames || 4) } : {}) };
                if (castPose) setUnits(prev => prev.map(u => (u.id === caster.id ? { ...u, dir: facingOf(aim) } : u)));
            }

            if (combinedFx) {
                // 통합 프레임: 시전자 동작이 프레임 그림 안에 있으므로 돌진·탄 없이 아래에서 데미지 시점만 기다린다
            } else if (targeting.isRanged) {
                const destX = targets.length === 1 ? targets[0].x : centerX;
                const destY = targets.length === 1 ? targets[0].y : centerY;
                // 무기 효과가 날아가면 둥근 탄은 그리지 않는다
                if (!weaponKind || isWeaponFxOff()) projectilesRef.current.push({
                    id: `proj_${now}_${Math.random()}`,
                    sx: caster.x,
                    sy: caster.y - 12,
                    tx: destX,
                    ty: destY - 8,
                    color: targeting.vfxColor,
                    startTime: now,
                    duration: fastMode ? 170 : 280,
                    radius: targeting.shape !== 'single' ? 14 : 9
                });
                // 무기 효과는 늦게 떠나므로 닿을 때까지 기다린다
                await waitMs(armedRanged ? (fastMode ? 290 : 370) : (fastMode ? 160 : 260));
            } else if (targets[0]) {
                const dx = targets[0].x - caster.x;
                const dy = targets[0].y - caster.y;
                const len = Math.max(1, Math.hypot(dx, dy));
                lungeMapRef.current[caster.id] = {
                    dx: (dx / len) * 26,
                    dy: (dy / len) * 26,
                    until: performance.now() + 210
                };
                await waitMs(armedMelee ? (fastMode ? 170 : 210) : (fastMode ? 70 : 120));
            }

            // 프레임 이펙트가 있으면 정해 둔 시점(날아가 닿을 때 등)까지 기다렸다가 피격 연출과 데미지를 넣는다
            if (skill?.frameAnimation?.enabled && frameDelayMsPlanned !== undefined && targets[0]) {
                const wantMs = planImpactDelayMs(skill.frameAnimation, frameDelayMsPlanned);
                const spentMs = performance.now() - now;
                if (wantMs > spentMs) await waitMs(Math.min(4000, wantMs - spentMs));
            }

            // Impact slashes & AoE ring
            const impNow = performance.now();
            const elemKind = elementFxKindOf((skill as any)?.shinryokuType || targeting.shinryokuType);
            if (targeting.shape !== 'single') {
                explosionsRef.current.push({
                    id: `aoe_${impNow}_${Math.random()}`,
                    x: centerX,
                    y: centerY,
                    maxRadius: metersToPx(Math.max(2.6, targeting.aoeRadiusMeters)),
                    color: targeting.vfxColor,
                    startTime: impNow,
                    duration: 460
                });
                spawnParticles(centerX, centerY, targeting.vfxColor, 34, 4.4);
                triggerShake(11, 300);
                if (!targeting.isSupport) addGroundMark(groundMarksRef.current, /^(fire|lightning|sun)/.test(String(elemKind)) ? 'scorch' : 'crack', centerX, centerY, Math.min(210, metersToPx(Math.max(2.4, targeting.aoeRadiusMeters)) * 0.8));
            } else if (caster.isBoss && targets[0] && !targeting.isSupport) addGroundMark(groundMarksRef.current, 'crack', targets[0].x, targets[0].y + 8, 95);

            // 개조실에서 올린 속성 효과가 있으면 기본 속성 효과 대신 쓴다
            const customHit = caster.team === 'ally' && !caster.isSummon && !targeting.isSupport ? (caster.sourceEntity as any)?.customElementFx : undefined;
            if (customHit) getFxImage(customHit.url);

            // 속성 + 클래스 단계 부가 효과
            const tierFx = !customHit && caster.team === 'ally' && !caster.isSummon
                ? tierFxOf((skill as any)?.shinryokuType || targeting.shinryokuType, (skill as any)?.tier, (caster.sourceEntity as any)?.classTier)
                : null;
            if (tierFx) {
                targets.forEach(t => tierFxRef.current.push({ ...tierFx, x: t.x, y: t.y + 12, start: impNow, color: (caster.sourceEntity as any)?.weaponFxColor }));
            }

            targets.forEach(t => {
                const ang = Math.atan2(t.y - caster.y, t.x - caster.x);
                slashArcsRef.current.push({
                    id: `slash_${impNow}_${t.id}`,
                    x: t.x,
                    y: t.y,
                    angle: ang,
                    color: targeting.vfxColor,
                    startTime: impNow,
                    duration: 320,
                    scale: caster.isBoss ? 1.45 : 1.15
                });
                hitFlashRef.current[t.id] = impNow + 220;
                if (!targeting.isSupport && t.id !== caster.id) hurtRef.current[t.id] = { start: impNow, angle: ang };
                impactFlashesRef.current.push({ x: t.x, y: t.y - 14, color: targeting.vfxColor, startTime: impNow, duration: 170, size: caster.isBoss ? 62 : 46 });
                const push = targeting.isSupport ? 0 : t.isBoss ? 6 : caster.isBoss ? 34 : 22;
                knockRef.current[t.id] = { dx: Math.cos(ang) * push, dy: Math.sin(ang) * push, start: impNow, dur: 300 };
                spawnParticles(t.x, t.y, targeting.vfxColor, 18, 3.5);
                // 속성별 효과 (화염=불길, 빙결=얼음 조각, 전격=번개, 광휘=빛기둥, 암흑=검은 소용돌이 …)
                if (customHit && t.id !== caster.id) {
                    customHitFxRef.current.push({ art: customHit, x: t.x, y: t.y - 16, start: impNow, size: caster.isBoss || targeting.shape !== 'single' ? 130 : 100, flip: t.x < caster.x });
                } else if (elemKind && !targeting.isSupport) {
                    if (elementFxRef.current.length > 40) elementFxRef.current.splice(0, elementFxRef.current.length - 40);
                    elementFxRef.current.push(makeElementFx(elemKind, t.x, t.y, impNow, caster.isBoss || targeting.shape !== 'single'));
                    if (!fastMode) pushElementParticles(particlesRef.current, elemKind, t.x, t.y);
                }
            });
            if (!targeting.isSupport) triggerShake(caster.isBoss ? 14 : 9, 240);
            hitStopUntilRef.current = impNow + (fastMode ? 35 : 95);
            // 피해 숫자를 읽을 틈을 준 뒤에 다음 차례로 넘어간다
            if (skill) effectEndRef.current = Math.max(effectEndRef.current, impNow + (fastMode ? 350 : 800));
        },
        [fastMode, spawnParticles, triggerShake, getTransform, viewportSize, playShot]
    );

    // Check victory / defeat
    const checkBattleOutcome = useCallback(
        (nextUnits: Bg3Unit[], curRound: number): boolean => {
            if (battleEndedRef.current) return true;
            const aliveEnemies = nextUnits.filter(u => u.team === 'enemy' && u.hp > 0);
            const aliveAllies = nextUnits.filter(u => u.team === 'ally' && u.hp > 0);
            const playerUnitCheck = nextUnits.find(u => u.isPlayer);
            const isPlayerKo = Boolean(playerUnitCheck && playerUnitCheck.hp <= 0);
            if (aliveEnemies.length === 0 && !isPlayerKo) {
                battleEndedRef.current = 'victory';
                setBattleEnded('victory');
                // 마지막 한 대: 잠깐 멈췄다가 VICTORY 띠
                const endNow = performance.now();
                hitStopUntilRef.current = endNow + 320;
                const showLast = cineOnRef.current && !fastMode && !!lastKillRef.current;
                if (lastKillRef.current) playShot(lastKillRef.current.x, lastKillRef.current.y - 30, 1.45, 4000);
                battleEndFxRef.current = { kind: 'victory', at: endNow + (showLast ? 700 : 180) };
                setBannerMsg('🏆 모든 적을 격파하고 전장을 완전히 제압했습니다!');
                const playerUnit = nextUnits.find(u => u.isPlayer);
                const compHps: Record<string, number> = {};
                const compMps: Record<string, number> = {};
                const compStatuses: Record<string, any[]> = {};
                nextUnits.forEach(u => {
                    if (u.sourceCompanionId) {
                        compHps[u.sourceCompanionId] = Math.max(0, u.hp);
                        compMps[u.sourceCompanionId] = Math.max(0, u.mp);
                        compStatuses[u.sourceCompanionId] = Array.isArray((u.sourceEntity as any)?.statusEffects)
                            ? [...(u.sourceEntity as any).statusEffects]
                            : [];
                    }
                });
                window.setTimeout(() => {
                    onComplete({
                        bossForms: bossFormsSeen(nextUnits),
                        isVictory: true,
                        turns: curRound,
                        playerFinalHp: playerUnit ? Math.max(1, playerUnit.hp) : Math.max(1, character.stats.hp || 1),
                        playerFinalMp: playerUnit ? Math.max(0, playerUnit.mp) : Math.max(0, character.stats.mp || 0),
                        companionFinalHps: compHps,
                        companionFinalMps: compMps,
                        defeatedEnemyCount: nextUnits.filter(u => u.team === 'enemy' && u.hp <= 0).length,
                        usedSkillsByUnit: usedSkillsByUnitRef.current,
                        attackCountByUnit: attackCountByUnitRef.current,
                        playerFinalStatusEffects: playerUnit && Array.isArray((playerUnit.sourceEntity as any)?.statusEffects)
                            ? [...(playerUnit.sourceEntity as any).statusEffects]
                            : [...(character.statusEffects || [])],
                        companionFinalStatusEffects: compStatuses,
                        preRolledLoot: [...preRolledLootRef.current]
                    });
                }, showLast ? 1600 : 900);
                return true;
            }
            if (aliveAllies.length === 0 || isPlayerKo) {
                battleEndedRef.current = 'defeat';
                setBattleEnded('defeat');
                battleEndFxRef.current = { kind: 'defeat', at: performance.now() + 120 };
                if (playerUnitCheck) playShot(playerUnitCheck.x, playerUnitCheck.y - 20, 1.3, 4000);
                setBannerMsg(isPlayerKo ? '💀 플레이어가 전투불능이 되어 패배했습니다...' : '💀 아군 부대가 전멸했습니다...');
                const playerUnit = nextUnits.find(u => u.isPlayer);
                const compHps: Record<string, number> = {};
                const compMps: Record<string, number> = {};
                const compStatuses: Record<string, any[]> = {};
                nextUnits.forEach(u => {
                    if (u.sourceCompanionId) {
                        compHps[u.sourceCompanionId] = Math.max(0, u.hp);
                        compMps[u.sourceCompanionId] = Math.max(0, u.mp);
                        compStatuses[u.sourceCompanionId] = Array.isArray((u.sourceEntity as any)?.statusEffects)
                            ? [...(u.sourceEntity as any).statusEffects]
                            : [];
                    }
                });
                window.setTimeout(() => {
                    onComplete({
                        bossForms: bossFormsSeen(nextUnits),
                        isVictory: false,
                        turns: curRound,
                        playerFinalHp: 0,
                        playerFinalMp: playerUnit ? Math.max(0, playerUnit.mp) : Math.max(0, character.stats.mp || 0),
                        companionFinalHps: compHps,
                        companionFinalMps: compMps,
                        defeatedEnemyCount: nextUnits.filter(u => u.team === 'enemy' && u.hp <= 0).length,
                        usedSkillsByUnit: usedSkillsByUnitRef.current,
                        attackCountByUnit: attackCountByUnitRef.current,
                        playerFinalStatusEffects: playerUnit && Array.isArray((playerUnit.sourceEntity as any)?.statusEffects)
                            ? [...(playerUnit.sourceEntity as any).statusEffects]
                            : [...(character.statusEffects || [])],
                        companionFinalStatusEffects: compStatuses
                    });
                }, 900);
                return true;
            }
            return false;
        },
        [onComplete]
    );

    const detonateDestructibleObstacle = useCallback(
        (obs: Bg3Obstacle, triggerUnit?: Bg3Unit, consumeCasterId?: string) => {
            const idx = arena.obstacles.findIndex(o => o.id === obs.id);
            if (idx === -1) return;
            arena.obstacles.splice(idx, 1);
            setConsumedFortTick(t => t + 1);

            const radiusM = obs.explosionRadiusMeters || 4.5;
            const radiusPx = metersToPx(radiusM);
            const effect = obs.explosionEffect || 'fire';
            const color = effect === 'fire' ? '#f97316' : effect === 'ice' ? '#38bdf8' : '#a855f7';

            explosionsRef.current.push({
                id: `dest_${obs.id}_${Date.now()}`,
                x: obs.x,
                y: obs.y,
                maxRadius: radiusPx,
                color,
                startTime: performance.now(),
                duration: 560
            });
            spawnParticles(obs.x, obs.y, color, 34, 4.6);
            triggerShake(14, 360);
            if (effect !== 'mana') addGroundMark(groundMarksRef.current, effect === 'fire' ? 'scorch' : 'crack', obs.x, obs.y, radiusPx * 0.7);

            const refMaxHp = triggerUnit?.maxHp || 1200;
            const nextUnits = unitsRef.current.map(u => {
                const actionLock = consumeCasterId && u.id === consumeCasterId ? { hasAction: false, remainingMeters: 0 } : {};
                if (u.hp <= 0) return consumeCasterId && u.id === consumeCasterId ? { ...u, ...actionLock } : u;
                if (distPx(u.x, u.y, obs.x, obs.y) > radiusPx) {
                    return consumeCasterId && u.id === consumeCasterId ? { ...u, ...actionLock } : u;
                }
                if (effect === 'mana') {
                    const hpGain = Math.max(40, Math.round(u.maxHp * 0.1));
                    const mpGain = Math.max(20, Math.round(u.maxMp * 0.2));
                    const nextHp = Math.min(u.maxHp, u.hp + hpGain);
                    const nextMp = Math.min(u.maxMp, u.mp + mpGain);
                    if (u.sourceEntity && (u.sourceEntity as any).stats) {
                        (u.sourceEntity as any).stats.hp = nextHp;
                        (u.sourceEntity as any).stats.mp = nextMp;
                    }
                    addFloatText(u.x, u.y - 30, `⚡ +${formatCompactKorean(hpGain)} HP · +${formatCompactKorean(mpGain)} MP`, '#c084fc', 1.15);
                    return {
                        ...u,
                        ...actionLock,
                        hp: nextHp,
                        mp: nextMp
                    };
                }
                const pct = effect === 'fire' ? 0.14 : 0.10;
                const dmg = Math.max(effect === 'fire' ? 120 : 90, Math.round(Math.max(u.maxHp, refMaxHp) * pct));
                const bossClamp = clampBossHp(u, Math.max(0, u.hp - dmg));
                const nextHp = bossClamp.hp;
                if (u.sourceEntity && (u.sourceEntity as any).stats) {
                    (u.sourceEntity as any).stats.hp = nextHp;
                }
                const stun = effect === 'ice' && u.team === 'enemy' ? Math.max(1, u.stunnedTurns) : u.stunnedTurns;
                addFloatText(
                    u.x,
                    u.y - 30,
                    effect === 'ice' && u.team === 'enemy' ? `❄️ -${formatCompactKorean(dmg)} (빙결!)` : `💥 -${formatCompactKorean(dmg)}`,
                    color,
                    1.2
                );
                return { ...u, ...actionLock, ...bossClamp, stunnedTurns: stun };
            });

            unitsRef.current = nextUnits;
            setUnits(nextUnits);
            setSurfaces(prev => [
                ...prev.slice(-10),
                {
                    id: `surf_dest_${Date.now()}_${Math.random()}`,
                    x: obs.x,
                    y: obs.y,
                    radius: Math.min(115, radiusPx * 0.72),
                    type: effect === 'fire' ? 'fire' : effect === 'ice' ? 'water' : 'holy',
                    turns: 3
                }
            ]);

            const msg =
                effect === 'fire'
                    ? `💥 [${obs.label}] 폭발! 반경 ${radiusM}m 내 모든 유닛에게 화염 피해 및 화염 지대 생성!`
                    : effect === 'ice'
                        ? `❄️ [${obs.label}] 파쇄! 반경 ${radiusM}m 내 적군 빙결 기절 및 수면 지대 생성!`
                        : `⚡ [${obs.label}] 해방! 반경 ${radiusM}m 내 유닛 HP +10% / MP +20% 회복!`;
            setBannerMsg(msg);
            pushCombatLog(msg, effect === 'mana' ? 'heal' : 'dmg', roundNum);
            checkBattleOutcome(nextUnits, roundNum);
        },
        [arena.obstacles, roundNum, pushCombatLog, checkBattleOutcome, addFloatText, spawnParticles, triggerShake, setUnits]
    );

    const handleLiveRetreat = useCallback(() => {
        const curUnits = unitsRef.current;
        const playerUnit = curUnits.find(u => u.isPlayer);
        const compHps: Record<string, number> = {};
        const compMps: Record<string, number> = {};
        const compStatuses: Record<string, any[]> = {};
        curUnits.forEach(u => {
            if (u.sourceCompanionId) {
                compHps[u.sourceCompanionId] = Math.max(0, u.hp);
                compMps[u.sourceCompanionId] = Math.max(0, u.mp);
                compStatuses[u.sourceCompanionId] = Array.isArray((u.sourceEntity as any)?.statusEffects)
                    ? [...(u.sourceEntity as any).statusEffects]
                    : [];
            }
        });
        onComplete({
            bossForms: bossFormsSeen(unitsRef.current),
            isVictory: false,
            isRetreat: true,
            turns: roundNum,
            playerFinalHp: playerUnit ? Math.max(1, playerUnit.hp) : Math.max(1, character.stats.hp || 1),
            playerFinalMp: playerUnit ? Math.max(0, playerUnit.mp) : Math.max(0, character.stats.mp || 0),
            companionFinalHps: compHps,
            companionFinalMps: compMps,
            defeatedEnemyCount: curUnits.filter(u => u.team === 'enemy' && u.hp <= 0).length,
            usedSkillsByUnit: usedSkillsByUnitRef.current,
            attackCountByUnit: attackCountByUnitRef.current,
            playerFinalStatusEffects: playerUnit && Array.isArray((playerUnit.sourceEntity as any)?.statusEffects)
                ? [...(playerUnit.sourceEntity as any).statusEffects]
                : [...(character.statusEffects || [])],
            companionFinalStatusEffects: compStatuses
        });
    }, [onComplete, roundNum, character]);

    // Smooth walk / jump animation
    const animateMove = useCallback(
        async (unitId: string, tx: number, ty: number, isJump = false, path?: Array<{ x: number; y: number }>, opts?: { ms?: number; free?: boolean; group?: boolean }) => {
            const cur = unitsRef.current.find(u => u.id === unitId);
            if (!cur) return;
            // 장애물을 돌아가는 경로가 있으면 꺾이는 지점마다 나눠 걷는다 (이동력도 경로 길이만큼 소모)
            const legs = !isJump && path && path.length > 1 ? path : [{ x: tx, y: ty }];
            let d = 0;
            let lx = cur.x;
            let ly = cur.y;
            for (const p of legs) {
                d += distPx(lx, ly, p.x, p.y);
                lx = p.x;
                ly = p.y;
            }
            const lastFrom = legs.length > 1 ? legs[legs.length - 2] : { x: cur.x, y: cur.y };
            const dir = calcDir(tx - lastFrom.x, ty - lastFrom.y);
            const totalDur = opts?.ms ?? (fastMode ? Math.min(760, Math.max(160, d * 1.1)) : Math.min(1700, Math.max(320, d * 2.4)));
            let sx = cur.x;
            let sy = cur.y;
            let lastWalk: WalkAnim | null = null;
            for (const p of legs) {
                const legLen = distPx(sx, sy, p.x, p.y);
                const legDur = Math.max(40, totalDur * (d > 0 ? legLen / d : 1));
                lastWalk = {
                    unitId,
                    sx,
                    sy,
                    tx: p.x,
                    ty: p.y,
                    isJump,
                    startTime: performance.now(),
                    duration: legDur
                };
                if (opts?.group) groupWalkRef.current[unitId] = lastWalk;
                else walkAnimRef.current = lastWalk;
                await waitMs(legDur);
                sx = p.x;
                sy = p.y;
            }
            // 걷는 그림을 바로 치우면 새 위치가 화면에 반영되기 전 한두 프레임 동안 출발점으로 되돌아가 보인다(순간이동처럼).
            // 새 위치가 반영될 때까지 도착점에 붙여 둔다.
            {
                const mine = lastWalk;
                const t0 = performance.now();
                const release = () => {
                    const u = unitsRef.current.find(x => x.id === unitId);
                    const landed = !u || (Math.abs(u.x - tx) < 0.5 && Math.abs(u.y - ty) < 0.5);
                    if (landed || performance.now() - t0 > 600) {
                        if (walkAnimRef.current === mine) walkAnimRef.current = null;
                        if (groupWalkRef.current[unitId] === mine) delete groupWalkRef.current[unitId];
                    } else requestAnimationFrame(release);
                };
                requestAnimationFrame(release);
            }
            const steppedFortIdx = arena.obstacles.findIndex(
                o => o.kind === 'fort' && distPx(tx, ty, o.x, o.y) <= o.radius + 26
            );
            const steppedFort = steppedFortIdx !== -1 ? arena.obstacles[steppedFortIdx] : null;
            let fortHealAmt = 0;
            if (steppedFort) {
                fortHealAmt = Math.max(1, Math.round((cur.maxHp * (steppedFort.healPct || 15)) / 100));
                arena.obstacles.splice(steppedFortIdx, 1);
                setConsumedFortTick(t => t + 1);
            }
            commitUnits(prev =>
                prev.map(u => {
                    if (u.id !== unitId) return u;
                    const nextHp = steppedFort ? Math.min(u.maxHp, u.hp + fortHealAmt) : u.hp;
                    if (steppedFort && u.sourceEntity && (u.sourceEntity as any).stats) {
                        (u.sourceEntity as any).stats.hp = nextHp;
                    }
                    return {
                        ...u,
                        x: tx,
                        y: ty,
                        dir,
                        hp: nextHp,
                        // 점프 애니메이션은 밀쳐짐·합류 같은 강제 이동에도 쓰이므로 이동력은 여기서 빼지 않는다 (도약은 핸들러에서 차감)
                        remainingMeters: isJump || opts?.free ? u.remainingMeters : Math.max(0, +(u.remainingMeters - pxToMeters(d)).toFixed(1)),
                        hasBonusAction: isJump ? false : u.hasBonusAction
                    };
                })
            );
            if (steppedFort) {
                const isAlly = cur.team === 'ally';
                addFloatText(
                    tx,
                    ty - 32,
                    `🏰 ${isAlly ? '전술 요새 사용!' : '적 전술 요새 사용!'} +${formatCompactKorean(fortHealAmt)} HP (소멸)`,
                    isAlly ? '#fde68a' : '#fb7185',
                    1.15
                );
                pushCombatLog(
                    `🏰 [${cur.name}]이(가) 1회성 [${steppedFort.label}]을(를) 사용하여 HP +${formatCompactKorean(fortHealAmt)} 회복 후 요새가 소멸했습니다.`,
                    'heal',
                    roundNum
                );
            }
            if (isJump) {
                explosionsRef.current.push({
                    id: `jmp_${Date.now()}`,
                    x: tx,
                    y: ty,
                    maxRadius: 56,
                    color: '#38bdf8',
                    startTime: performance.now(),
                    duration: 340
                });
                spawnParticles(tx, ty, '#7dd3fc', 16, 2.8);
            }
        },
        [fastMode, spawnParticles]
    );

    /** 달려서 옮기기: 이동력은 쓰지 않고, 지도 돌진과 같은 먼지·속도선·잔상을 붙인다 */
    const dashTo = async (unitId: string, x: number, y: number, path?: Array<{ x: number; y: number }>, free = false, color: string | null = null) => {
        const stopFx = playDashFx(color);
        dashUnitRef.current = unitId;
        try {
            await animateMove(unitId, x, y, false, path, { ms: fastMode ? 160 : 300, free });
        } finally {
            dashUnitRef.current = null;
            stopFx();
        }
    };

    // Ask BG3 Reaction (Parry + Counter)
    const askReactionParry = useCallback(
        (defender: Bg3Unit, attacker: Bg3Unit, incomingDamage: number): Promise<boolean> => {
            if (autoBattle || (companionAuto && !defender.isPlayer)) return Promise.resolve(true);
            return new Promise<boolean>(resolve => {
                setReactionPrompt({ defender, attacker, incomingDamage, resolve });
            });
        },
        [autoBattle, companionAuto]
    );

    // Execute attack or skill at world point (or target unit)
    const executeCombatAction = useCallback(
        async (
            caster: Bg3Unit,
            targetX: number,
            targetY: number,
            skill: Skill | null,
            explicitTarget?: Bg3Unit,
            fromAi = false
        ) => {
            if (caster.isPlayer) {
                const struck = explicitTarget?.team === 'enemy' ? explicitTarget
                    : unitsRef.current.filter(u => u.team === 'enemy' && u.hp > 0 && distPx(u.x, u.y, targetX, targetY) < metersToPx(3))[0];
                if (struck) playerTargetRef.current = struck.id;
            }
            if ((!fromAi && isBusyRef.current) || battleEnded) return false;
            const targeting = getBg3SkillTargeting(caster, skill);
            const mpCost = skill?.mpCost || 0;
            if (skill && (skill as any).isBondSkill) {
                const bondMp = checkSkillParticipantsMp(skill, character, caster.sourceEntity as any);
                if (!bondMp.isAllowed) {
                    if (!fromAi) setBannerMsg(bondMp.reason || '인연 스킬 마력이 부족합니다!');
                    return false;
                }
            } else if (mpCost > caster.mp) {
                if (!fromAi) setBannerMsg(`MP가 부족합니다! (필요 MP ${mpCost})`);
                return false;
            }

            // 아군 스킬 숙련도 & 무기 숙련도 누적 기록
            if (caster.team === 'ally') {
                const actorKey = caster.isPlayer ? 'player' : caster.sourceCompanionId || caster.id;
                attackCountByUnitRef.current[actorKey] = (attackCountByUnitRef.current[actorKey] || 0) + 1;
                if (skill?.name) {
                    if (!usedSkillsByUnitRef.current[actorKey]) usedSkillsByUnitRef.current[actorKey] = {};
                    usedSkillsByUnitRef.current[actorKey][skill.name] =
                        (usedSkillsByUnitRef.current[actorKey][skill.name] || 0) + 1;
                }
            }

            // Summon / Ninja Clone Skill -> 전장에 실제 독립 아군 유닛으로 소환!
            if (targeting.isSummon && skill) {
                setBusySafe(true);
                const spawned = createBg3SummonUnits(caster, skill, targetX, targetY, arenaW, arenaH);
                await emitDualLayerVfx(caster, spawned, targetX, targetY, skill, targeting);
                setUnits(prev => [
                    ...prev.map(u => (u.id === caster.id ? { ...u, mp: Math.max(0, u.mp - mpCost), hasAction: false, remainingMeters: 0 } : u)),
                    ...spawned
                ]);
                setInitiativeOrder(prev => [...prev, ...spawned.map(s => s.id)]);
                spawned.forEach(s => {
                    addFloatText(s.x, s.y - 26, `✨ ${s.name} 소환!`, '#38bdf8', 1.15);
                    spawnParticles(s.x, s.y, '#38bdf8', 22, 3.2);
                });
                const msg = `🌀 ${caster.name}이(가) [${skill.name}] 발동! ${spawned.map(s => s.name).join(', ')} 전장 합류 (${spawned[0]?.summonTurnsLeft || 3}턴)`;
                setBannerMsg(msg);
                pushCombatLog(msg, 'heal', roundNum);
                setActionMode('move');
                setSelectedSkill(null);
                if (!fromAi) setBusySafe(false);
                return true;
            }

            // Pure Teleport / Movement Skill -> 장애물·기회공격 무시하고 지정 위치로 즉시 순간이동!
            if (targeting.isTeleport && skill) {
                const dM = pxToMeters(distPx(caster.x, caster.y, targetX, targetY));
                if (dM > targeting.rangeMeters + 0.35) {
                    if (!fromAi) setBannerMsg(`이동 사거리 초과! (최대 ${targeting.rangeMeters.toFixed(1)}m / 선택 ${dM.toFixed(1)}m)`);
                    return false;
                }
                if (!isPointWalkable(targetX, targetY, caster.id, arena.obstacles, unitsRef.current, arenaW, arenaH)) {
                    if (!fromAi) setBannerMsg('해당 위치로 순간이동할 수 없습니다! (장애물 또는 유닛 겹침)');
                    return false;
                }
                setBusySafe(true);
                const faceDir: Bg3Unit['dir'] = targetX >= caster.x ? 'right' : 'left';
                // 퍼스트 클래스 이동 스킬: 장애물을 돌아 빠르게 달려간다 (지도 돌진과 같은 연출)
                if (targeting.isDashMove) {
                    const movePlan = planBg3Move(caster, targetX, targetY, targeting.rangeMeters, arena.obstacles, unitsRef.current, arenaW, arenaH);
                    if (!movePlan) {
                        if (!fromAi) { setBannerMsg('그곳까지 달려갈 길이 없습니다!'); setBusySafe(false); }
                        return false;
                    }
                    addFloatText(caster.x, caster.y - 32, '💨 이동!', '#38bdf8', 1.2);
                    await dashTo(caster.id, movePlan.end.x, movePlan.end.y, movePlan.path.points, true, getMoveSkillColor(skill, caster.element));
                    setUnits(prev =>
                        prev.map(u => {
                            if (u.id !== caster.id) return u;
                            const nextMp = Math.max(0, u.mp - mpCost);
                            if (u.sourceEntity && (u.sourceEntity as any).stats) {
                                (u.sourceEntity as any).stats.mp = nextMp;
                            }
                            return { ...u, x: movePlan.end.x, y: movePlan.end.y, dir: faceDir, mp: nextMp, hasAction: false };
                        })
                    );
                    cameraTargetRef.current = { x: movePlan.end.x, y: movePlan.end.y };
                    const moveMsg = `💨 ${caster.name}이(가) [${skill.name}] 발동! 빠르게 내달립니다.`;
                    setBannerMsg(moveMsg);
                    pushCombatLog(moveMsg, 'info', roundNum);
                    setActionMode('move');
                    setSelectedSkill(null);
                    if (!fromAi) setBusySafe(false);
                    return true;
                }
                spawnParticles(caster.x, caster.y, targeting.vfxColor, 26, 4.0);
                playMoveSound('blinkOut');
                playMoveSound('blinkIn', 0.17);
                addFloatText(caster.x, caster.y - 32, '⚡ 순간이동!', '#c084fc', 1.2);
                setUnits(prev =>
                    prev.map(u => {
                        if (u.id !== caster.id) return u;
                        const nextMp = Math.max(0, u.mp - mpCost);
                        if (u.sourceEntity && (u.sourceEntity as any).stats) {
                            (u.sourceEntity as any).stats.mp = nextMp;
                        }
                        return { ...u, x: targetX, y: targetY, dir: faceDir, mp: nextMp, hasAction: false };
                    })
                );
                cameraTargetRef.current = { x: targetX, y: targetY };
                spawnParticles(targetX, targetY, '#fde047', 28, 4.2);
                addFloatText(targetX, targetY - 34, `✨ ${skill.name}`, '#e9d5ff', 1.15);
                const msg = `⚡ ${caster.name}이(가) [${skill.name}] 발동! (${dM.toFixed(1)}m 순간이동)`;
                setBannerMsg(msg);
                pushCombatLog(msg, 'info', roundNum);
                setActionMode('move');
                setSelectedSkill(null);
                if (!fromAi) setBusySafe(false);
                return true;
            }

            // Support skill (Heal / MP Recov / Resurrection / Mana Shield / Cleanse / Buff) — SSOT 정규 엔진 100% 연동
            if (targeting.isSupport && skill) {
                setBusySafe(true);
                const isResurrectSkill = isBg3ResurrectionSkill(skill);
                const alliesPool = unitsRef.current.filter(u => u.team === caster.team && (isResurrectSkill ? true : u.hp > 0));
                const affected =
                    targeting.shape !== 'single'
                        ? alliesPool.filter(a => distPx(a.x, a.y, targetX, targetY) <= metersToPx(targeting.aoeRadiusMeters) + 4)
                        : [explicitTarget && explicitTarget.team === caster.team ? explicitTarget : (isResurrectSkill ? alliesPool.find(a => a.hp <= 0) || caster : caster)];
                const finalTargets = affected.length > 0 ? affected : [caster];

                await emitDualLayerVfx(caster, finalTargets, targetX, targetY, skill, targeting);

                const revivedIds: string[] = [];
                const collectedLogs: string[] = [];
                const isAoeSupport = targeting.shape !== 'single';

                const nextSupportUnits = unitsRef.current.map(u => {
                    let next = { ...u };
                    if (u.id === caster.id) {
                        // 스킬 사용 시 잔여 이동 거리 0으로 고정 (스킬 사용 후 추가 이동 불가)
                        next = { ...next, mp: Math.max(0, next.mp - mpCost), hasAction: false, remainingMeters: 0 };
                        if (next.sourceEntity && (next.sourceEntity as any).stats) {
                            (next.sourceEntity as any).stats.mp = next.mp;
                        }
                    }
                    if (finalTargets.some(t => t.id === u.id)) {
                        const res = applyBg3SkillBuffs(caster, next, skill, isAoeSupport);
                        next = res.unit;
                        collectedLogs.push(...res.logs);
                        if (res.revived) {
                            revivedIds.push(next.id);
                            addFloatText(next.x, next.y - 34, `✨ 부활! +${formatCompactKorean(res.healAmount)} HP`, '#fde047', 1.25);
                            spawnParticles(next.x, next.y, '#fde047', 28, 3.6);
                        } else if (res.healAmount > 0) {
                            addFloatText(next.x, next.y - 26, `+${formatCompactKorean(res.healAmount)} HP`, '#4ade80', 1.15);
                        }
                        if (res.mpGain > 0) {
                            addFloatText(next.x, next.y - 40, `+${formatCompactKorean(res.mpGain)} MP`, '#38bdf8', 1.05);
                        }
                        if (res.shieldGain > 0) {
                            addFloatText(next.x, next.y - 46, `🛡️ +${formatCompactKorean(res.shieldGain)}`, '#38bdf8', 1.1);
                        }
                        if (!res.revived && res.healAmount === 0 && res.buffApplied) {
                            addFloatText(next.x, next.y - 26, `✨ ${skill.name}`, '#fde047', 1.05);
                        }
                    }
                    return next;
                });
                setUnits(nextSupportUnits);

                // 라운드 도중 부활한 동료는 즉시 이니셔티브 순서에 재합류
                if (revivedIds.length > 0) {
                    setInitiativeOrder(prev => {
                        const missing = revivedIds.filter(id => !prev.includes(id));
                        return missing.length > 0 ? [...prev, ...missing] : prev;
                    });
                }

                const surf = createBg3SurfaceFromSkill(targetX, targetY, targeting.shinryokuType);
                if (surf) setSurfaces(prev => [...prev.slice(-10), surf]);

                const supMsg = collectedLogs[0] || `✨ ${caster.name}의 [${skill.name}] 발동! (${finalTargets.length}명 적용)`;
                setBannerMsg(supMsg);
                if (collectedLogs.length > 0) {
                    collectedLogs.forEach(l => pushCombatLog(l, 'heal', roundNum));
                } else {
                    pushCombatLog(supMsg, 'heal', roundNum);
                }
                setActionMode('move');
                setSelectedSkill(null);
                if (!fromAi) setBusySafe(false);
                return true;
            }

            // Offensive / Debuff targeting (Single / Target Circle / Variable Cone / Rotated Square OBB)
            const enemiesAlive = unitsRef.current.filter(u => u.team !== caster.team && u.hp > 0);
            let targets: Bg3Unit[] = [];
            if (targeting.shape === 'single') {
                const picked =
                    explicitTarget && explicitTarget.team !== caster.team && explicitTarget.hp > 0
                        ? explicitTarget
                        : enemiesAlive.find(e => distPx(e.x, e.y, targetX, targetY) <= e.radius + 26);
                if (!picked) {
                    setBannerMsg('공격할 적을 클릭하세요.');
                    return false;
                }
                if (pxToMeters(distPx(caster.x, caster.y, picked.x, picked.y)) > targeting.rangeMeters + 0.6) {
                    setBannerMsg(`사거리 밖입니다! (최대 ${targeting.rangeMeters.toFixed(1)}m)`);
                    return false;
                }
                if (!hasBg3LineOfSight(caster.x, caster.y, picked.x, picked.y, arena.obstacles)) {
                    setBannerMsg('🧱 장애물에 시야가 막혔습니다.');
                    return false;
                }
                targets = [picked];
            } else if (targeting.shape === 'circle') {
                if (pxToMeters(distPx(caster.x, caster.y, targetX, targetY)) > targeting.rangeMeters + 0.8) {
                    setBannerMsg(`스킬 사거리 밖입니다! (최대 ${targeting.rangeMeters.toFixed(1)}m)`);
                    return false;
                }
                if (!hasBg3LineOfSight(caster.x, caster.y, targetX, targetY, arena.obstacles)) {
                    setBannerMsg('🧱 장애물에 시야가 막혀 그 위치를 지정할 수 없습니다!');
                    return false;
                }
                const rPx = metersToPx(targeting.aoeRadiusMeters);
                targets = enemiesAlive.filter(e => distPx(e.x, e.y, targetX, targetY) <= rPx + 4);
                if (targets.length === 0) {
                    setBannerMsg('범위 안에 적이 없습니다.');
                    return false;
                }
            } else if (targeting.shape === 'square') {
                const wPx = metersToPx(targeting.squareWidthMeters || 5);
                const lPx = metersToPx(targeting.squareLengthMeters || 10);
                targets = enemiesAlive.filter(e => isPointInSquareZone(caster.x, caster.y, targetX, targetY, wPx, lPx, e.x, e.y, 4));
                if (targets.length === 0) {
                    setBannerMsg('직사각형(Square) 범위 안에 적이 없습니다.');
                    return false;
                }
            } else {
                // Variable-angle Cone
                const maxPx = metersToPx(targeting.rangeMeters);
                targets = enemiesAlive.filter(e =>
                    isPointInConeZone(caster.x, caster.y, targetX, targetY, maxPx, targeting.coneAngleDeg || 60, e.x, e.y, 4)
                );
                if (targets.length === 0) {
                    setBannerMsg('부채꼴(Cone) 범위 안에 적이 없습니다.');
                    return false;
                }
            }

            setBusySafe(true);
            const aimX = targets.length === 1 ? targets[0].x : targetX;
            const aimY = targets.length === 1 ? targets[0].y : targetY;
            const faceDir = calcDir(aimX - caster.x, aimY - caster.y);

            const isPureDebuffSkill = skill?.type === SkillType.DEBUFF;

            // QTE (JUST IMPACT 타이밍 바 — 수동 공격 스킬 시전 시 발동, 상단 QTE 토글로 ON/OFF 가능)
            const qteRes =
                skill && !isPureDebuffSkill && caster.team === 'ally'
                    ? await runQteIfEnabled(skill.name, fromAi || autoBattle)
                    : { grade: 'GOOD' as const, mult: 1.0, extraBreak: 0, mpPaybackPct: 0 };
            if (qteRes.grade === 'JUST') {
                addFloatText(caster.x, caster.y - 44, '⚡ JUST IMPACT! (×1.25 · 브레이크+1)', '#fde047', 1.25);
                pushCombatLog(`⚡ [QTE JUST IMPACT!] ${caster.name}의 [${skill?.name}] 위력 1.25배 + MP 20% 페이백!`, 'heal', roundNum);
            } else if (qteRes.grade === 'MISS') {
                addFloatText(caster.x, caster.y - 44, 'MISS TIMING (×0.85)', '#94a3b8', 0.95);
            }

            // 인연 스킬 발동 시: 파트너 스프라이트가 시전자 옆으로 딱 붙어 합류 + 양측 visualUrl 듀얼 합체 컷인 배너 발동!
            const bondCompId = (skill as any)?.isBondSkill ? (skill as any)?.companionId : undefined;
            if (bondCompId && skill) {
                setBondGauges(prev => ({ ...prev, [bondCompId]: 0 }));
                const partnerUnit = unitsRef.current.find(u => u.sourceCompanionId === bondCompId && u.hp > 0);
                const partnerObj = (character.companions || []).find(c => c.id === bondCompId);
                setBondCutIn({
                    skillName: skill.name,
                    casterName: caster.name,
                    casterVisualUrl: caster.visualUrl,
                    partnerName: partnerUnit?.name || partnerObj?.name || '인연 동료',
                    partnerVisualUrl: partnerUnit?.visualUrl || partnerObj?.visualUrl
                });
                window.setTimeout(() => setBondCutIn(null), 1450);

                // 파트너 스프라이트를 시전자 바로 옆(x+30, y)으로 돌진 합체!
                if (partnerUnit) {
                    const joinX = Math.max(48, Math.min(arenaW - 48, caster.x + 30));
                    const joinY = Math.max(48, Math.min(arenaH - 48, caster.y));
                    await animateMove(partnerUnit.id, joinX, joinY, true);
                    spawnParticles((caster.x + joinX) / 2, caster.y, '#f472b6', 28, 3.8);
                    addFloatText((caster.x + joinX) / 2, caster.y - 36, `💞 인연 공명! [${skill.name}]`, '#f472b6', 1.25);
                }
                pushCombatLog(`💞 [인연 합체기 발동!] ${caster.name} × ${partnerUnit?.name || partnerObj?.name || '동료'}의 [${skill.name}]!`, 'heal', roundNum);
            }

            // [돌진(Dash) / 텔레포트(Teleport) 이동 연계 공격!]
            const liveCasterInit = unitsRef.current.find(u => u.id === caster.id) || caster;
            const rawMoveMode = skill?.zoneConfig?.movementMode;
            const skillMoveMode = rawMoveMode === 'teleport' && !canTeleportAttack(skill?.tier) ? 'dash' : rawMoveMode;
            let casterAfterMoveX = liveCasterInit.x;
            let casterAfterMoveY = liveCasterInit.y;
            if ((skillMoveMode === 'dash' || skillMoveMode === 'teleport') && !isPureDebuffSkill) {
                const angToAim = Math.atan2(aimY - liveCasterInit.y, aimX - liveCasterInit.x);
                const standoffPx = targets.length === 1 ? (targets[0].radius || 22) + (liveCasterInit.radius || 20) + 6 : 24;
                const distToAim = distPx(liveCasterInit.x, liveCasterInit.y, aimX, aimY);
                const moveDist = Math.max(0, distToAim - standoffPx);
                const landX = Math.max(48, Math.min(arenaW - 48, liveCasterInit.x + Math.cos(angToAim) * moveDist));
                const landY = Math.max(48, Math.min(arenaH - 48, liveCasterInit.y + Math.sin(angToAim) * moveDist));

                if (skillMoveMode === 'dash') {
                    spawnParticles(liveCasterInit.x, liveCasterInit.y, '#38bdf8', 16, 3.4);
                    addFloatText(liveCasterInit.x, liveCasterInit.y - 32, '💨 돌진!', '#38bdf8', 1.15);
                    // 돌진도 장애물을 뚫지 않고 돌아서 간다
                    const dashPlan = planBg3Move(liveCasterInit, landX, landY, 999, arena.obstacles, unitsRef.current, arenaW, arenaH);
                    if (dashPlan) {
                        await dashTo(liveCasterInit.id, dashPlan.end.x, dashPlan.end.y, dashPlan.path.points, false, getMoveSkillColor(skill, liveCasterInit.element));
                        casterAfterMoveX = dashPlan.end.x;
                        casterAfterMoveY = dashPlan.end.y;
                    } else {
                        await dashTo(liveCasterInit.id, landX, landY, undefined, false, getMoveSkillColor(skill, liveCasterInit.element));
                        casterAfterMoveX = landX;
                        casterAfterMoveY = landY;
                    }
                    spawnParticles(casterAfterMoveX, casterAfterMoveY, '#38bdf8', 18, 3.8);
                    pushCombatLog(`💨 ${liveCasterInit.name}이(가) [${skill?.name}] 돌진 이동 공격!`, 'info', roundNum);
                } else {
                    // 텔레포트: 장애물·기회공격 무시하고 즉시 순간이동!
                    spawnParticles(liveCasterInit.x, liveCasterInit.y, getMoveSkillColor(skill, liveCasterInit.element) || '#c084fc', 24, 4.0);
                    playMoveSound('blinkOut');
                    playMoveSound('blinkIn', 0.17);
                    addFloatText(liveCasterInit.x, liveCasterInit.y - 32, '⚡ 순간이동!', '#c084fc', 1.15);
                    // 한 칸에 바로 옮기지 않고 아주 빠르게 미끄러져 가서(이동력은 쓰지 않음) 갑자기 사라졌다 나타나는 어색함을 줄인다
                    await animateMove(liveCasterInit.id, landX, landY, false, undefined, { ms: fastMode ? 110 : 180, free: true });
                    commitUnits(prev => prev.map(u => (u.id === liveCasterInit.id ? { ...u, dir: faceDir } : u)));
                    cameraTargetRef.current = { x: landX, y: landY };
                    spawnParticles(landX, landY, '#fde047', 26, 4.2);
                    addFloatText(landX, landY - 36, '⚡ 텔레포트 타격!', '#fde047', 1.2);
                    pushCombatLog(`⚡ ${liveCasterInit.name}이(가) [${skill?.name}] 텔레포트 순간이동 공격!`, 'info', roundNum);
                    casterAfterMoveX = landX;
                    casterAfterMoveY = landY;
                }
            }

            let updatedUnits = unitsRef.current;
            let totalDmg = 0;
            let kills = 0;
            let comboBanner = '';
            const comboSurfaceOps: Bg3SurfaceOp[] = [];
            let anyCritByAlly = false;

            try {
                await emitDualLayerVfx({ ...liveCasterInit, x: casterAfterMoveX, y: casterAfterMoveY }, targets, aimX, aimY, skill, targeting);

                const effectiveMpCost = Math.max(0, Math.round(mpCost * (1 - qteRes.mpPaybackPct)));
                updatedUnits = unitsRef.current.map(u => {
                    if (u.id === caster.id) {
                        const nextMp = Math.max(0, u.mp - effectiveMpCost);
                        if (u.sourceEntity && (u.sourceEntity as any).stats) {
                            (u.sourceEntity as any).stats.mp = nextMp;
                        }
                        return {
                            ...u,
                            x: casterAfterMoveX,
                            y: casterAfterMoveY,
                            dir: faceDir,
                            mp: nextMp,
                            hasAction: false,
                            // 일반 공격·스킬 사용 후에는 잔여 이동 거리를 0으로 고정 (공격 후 추가 이동 불가)
                            remainingMeters: 0
                        };
                    }
                    if (bondCompId && u.sourceCompanionId === bondCompId) {
                        const nextCompMp = Math.max(0, u.mp - mpCost);
                        if (u.sourceEntity && (u.sourceEntity as any).stats) {
                            (u.sourceEntity as any).stats.mp = nextCompMp;
                        }
                        return { ...u, mp: nextCompMp };
                    }
                    return u;
                });

                for (const target of targets) {
                    const curTargetObj = updatedUnits.find(u => u.id === target.id) || target;
                    const curCasterObj = updatedUnits.find(u => u.id === caster.id) || liveCasterInit;

                    // 순수 디버프 스킬: CTRL 저항 판정 + 정규 디버프/상태이상 SSOT 적용
                    if (isPureDebuffSkill && skill) {
                        const debRes = applyBg3SkillDebuffs(curCasterObj, curTargetObj, skill);
                        debRes.logs.forEach(l => pushCombatLog(l, debRes.resisted ? 'info' : 'warn', roundNum));
                        if (debRes.resisted) {
                            addFloatText(target.x, target.y - 26, '🛡️ 저항!', '#94a3b8', 1.05);
                        } else if (debRes.applied) {
                            addFloatText(target.x, target.y - 26, `💀 ${skill.name}`, '#f43f5e', 1.1);
                        }
                        updatedUnits = updatedUnits.map(u => (u.id === target.id ? debRes.unit : u));
                        continue;
                    }

                    const res = calculateBg3Damage(curCasterObj, curTargetObj, skill, arena.obstacles, surfacesRef.current, character);
                // 최종강화 [집중 융합]: 광역 스킬로 적 1명만 적중 시 배율 적용 ({ multiplier, logTag } 객체 안전 분해!)
                const focusRes = skill ? getFocusFusionDamageMultiplier(skill, targets.length) : { multiplier: 1, logTag: '' };
                const focusMult = typeof focusRes === 'number' ? focusRes : (focusRes?.multiplier || 1);
                let finalDmg = Math.max(1, Math.round(res.damage * qteRes.mult * focusMult));
                if (focusMult > 1) {
                    pushCombatLog(`🎯 [집중 융합] 발동! 단일 대상 피해 ×${focusMult.toFixed(2)}`, 'heal', roundNum);
                }
                if (res.affinityEffect && res.affinityEffect.includes('약점')) {
                    addFloatText(curTargetObj.x, curTargetObj.y - 68, `⚡ 속성 약점!`, '#fde047', 0.95);
                }
                if (Array.isArray(res.additionalLogs) && res.additionalLogs.length > 0) {
                    res.additionalLogs.forEach(l => pushCombatLog(l, 'dmg', roundNum));
                }
                if (res.isCrit && curCasterObj.team === 'ally') anyCritByAlly = true;

                // 신력 브레이크 게이지 차감 (약점 신력 타격 시 -1, QTE JUST 시 추가 -1!)
                const atkElem = targeting.shinryokuType || curCasterObj.element;
                const defElem = curTargetObj.element || '무속성';
                const aff = SHINRYOKU_AFFINITY[atkElem];
                if (aff && defElem !== '무속성' && !res.isMiss) {
                    if (aff.strong?.includes(defElem)) {
                        addFloatText(curTargetObj.x, curTargetObj.y - 74, `⚡ 신력상성 우위 (${atkElem} ▶ ${defElem})`, '#38bdf8', 0.92);
                        pushCombatLog(`[신력상성] ${atkElem} ▶ ${defElem} (상성 우위)`, 'info', roundNum);
                    } else if (aff.weak?.includes(defElem)) {
                        addFloatText(curTargetObj.x, curTargetObj.y - 74, `⚠️ 신력상성 열세 (${atkElem} ◀ ${defElem})`, '#f87171', 0.92);
                        pushCombatLog(`[신력상성] ${atkElem} ◀ ${defElem} (상성 열세)`, 'warn', roundNum);
                    }
                }
                const isWeakHit = isShinryokuWeaknessHit(atkElem, curTargetObj.element);
                const breakDmg = (isWeakHit ? 1 : 0) + (isWeakHit ? qteRes.extraBreak : 0);
                if (breakDmg > 0 && curTargetObj.sourceEntity && !res.isMiss) {
                    const defMaxBrk =
                        curTargetObj.team === 'ally'
                            ? getAllyMaxBreakGauge(character, curTargetObj.sourceEntity as any)
                            : getEnemyMaxBreakGauge(curTargetObj.sourceEntity as any);
                    const brkRes = applyShinryokuBreakHit(curTargetObj.sourceEntity as any, breakDmg, defMaxBrk);
                    if (brkRes.triggeredBreak) {
                        addFloatText(curTargetObj.x, curTargetObj.y - 60, '💥 신력 브레이크! (피해 1.5배)', '#fbbf24', 1.35);
                        spawnParticles(curTargetObj.x, curTargetObj.y, '#fbbf24', 30, 4.5);
                        triggerShake(14, 340);
                        pushCombatLog(brkRes.log.trim(), 'warn', roundNum);
                        finalDmg = Math.round(finalDmg * 1.5);
                    } else if (brkRes.log) {
                        addFloatText(curTargetObj.x, curTargetObj.y - 52, `🛡️ 약점! 실드 -${breakDmg}`, '#38bdf8', 0.95);
                    }
                    updatedUnits = updatedUnits.map(u =>
                        u.id === curTargetObj.id
                            ? {
                                  ...u,
                                  breakGauge: (curTargetObj.sourceEntity as any).breakGauge ?? u.breakGauge,
                                  stunnedTurns: brkRes.triggeredBreak ? Math.max(1, u.stunnedTurns) : u.stunnedTurns
                              }
                            : u
                    );
                }

                if (res.isMiss) {
                    addFloatText(target.x, target.y - 24, 'MISS', '#94a3b8', 1.0);
                    continue;
                }

                const latestTarget = updatedUnits.find(u => u.id === target.id) || curTargetObj;
                const latestCaster = updatedUnits.find(u => u.id === caster.id) || curCasterObj;
                const beforeHp = latestTarget.hp || 0;

                // 정규 보호막(CombatShieldService) + 불멸 환생/UNDEAD 사망방지 일괄 처리
                const dmgApplied = applyBg3DamageWithShieldAndRevival(latestTarget, finalDmg);
                let hpDmg = dmgApplied.hpDamage;
                let nextTargetUnit = dmgApplied.unit;
                let nextCasterUnit = latestCaster;

                // 최종강화 [신력 여진]: 적중 후 추가 폭발 여진 피해 ({ hasAftershock, aftershockDamage } 객체 안전 분해!)
                const echoRes = skill && nextTargetUnit.hp > 0 ? getEchoAftershockDamage(skill, hpDmg) : { hasAftershock: false, aftershockDamage: 0 };
                const echoDmg = typeof echoRes === 'number' ? echoRes : (echoRes?.hasAftershock ? echoRes.aftershockDamage : 0);
                if (echoDmg > 0) {
                    const echoApplied = applyBg3DamageWithShieldAndRevival(nextTargetUnit, echoDmg);
                    nextTargetUnit = echoApplied.unit;
                    hpDmg += echoApplied.hpDamage;
                    addFloatText(target.x, target.y - 54, `🌊 신력 여진 -${formatCompactKorean(echoApplied.hpDamage)}`, '#a855f7', 1.1);
                    pushCombatLog(`🌊 [신력 여진] ${target.name}에게 추가 여진 피해 -${formatCompactKorean(echoApplied.hpDamage)}!`, 'dmg', roundNum);
                }

                if (dmgApplied.shieldAbsorbed > 0) {
                    addFloatText(target.x, target.y - 44, `🛡️ 보호막 -${formatCompactKorean(dmgApplied.shieldAbsorbed)}`, '#38bdf8', 1.0);
                }
                dmgApplied.logs.forEach(l => pushCombatLog(l, dmgApplied.revived ? 'heal' : 'info', roundNum));
                if (dmgApplied.revived) {
                    addFloatText(target.x, target.y - 54, `✨ 불사/환생 발동!`, '#fde047', 1.25);
                    spawnParticles(target.x, target.y, '#fde047', 26, 3.6);
                }

                totalDmg += hpDmg;
                if (res.comboName) {
                    comboBanner = res.comboName;
                    const comboColor = res.comboColor || '#38bdf8';
                    addFloatText(target.x, target.y - 48, res.comboName, comboColor, 1.2);
                    spawnParticles(target.x, target.y, comboColor, 22, 3.8);
                    pushCombatLog(`[원소 콤보] ${res.comboName} → ${target.name}`, 'warn', roundNum);
                }
                if (res.surfaceOp) comboSurfaceOps.push(res.surfaceOp);
                addFloatText(
                    target.x,
                    target.y - 22,
                    `${res.isCrit ? 'CRIT! ' : ''}-${formatCompactKorean(hpDmg)}`,
                    res.isCrit ? '#fde047' : '#fb7185',
                    res.isCrit ? 1.3 : 1.05,
                    hpDmg,
                    target.id
                );
                if (res.isCrit) {
                    critAtRef.current = performance.now();
                    hitStopUntilRef.current = performance.now() + (fastMode ? 50 : 150);
                    addGroundMark(groundMarksRef.current, 'crack', target.x, target.y + 8, target.isBoss ? 110 : 62);
                    shakeRef.current = { intensity: 15, until: performance.now() + 340 };
                }

                // 공격 스킬 부가 디버프/상태이상 SSOT 적용
                if (skill && nextTargetUnit.hp > 0) {
                    const secDeb = applyBg3SkillDebuffs(nextCasterUnit, nextTargetUnit, skill);
                    if (secDeb.applied) {
                        nextTargetUnit = secDeb.unit;
                        secDeb.logs.forEach(l => pushCombatLog(l, 'warn', roundNum));
                    }
                }
                if (res.stunsTarget && nextTargetUnit.hp > 0) {
                    nextTargetUnit = { ...nextTargetUnit, stunnedTurns: Math.max(nextTargetUnit.stunnedTurns, 1) };
                }

                // 신화/마계 피격·타격 옵션 (ABSORB/DEMONIZE/CURSE_SPREAD/REFLECT) & 장비 상태이상(processEquipmentOnHit)
                const postHook = applyBg3PostAttackHooks(nextCasterUnit, nextTargetUnit, { damage: hpDmg, isCrit: res.isCrit });
                nextCasterUnit = postHook.attacker;
                nextTargetUnit = postHook.target;
                postHook.logs.forEach(l => pushCombatLog(l, 'info', roundNum));

                // 패시브 흡혈 & 반사 처리
                const lifestealHeal = nextCasterUnit.passiveLifestealPct > 0 ? Math.round((hpDmg * nextCasterUnit.passiveLifestealPct) / 100) : 0;
                const reflectDmg = nextTargetUnit.passiveReflectPct > 0 ? Math.round((hpDmg * nextTargetUnit.passiveReflectPct) / 100) : 0;
                if (lifestealHeal > 0 && nextCasterUnit.hp > 0) {
                    nextCasterUnit = { ...nextCasterUnit, hp: Math.min(nextCasterUnit.maxHp, nextCasterUnit.hp + lifestealHeal) };
                    addFloatText(nextCasterUnit.x, nextCasterUnit.y - 26, `🩸 +${formatCompactKorean(lifestealHeal)}`, '#4ade80', 0.95);
                }
                if (reflectDmg > 0 && nextCasterUnit.hp > 0) {
                    const refRes = applyBg3DamageWithShieldAndRevival(nextCasterUnit, reflectDmg);
                    nextCasterUnit = refRes.unit;
                    addFloatText(nextCasterUnit.x, nextCasterUnit.y - 40, `⚡ 반사 -${formatCompactKorean(reflectDmg)}`, '#f43f5e', 0.95);
                }

                if (beforeHp > 0 && nextTargetUnit.hp <= 0) {
                    kills += 1;
                    spawnKillBurst(target);
                }

                updatedUnits = updatedUnits.map(u => {
                    if (u.id === target.id) return nextTargetUnit;
                    if (u.id === caster.id) return nextCasterUnit;
                    return u;
                });
            }

            // [Item #3] 공격 + 버프 복합 스킬인 경우 범위 내 아군에게 정규 SSOT 버프/회복/마나쉴드/정화 적용!
            const hasAttackBuff =
                skill &&
                (skill.type === SkillType.PHYSICAL || skill.type === SkillType.MAGIC) &&
                ((Array.isArray(skill.buffEffects) && skill.buffEffects.length > 0) ||
                    skill.finalEnhanceData?.addedEffect?.type === 'buff' ||
                    /\[버프:|BUFF:|MANA_SHIELD|마나\s*쉴드/i.test(skill.effectFormula || ''));
            if (hasAttackBuff && skill) {
                const buffAllies = updatedUnits.filter(u => {
                    if (u.team !== caster.team || u.hp <= 0) return false;
                    // [FIX] 단일 물리/마법 + 버프 스킬은 버프가 전체 아군에 퍼지지 않고 무조건 시전자 본인에게만 적용!
                    if (targeting.shape === 'single') {
                        return u.id === caster.id;
                    }
                    if (u.id === caster.id) return true;
                    if (targeting.shape === 'circle') {
                        return distPx(u.x, u.y, aimX, aimY) <= metersToPx(targeting.aoeRadiusMeters) + 4;
                    }
                    if (targeting.shape === 'cone') {
                        return isPointInConeZone(caster.x, caster.y, aimX, aimY, metersToPx(targeting.rangeMeters), targeting.coneAngleDeg || 60, u.x, u.y, 4);
                    }
                    if (targeting.shape === 'square') {
                        return isPointInSquareZone(caster.x, caster.y, aimX, aimY, metersToPx(targeting.squareWidthMeters || 5), metersToPx(targeting.squareLengthMeters || 10), u.x, u.y, 4);
                    }
                    return u.id === caster.id;
                });

                const effectiveBuffSkill: Skill =
                    skill.finalEnhanceData?.addedEffect?.type === 'buff' && (!skill.buffEffects || skill.buffEffects.length === 0)
                        ? {
                              ...skill,
                              buffEffects: [
                                  {
                                      type: 'STAT_BOOST',
                                      targetStat: skill.finalEnhanceData.addedEffect.stat || 'STR',
                                      value: skill.finalEnhanceData.addedEffect.value || 15
                                  } as any
                              ]
                          }
                        : skill;

                const latestCasterForBuff = updatedUnits.find(u => u.id === caster.id) || caster;
                const isAoeComposite = targeting.shape !== 'single';
                const compLogs: string[] = [];

                updatedUnits = updatedUnits.map(u => {
                    if (!buffAllies.some(a => a.id === u.id)) return u;
                    const bRes = applyBg3SkillBuffs(latestCasterForBuff, u, effectiveBuffSkill, isAoeComposite);
                    compLogs.push(...bRes.logs);
                    if (bRes.healAmount > 0) addFloatText(u.x, u.y - 34, `+${formatCompactKorean(bRes.healAmount)} HP`, '#4ade80', 1.0);
                    if (bRes.shieldGain > 0) addFloatText(u.x, u.y - 46, `🛡️ +${formatCompactKorean(bRes.shieldGain)}`, '#38bdf8', 1.05);
                    if (bRes.buffApplied && bRes.healAmount === 0) addFloatText(u.x, u.y - 26, `✨ ${skill.name}`, '#fde047', 1.05);
                    return bRes.unit;
                });
                if (compLogs.length > 0) {
                    compLogs.forEach(l => pushCombatLog(l, 'heal', roundNum));
                } else {
                    pushCombatLog(`✨ [${skill.name}] 부가 버프가 아군 ${buffAllies.length}명에게 적용되었습니다!`, 'heal', roundNum);
                }
            }

            if (anyCritByAlly) {
                chargeBondGauges(10);
            }

            // [탈것 몬스터 자동 협공!] 장착한 탈것이 있는 아군이 공격(기본/스킬) 시 턴당 정확히 1회만 뛰어나오며 자동 추가 공격!
            const mountTurnKey = `${roundNum}:${turnIdx}:${caster.id}`;
            if (caster.team === 'ally' && caster.mountEntity && !isPureDebuffSkill && mountAttackedTurnKeyRef.current !== mountTurnKey) {
                mountAttackedTurnKeyRef.current = mountTurnKey;
                const mount = caster.mountEntity;
                const liveMountTarget =
                    targets.map(t => updatedUnits.find(u => u.id === t.id)).find(u => u && u.hp > 0) ||
                    updatedUnits
                        .filter(u => u.team === 'enemy' && u.hp > 0)
                        .sort((a, b) => distPx(caster.x, caster.y, a.x, a.y) - distPx(caster.x, caster.y, b.x, b.y))[0];

                if (liveMountTarget) {
                    mountDashAnimsRef.current.push({
                        id: `mnt_${Date.now()}_${Math.random()}`,
                        mountName: mount.name,
                        visualUrl: caster.mountVisualUrl || (mount as any).monsterData?.visualUrl || mount.visualUrl || (mount as any).appearance,
                        sx: caster.x - 16,
                        sy: caster.y - 8,
                        tx: liveMountTarget.x,
                        ty: liveMountTarget.y,
                        startTime: performance.now(),
                        duration: 780
                    });

                    const mountAttackSkills = (mount.skills || []).filter(
                        s => (s.type === SkillType.PHYSICAL || s.type === SkillType.MAGIC) && (s.mpCost || 0) <= (mount.stats?.mp || 9999)
                    );
                    const chosenMountSkill =
                        mountAttackSkills.length > 0 && Math.random() < 0.65
                            ? mountAttackSkills[Math.floor(Math.random() * mountAttackSkills.length)]
                            : undefined;

                    const mCalc = calculateDamage(mount as any, liveMountTarget.sourceEntity as any, chosenMountSkill, character);
                    const rawMountDmg = Math.max(25, Math.round((mCalc.damage || 30) + (mCalc.additionalDamage || []).reduce((s, a) => s + (a.damage || 0), 0)));
                    const mBeforeHp = liveMountTarget.hp;
                    const mApplied = applyBg3DamageWithShieldAndRevival(liveMountTarget, rawMountDmg);
                    totalDmg += mApplied.hpDamage;

                    spawnParticles(liveMountTarget.x, liveMountTarget.y, '#34d399', 18, 3.6);
                    addFloatText(
                        liveMountTarget.x,
                        liveMountTarget.y - 44,
                        `🐎 ${mount.name} ${chosenMountSkill ? `[${chosenMountSkill.name}] ` : '협공 '}-${formatCompactKorean(mApplied.hpDamage)}`,
                        '#34d399',
                        1.15
                    );
                    pushCombatLog(
                        `🐎 [탈것 협공] ${caster.name}의 탈것 [${mount.name}]이(가) 뛰어나와 ${liveMountTarget.name}에게 ${formatCompactKorean(mApplied.hpDamage)} 피해!`,
                        'dmg',
                        roundNum
                    );
                    if (mBeforeHp > 0 && mApplied.unit.hp <= 0) {
                        kills += 1;
                        spawnKillBurst(liveMountTarget);
                    }
                    updatedUnits = updatedUnits.map(u => (u.id === liveMountTarget.id ? mApplied.unit : u));
                }
            }

            // 콤보로 인한 지면 변화(변환·소멸·확산) → 그다음 이번 스킬이 남기는 지면
            //   (기본 공격은 지면을 남기지 않는다: 매 타격마다 웅덩이가 쌓이는 것을 방지)
            const newPool = skill ? createBg3SurfaceFromSkill(aimX, aimY, targeting.shinryokuType) : null;
            if (comboSurfaceOps.length > 0 || newPool) {
                const nextSurfaces = applyBg3SurfaceOps(surfacesRef.current, comboSurfaceOps);
                const finalSurfaces = newPool ? [...nextSurfaces.slice(-10), newPool] : nextSurfaces;
                surfacesRef.current = finalSurfaces;
                setSurfaces(finalSurfaces);
            }

            commitUnits(updatedUnits);
            const atkMsg = `${caster.name}의 [${skill?.name || caster.weaponLabel || '기본 공격'}]! 총 ${formatCompactKorean(totalDmg)} 피해${
                kills > 0 ? ` (💀 ${kills}명 처치!)` : ''
            }${comboBanner ? ` · ${comboBanner}` : ''}`;
            setBannerMsg(atkMsg);
            pushCombatLog(atkMsg, 'dmg', roundNum);
            } catch (combatErr) {
                console.error('[Bg3ArenaCanvas] executeCombatAction error:', combatErr);
                commitUnits(prev =>
                    prev.map(u =>
                        u.id === caster.id
                            ? { ...u, x: casterAfterMoveX, y: casterAfterMoveY, hasAction: false, remainingMeters: 0 }
                            : u
                    )
                );
            } finally {
                setActionMode('move');
                setSelectedSkill(null);
                if (!fromAi) setBusySafe(false);
            }

            checkBattleOutcome(unitsRef.current, roundNum);
            return true;
        },
        [
            battleEnded,
            arena.obstacles,
            character,
            roundNum,
            setBusySafe,
            emitDualLayerVfx,
            askReactionParry,
            addFloatText,
            spawnKillBurst,
            checkBattleOutcome,
            commitUnits
        ]
    );

    // Handle BG3 Shove (Bonus Action)
    const executeShove = useCallback(
        async (caster: Bg3Unit, target: Bg3Unit) => {
            if (!caster.hasBonusAction || isBusy) return;
            if (pxToMeters(distPx(caster.x, caster.y, target.x, target.y)) > 2.8) {
                setBannerMsg('밀치기는 2.6m 이내의 인접한 적에게만 사용할 수 있습니다!');
                return;
            }
            setIsBusy(true);
            const shoveRes = resolveBg3Shove(caster, target, arena.obstacles, surfacesRef.current, arenaW, arenaH);
            await animateMove(target.id, shoveRes.newX, shoveRes.newY, true);
            triggerShake(9, 240);

            let updatedUnits = unitsRef.current.map(u => {
                if (u.id === caster.id) return { ...u, hasBonusAction: false };
                if (u.id === target.id) {
                    const bossClamp = clampBossHp(u, Math.max(0, u.hp - shoveRes.bonusDamage));
                    const nextHp = bossClamp.hp;
                    if (u.hp > 0 && nextHp <= 0) spawnKillBurst({ ...u, x: shoveRes.newX, y: shoveRes.newY });
                    return { ...u, x: shoveRes.newX, y: shoveRes.newY, ...bossClamp };
                }
                return u;
            });
            addFloatText(
                shoveRes.newX,
                shoveRes.newY - 28,
                shoveRes.bonusDamage > 0 ? `💥 ${shoveRes.reason} -${formatCompactKorean(shoveRes.bonusDamage)}` : `💥 ${shoveRes.reason}`,
                '#fb923c',
                1.15
            );
            setUnits(updatedUnits);
            setBannerMsg(`💥 ${caster.name}이(가) ${target.name}을(를) 밀쳐냈습니다! (${shoveRes.reason})`);
            setActionMode('move');
            setIsBusy(false);
            checkBattleOutcome(updatedUnits, roundNum);
        },
        [isBusy, arena.obstacles, animateMove, triggerShake, spawnKillBurst, addFloatText, checkBattleOutcome, roundNum]
    );

    // Advance Initiative Turn
    // fromIdx: 여러 유닛이 한 번에 행동했을 때 마지막으로 행동한 순서
    const advanceTurn = useCallback((fromIdx?: unknown) => {
        if (battleEnded) return;
        let alive = unitsRef.current.filter(u => u.hp > 0);
        if (checkBattleOutcome(unitsRef.current, roundNum)) return;

        let nextIdx = (typeof fromIdx === 'number' ? fromIdx : turnIdx) + 1;
        let nextOrder = initiativeOrder;
        let nextRound = roundNum;

        while (nextIdx < nextOrder.length) {
            const candidate = alive.find(u => u.id === nextOrder[nextIdx]);
            if (candidate) break;
            nextIdx++;
        }

        if (nextIdx >= nextOrder.length) {
            // New Round!
            nextRound = roundNum + 1;
            nextOrder = buildBg3Initiative(alive);
            nextIdx = 0;

            // Tick buffs, surfaces, passive turn effects (CombatUtils.processTurnStart & processPassiveTurnEffects), role MP regen, and reset action economy
            setSurfaces(prev => prev.map(s => ({ ...s, turns: s.turns - 1 })).filter(s => s.turns > 0));
            const roundLogs: string[] = [];
            const working = [...unitsRef.current];
            for (let idx = 0; idx < working.length; idx++) {
                const u = working[idx];
                if (u.hp <= 0) continue;

                // 1. 지형 회복 / 화염 지면 (전술 요새는 1회성 사용 후 소멸)
                let terrainHeal = 0;
                const consumedRoundForts: string[] = [];
                arena.obstacles.forEach(o => {
                    if (o.healPct && distPx(u.x, u.y, o.x, o.y) <= o.radius + 26) {
                        terrainHeal = Math.max(terrainHeal, Math.round((u.maxHp * o.healPct) / 100));
                        if (o.kind === 'fort') {
                            consumedRoundForts.push(o.id);
                        }
                    }
                });
                if (consumedRoundForts.length > 0) {
                    for (let fi = arena.obstacles.length - 1; fi >= 0; fi--) {
                        if (consumedRoundForts.includes(arena.obstacles[fi].id)) {
                            arena.obstacles.splice(fi, 1);
                        }
                    }
                    setConsumedFortTick(t => t + 1);
                    roundLogs.push(`🏰 [${u.name}]이(가) 전술 요새 효과를 받아 해당 요새가 소멸했습니다.`);
                }
                // 지면 지속 효과: 화염·독·작열·감전·파편 피해 / 성역 회복 / 달빛 MP / 진흙·빙결·돌풍 이동력
                const surfFx = getBg3SurfaceTurnEffect(u, surfacesRef.current);
                if (terrainHeal > 0) addFloatText(u.x, u.y - 24, `+${formatCompactKorean(terrainHeal)} HP`, '#4ade80', 0.95);
                surfFx.texts.forEach((t, ti) => addFloatText(u.x, u.y - 24 - ti * 14, t.text, t.color, 0.95));
                if (surfFx.texts.length > 0) {
                    roundLogs.push(`🌋 [${u.name}] 지면 효과: ${surfFx.texts.map(t => t.text).join(' · ')}`);
                }

                // 2. 소환수 수명 차감
                const nextSummonTurns = u.isSummon ? (u.summonTurnsLeft ?? 1) - 1 : undefined;
                if (u.isSummon && (nextSummonTurns ?? 0) <= 0) {
                    addFloatText(u.x, u.y - 26, `💨 ${u.name} 소멸`, '#94a3b8', 1.0);
                    working[idx] = { ...u, hp: 0, summonTurnsLeft: 0 };
                    continue;
                }

                // 3. 역할별 라운드 MP 자연회복 (useGame.ts:5158-5208)
                let roleMpRegen = 0;
                const roleStr = String((u.sourceEntity as any)?.battleRole || '');
                if (roleStr.includes('힐러') || roleStr.includes('버퍼') || roleStr.includes('디버퍼')) {
                    roleMpRegen = Math.max(1, Math.floor(u.maxMp * 0.015));
                } else if (roleStr.includes('서포터')) {
                    roleMpRegen = Math.max(1, Math.floor(u.maxMp * 0.01));
                } else if (roleStr.includes('올라운더')) {
                    roleMpRegen = Math.max(1, Math.floor(u.maxMp * 0.005));
                }

                // 4. 정규 턴 시작 처리 (패시브 재생, 도트 피해(치사 가능), 결계, 턴 차감, 패시브 광역, CC 판정)
                let nextU: Bg3Unit = {
                    ...u,
                    ...clampBossHp(u, Math.max(0, Math.min(u.maxHp, u.hp + terrainHeal + surfFx.hpDelta))),
                    mp: Math.min(u.maxMp, u.mp + roleMpRegen + surfFx.mpDelta),
                    isDefending: false,
                    summonTurnsLeft: nextSummonTurns
                };
                const turnStartRes = processBg3TurnStart(nextU, working, character);
                nextU = turnStartRes.unit;
                roundLogs.push(...turnStartRes.logs);

                // [신력 특수 패시브 시각 이펙트!] 재생 / 성역 / 광합성 / 열기 / 월암 / 냉기 명확히 연출!
                const joinedLogs = turnStartRes.logs.join(' ');
                if (/재생|성역|광합성|지속 치유|지속 마력/.test(joinedLogs)) {
                    const isSanctuary = joinedLogs.includes('성역');
                    const fxColor = isSanctuary ? '#fde047' : '#4ade80';
                    explosionsRef.current.push({
                        id: `pas_heal_${Date.now()}_${u.id}`,
                        x: u.x,
                        y: u.y,
                        maxRadius: 58,
                        color: fxColor,
                        startTime: performance.now(),
                        duration: 520
                    });
                    spawnParticles(u.x, u.y, fxColor, 18, 3.0);
                    addFloatText(u.x, u.y - 44, isSanctuary ? '🌟 성역 재생!' : '🌿 패시브 재생!', fxColor, 1.1);
                }
                if (/열기|태양열|화염 오라/.test(joinedLogs)) {
                    explosionsRef.current.push({
                        id: `pas_heat_${Date.now()}_${u.id}`,
                        x: u.x,
                        y: u.y,
                        maxRadius: 110,
                        color: '#f97316',
                        startTime: performance.now(),
                        duration: 560
                    });
                    spawnParticles(u.x, u.y, '#f97316', 24, 4.0);
                    addFloatText(u.x, u.y - 52, '🔥 신력 패시브: 열기 발동!', '#fb923c', 1.15);
                }
                if (/월암/.test(joinedLogs)) {
                    explosionsRef.current.push({
                        id: `pas_lunar_${Date.now()}_${u.id}`,
                        x: u.x,
                        y: u.y,
                        maxRadius: 110,
                        color: '#a855f7',
                        startTime: performance.now(),
                        duration: 560
                    });
                    spawnParticles(u.x, u.y, '#a855f7', 22, 3.8);
                    addFloatText(u.x, u.y - 52, '🌙 신력 패시브: 월암 발동!', '#c084fc', 1.15);
                }
                if (/냉기/.test(joinedLogs)) {
                    explosionsRef.current.push({
                        id: `pas_ice_${Date.now()}_${u.id}`,
                        x: u.x,
                        y: u.y,
                        maxRadius: 110,
                        color: '#38bdf8',
                        startTime: performance.now(),
                        duration: 560
                    });
                    spawnParticles(u.x, u.y, '#38bdf8', 22, 3.8);
                    addFloatText(u.x, u.y - 52, '❄️ 신력 패시브: 냉기 발동!', '#7dd3fc', 1.15);
                }

                // 패시브 광역 효과로 영향받은 상대 유닛 반영 + 피격 이펙트
                turnStartRes.otherUnitUpdates.forEach((updatedOpp, oppId) => {
                    const oIdx = working.findIndex(x => x.id === oppId);
                    if (oIdx >= 0) {
                        const prevOpp = working[oIdx];
                        if (updatedOpp.hp < prevOpp.hp) {
                            const pDmg = prevOpp.hp - updatedOpp.hp;
                            spawnParticles(prevOpp.x, prevOpp.y, '#f97316', 14, 3.2);
                            addFloatText(prevOpp.x, prevOpp.y - 32, `🔥 열기 -${formatCompactKorean(pDmg)}`, '#fb923c', 1.05);
                        } else if ((updatedOpp.activeStatuses?.length || 0) > (prevOpp.activeStatuses?.length || 0)) {
                            spawnParticles(prevOpp.x, prevOpp.y, '#c084fc', 14, 3.0);
                            addFloatText(prevOpp.x, prevOpp.y - 32, '⚠️ 패시브 약화!', '#c084fc', 1.0);
                        }
                        working[oIdx] = updatedOpp;
                    }
                });

                if (turnStartRes.skipTurn && nextU.hp > 0) {
                    addFloatText(nextU.x, nextU.y - 34, `⚠️ ${turnStartRes.skipReason || '행동불가'}!`, '#38bdf8', 1.1);
                }

                working[idx] = {
                    ...nextU,
                    remainingMeters: turnStartRes.moveLocked || turnStartRes.skipTurn ? 0 : +(nextU.moveMeters * surfFx.moveMult).toFixed(1),
                    hasAction: !turnStartRes.skipTurn && nextU.stunnedTurns <= 0,
                    hasBonusAction: !turnStartRes.skipTurn && nextU.stunnedTurns <= 0,
                    hasReaction: !turnStartRes.skipTurn,
                    stunnedTurns: turnStartRes.skipTurn ? Math.max(1, nextU.stunnedTurns) : Math.max(0, nextU.stunnedTurns - 1),
                    buffAtkMult: 1
                };
            }
            // 라운드 시작 피해(지면·도트 등)로 쓰러진 유닛 표시
            const roundStartNow = performance.now();
            working.forEach(w => {
                const before = unitsRef.current.find(b => b.id === w.id);
                if (before && before.hp > 0 && w.hp <= 0 && !w.isSummon) {
                    roundLogs.push(`💀 [${w.name}]이(가) 지속 피해로 쓰러졌습니다.`);
                    addFloatText(w.x, w.y - 34, `💀 ${w.name} 쓰러짐`, '#f43f5e', 1.2);
                    if (w.team === 'enemy') {
                        deathAtRef.current[w.id] = roundStartNow;
                        pushDissolveParticles(particlesRef.current, w.x, w.y, w.isBoss ? '#fde047' : '#fda4af', Boolean(w.isBoss));
                    }
                }
            });
            setUnits(working);
            roundLogs.forEach(l => pushCombatLog(l, 'info', nextRound));
            chargeBondGauges(5);
            setRoundNum(nextRound);
            // 라운드 시작 피해로 승패가 갈렸으면 여기서 끝낸다 (예전엔 확인을 안 해 HP 0인 채 전투가 멈췄음)
            if (checkBattleOutcome(working, nextRound)) {
                setInitiativeOrder(nextOrder);
                return;
            }
            // 이번 라운드 시작에 쓰러진 유닛은 순서에서 뺀다
            alive = working.filter(w => w.hp > 0);
            nextOrder = nextOrder.filter(id => alive.some(w => w.id === id));
            setInitiativeOrder(nextOrder);
        }

        const nextId = nextOrder[nextIdx];
        setTurnIdx(nextIdx);
        setActiveUnitId(nextId);
        setActionMode('move');
        setSelectedSkill(null);
        const nextUnit = alive.find(u => u.id === nextId);
        if (nextUnit) {
            setBannerMsg(
                nextUnit.team === 'ally'
                    ? `🟢 [라운드 ${nextRound}] ${nextUnit.name}의 차례! (이동 ${nextUnit.remainingMeters.toFixed(1)}m · 주행동 · 보조행동)`
                    : `🔴 [라운드 ${nextRound}] 적군 ${nextUnit.name} 행동 개시...`
            );
        }
    }, [battleEnded, checkBattleOutcome, roundNum, turnIdx, initiativeOrder, arena.obstacles, addFloatText]);

    // Latest callback refs so AI effect is NEVER cancelled mid-turn by state updates!
    const aiCallbacksRef = useRef({
        animateMove,
        executeCombatAction,
        advanceTurn,
        addFloatText,
        spawnParticles,
        triggerShake,
        checkBattleOutcome,
        fastMode
    });
    aiCallbacksRef.current = {
        animateMove,
        executeCombatAction,
        advanceTurn,
        addFloatText,
        spawnParticles,
        triggerShake,
        checkBattleOutcome,
        fastMode
    };

    // Enemy AI & Auto-Battle AI turn runner (guaranteed to execute once per turn and always advance!)
    useEffect(() => {
        if (battleEnded || tutorialOpen) return;
        const curAtStart = unitsRef.current.find(u => u.id === activeUnitId && u.hp > 0);
        if (!curAtStart) return;
        const autoAlly = curAtStart.team === 'ally' && (autoBattle || (companionAuto && !curAtStart.isPlayer));
        const shouldRunAi = curAtStart.team === 'enemy' || autoAlly;
        if (!shouldRunAi) return;

        const turnKey = `${roundNum}:${turnIdx}:${activeUnitId}:${autoAlly ? 'auto' : 'manual'}`;
        if (aiTurnLockRef.current === turnKey) return;
        aiTurnLockRef.current = turnKey;

        // 전쟁의 적 병사(보스 제외)는 대기 시간을 줄이고, 아직 닿지 않으면 다음 차례들까지 한꺼번에 진군한다
        const isWarTroop = (u?: Bg3Unit) => Boolean(u && resolvedArenaTier === 'war' && u.team === 'enemy' && !u.isBoss && !u.isSummon);
        const quick = isWarTroop(curAtStart);
        let batchEndIdx: number | undefined;

        const planMarch = () => {
            const marchers: Array<{ id: string; move?: { end: { x: number; y: number }; points: Array<{ x: number; y: number }> } }> = [];
            let virtual = unitsRef.current;
            let endIdx = turnIdx;
            for (let i = turnIdx; i < initiativeOrder.length; i++) {
                const u = virtual.find(x => x.id === initiativeOrder[i]);
                if (!u || u.hp <= 0) continue;
                if (!isWarTroop(u) || u.stunnedTurns > 0 || !u.hasAction) break;
                const hurtComrade = virtual.some(x => x.team === 'enemy' && x.hp > 0 && x.hp / Math.max(1, x.maxHp) < 0.55);
                if (hurtComrade && u.skills.some(sk => sk.type === SkillType.HEAL)) break;
                const plan = planBg3AiAction({ cur: u, units: virtual, obstacles: arena.obstacles, surfaces: surfacesRef.current, arenaW, arenaH, playerCharacter: character, smartness: getBg3AiSmartness(u) });
                if (!plan) break;
                const end = plan.move ? plan.move.end : { x: u.x, y: u.y };
                const reach = Math.max(plan.targeting.rangeMeters, getBg3SkillTargeting(u, null).rangeMeters) + 0.6;
                if (virtual.some(o => o.team !== u.team && o.hp > 0 && pxToMeters(distPx(end.x, end.y, o.x, o.y)) <= reach)) break;
                marchers.push({ id: u.id, move: plan.move ? { end: plan.move.end, points: plan.move.points } : undefined });
                virtual = virtual.map(x => (x.id === u.id ? { ...x, x: end.x, y: end.y } : x));
                endIdx = i;
            }
            return { marchers, endIdx };
        };

        const runAi = async () => {
            setBusySafe(true);
            try {
                const cb = () => aiCallbacksRef.current;
                await waitEffect(quick ? 80 : cb().fastMode ? 180 : 380);
                if (!mountedRef.current) return;

                let cur = unitsRef.current.find(u => u.id === activeUnitId);
                if (!cur || cur.hp <= 0 || cur.stunnedTurns > 0) {
                    if (cur && cur.stunnedTurns > 0) {
                        cb().addFloatText(cur.x, cur.y - 26, '⚡ 기절! 행동 불가', '#38bdf8', 1.1);
                    }
                    // 차례 넘김은 아래 finally가 한다 (여기서도 부르면 두 번 넘어가 턴이 겹친다)
                    return;
                }

                // Boss telegraph detonation at start of boss turn
                if (cur.isBoss && telegraphsRef.current.some(t => t.bossId === cur.id)) {
                    const myTele = telegraphsRef.current.filter(t => t.bossId === cur.id);
                    setTelegraphs(prev => prev.filter(t => t.bossId !== cur.id));
                    const blastColor = TELEGRAPH_COLOR[bossKindOf(cur)];
                    /** 여러 갈래가 겹친 곳에 있어도 한 번만 맞는다 */
                    const struck = new Set<string>();
                    for (const [order, tg] of myTele.entries()) {
                        const hitAllies = unitsRef.current.filter(
                            u => u.team === 'ally' && u.hp > 0 && !struck.has(u.id) && isInTelegraph(tg, u.x, u.y, u.radius)
                        );
                        hitAllies.forEach(a => struck.add(a.id));
                        telegraphBlasts(tg).forEach((b, i) => {
                            explosionsRef.current.push({
                                id: `tg_${Date.now()}_${order}_${i}`,
                                x: b.x,
                                y: b.y,
                                maxRadius: b.r,
                                color: i % 2 ? blastColor : '#ef4444',
                                startTime: performance.now() + b.at + order * 70,
                                duration: 520
                            });
                            if (i < 4) cb().spawnParticles(b.x, b.y, blastColor, i ? 8 : 20, 4.6);
                        });
                        addGroundMark(groundMarksRef.current, 'scorch', tg.x, tg.y, Math.min(150, tg.halfWidthPx ? tg.halfWidthPx * 1.6 : tg.radiusPx * 0.6));
                        cb().triggerShake(13, 350);
                        if (hitAllies.length > 0) {
                            let nextU = [...unitsRef.current];
                            hitAllies.forEach(a => {
                                let dmg = Math.max(120, Math.round(cur.atk * tg.damageMultiplier));
                                if (a.isDefending) dmg = Math.max(1, Math.floor(dmg * 0.5));
                                const latest = nextU.find(u => u.id === a.id);
                                if (!latest) return;
                                const res = applyBg3DamageWithShieldAndRevival(latest, dmg);
                                nextU = nextU.map(u => (u.id === a.id ? res.unit : u));
                                cb().addFloatText(a.x, a.y - 28, `☄️ -${formatCompactKorean(res.hpDamage)}`, '#f43f5e', 1.25);
                                if (res.shieldAbsorbed > 0) cb().addFloatText(a.x, a.y - 44, `🛡️ 보호막 -${formatCompactKorean(res.shieldAbsorbed)}`, '#38bdf8', 1.0);
                                res.logs.forEach(l => pushCombatLog(l, res.revived ? 'heal' : 'info', roundNum));
                                if (res.revived) cb().addFloatText(a.x, a.y - 60, '✨ 불사/환생 발동!', '#fde047', 1.25);
                            });
                            commitUnits(nextU);
                            if (cb().checkBattleOutcome(nextU, roundNum)) {
                                setBusySafe(false);
                                return;
                            }
                        }
                    }
                }

                const targets = unitsRef.current.filter(u => u.team !== cur.team && u.hp > 0);
                if (targets.length === 0) {
                    setBusySafe(false);
                    cb().checkBattleOutcome(unitsRef.current, roundNum);
                    return;
                }

                if (quick) {
                    const { marchers, endIdx } = planMarch();
                    if (marchers.length > 0) {
                        batchEndIdx = endIdx;
                        setBannerMsg(`🏃 적 병사 ${marchers.length}명이 한꺼번에 진격합니다!`);
                        await Promise.all(
                            marchers.map(m =>
                                m.move ? cb().animateMove(m.id, m.move.end.x, m.move.end.y, false, m.move.points, { ms: cb().fastMode ? 450 : 900, group: true }) : undefined
                            )
                        );
                        return;
                    }
                }

                // 아군 자동전투 AI: 사망 동료 부활 최우선 -> 빈사 아군 회복 우선!
                // 아군은 전술 창 설정대로: 지원 먼저, 없으면 공격에 쓸 기술을 추린다
                let tactic: Bg3TacticPlan | null = null;
                let settings: Bg3TacticSettings = {};
                const inDanger = (p: { x: number; y: number }) => telegraphsRef.current.some(t => isInTelegraph(t, p.x, p.y, cur.radius));
                if (cur.team === 'ally') {
                    settings = cur.isPlayer ? character
                        : character.companions?.find(x => x.id === cur.sourceCompanionId) || (cur.sourceEntity as Bg3TacticSettings | undefined) || {};
                    // 예고 구역 안이면 가장 가까운 안전한 곳으로 먼저 빠진다
                    if (settings.tacticsAvoidDanger !== false && cur.remainingMeters > 0.5 && inDanger(cur)) {
                        let escape: ReturnType<typeof planBg3Move> | null = null;
                        // 가장 짧게 빠지되, 안전한 곳이 여럿이면 적에게 가까운 쪽 (빠진 뒤에 바로 칠 수 있게)
                        const foes = unitsRef.current.filter(u => u.team === 'enemy' && u.hp > 0);
                        const gap = (q: { x: number; y: number }) => Math.min(...foes.map(f => distPx(q.x, q.y, f.x, f.y)));
                        // 주인공 곁: 피하더라도 주인공에게서 4m 안인 곳을 먼저 (없으면 가장 가까운 쪽)
                        const lead = settings.tacticsMovement === 'GUARD' && !cur.isPlayer
                            ? unitsRef.current.find(u => u.isPlayer && u.hp > 0) : undefined;
                        const stray = (q: { x: number; y: number }) => lead ? Math.max(0, distPx(q.x, q.y, lead.x, lead.y) - metersToPx(4)) : 0;
                        const better = (a: { x: number; y: number }, b: { x: number; y: number }) =>
                            stray(a) !== stray(b) ? stray(a) < stray(b) : gap(a) < gap(b);
                        for (const frac of [0.25, 0.4, 0.55, 0.7, 0.85, 1]) {
                            for (let k = 0; k < 16; k++) {
                                const d = metersToPx(cur.remainingMeters * frac);
                                const ang = (k / 16) * Math.PI * 2;
                                const way = planBg3Move(cur, cur.x + Math.cos(ang) * d, cur.y + Math.sin(ang) * d, cur.remainingMeters, arena.obstacles, unitsRef.current, arenaW, arenaH);
                                if (way && !inDanger(way.end) && (!escape || better(way.end, escape.end))) escape = way;
                            }
                            if (escape && stray(escape.end) === 0) break;
                        }
                        if (escape) {
                            cb().addFloatText(cur.x, cur.y - 30, '💨 회피!', '#fca5a5', 1.1);
                            await cb().animateMove(cur.id, escape.end.x, escape.end.y, false, escape.path.points);
                            if (!mountedRef.current) return;
                            cur = unitsRef.current.find(u => u.id === cur.id) || cur;
                        }
                    }
                    tactic = planBg3Tactic(cur, unitsRef.current, settings, tacticBuffedRef.current);
                    if (tactic.support) {
                        const { skill, target: ally } = tactic.support;
                        await cb().executeCombatAction(cur, ally.x, ally.y, skill, ally, true);
                        return;
                    }
                }

                if (cur.team === 'enemy') {
                    // 1) 부상당한 아군(또는 자기 자신) 회복 스킬 사용
                    const injuredComrade = unitsRef.current
                        .filter(u => u.team === 'enemy' && u.hp > 0 && u.hp / Math.max(1, u.maxHp) < 0.55)
                        .sort((a, b) => a.hp / Math.max(1, a.maxHp) - b.hp / Math.max(1, b.maxHp))[0];
                    const enemyHealSkill = injuredComrade
                        ? cur.skills.find(
                              s =>
                                  (s.mpCost || 0) <= cur.mp &&
                                  (s.type === SkillType.HEAL ||
                                      (Array.isArray(s.buffEffects) && s.buffEffects.some(ef => ef.type === 'HP_RECOV')))
                          )
                        : undefined;
                    if (injuredComrade && enemyHealSkill) {
                        await cb().executeCombatAction(cur, injuredComrade.x, injuredComrade.y, enemyHealSkill, injuredComrade, true);
                        return;
                    }

                    // 2) 버프 스킬 보유 시 전술적 강화
                    const enemyBuffSkill = cur.skills.find(s => s.type === SkillType.BUFF && (s.mpCost || 0) <= cur.mp);
                    if (enemyBuffSkill && Math.random() < 0.12 + 0.3 * getBg3AiSmartness(cur)) {
                        await cb().executeCombatAction(cur, cur.x, cur.y, enemyBuffSkill, cur, true);
                        return;
                    }

                    // 3) 체력 68% 미만 시 근처 전술 요새/회복 거점 점령 시도
                    if (cur.hp / Math.max(1, cur.maxHp) < 0.68 && cur.remainingMeters > 0.8) {
                        const nearbyFort = arena.obstacles
                            .filter(o => (o.kind === 'fort' || o.kind === 'altar') && (o.healPct || 0) > 0)
                            .map(o => ({ o, dM: pxToMeters(distPx(cur.x, cur.y, o.x, o.y)) }))
                            .filter(item => item.dM > 1.2 && item.dM <= cur.remainingMeters + 1.2)
                            .sort((a, b) => a.dM - b.dM)[0];
                        const fortPlan = nearbyFort
                            ? planBg3Move(cur, nearbyFort.o.x, nearbyFort.o.y, cur.remainingMeters, arena.obstacles, unitsRef.current, arenaW, arenaH)
                            : null;
                        if (nearbyFort && fortPlan && !fortPlan.clamped && isPointWalkable(nearbyFort.o.x, nearbyFort.o.y, cur.id, arena.obstacles, unitsRef.current, arenaW, arenaH)) {
                            await cb().animateMove(cur.id, fortPlan.end.x, fortPlan.end.y, false, fortPlan.path.points);
                            if (!mountedRef.current) return;
                            const afterFortCur = unitsRef.current.find(u => u.id === cur.id);
                            if (afterFortCur) cur = afterFortCur;
                        }
                    }
                }

                // 행동 점수화 AI — WIS가 높을수록 범위기 최적 위치·마무리 우선·원거리 거리 벌리기를 하고, 낮을수록 실수가 많다
                const smartness = getBg3AiSmartness(cur);
                const aiPlan = planBg3AiAction({
                    bias: cur.team === 'ally' ? getBg3TargetBias(cur, unitsRef.current, settings.tacticsTarget, playerTargetRef.current) : undefined,
                    stance: cur.team === 'ally' ? {
                        movement: settings.tacticsMovement,
                        anchor: cur.isPlayer ? undefined : unitsRef.current.find(u => u.isPlayer && u.hp > 0),
                        danger: settings.tacticsAvoidDanger !== false ? inDanger : undefined
                    } : undefined,
                    // 방어 유지는 제자리에서 닿는 것만 때린다
                    cur: tactic ? { ...cur, skills: tactic.skills, remainingMeters: tactic.hold || settings.tacticsMovement === 'HOLD' ? 0 : cur.remainingMeters } : cur,
                    skipBasic: tactic?.skipBasic && tactic.skills.length > 0,
                    units: unitsRef.current,
                    obstacles: arena.obstacles,
                    surfaces: surfacesRef.current,
                    arenaW,
                    arenaH,
                    playerCharacter: character,
                    smartness
                });
                if (!aiPlan) {
                    setBusySafe(false);
                    return;
                }
                const target = aiPlan.focus;
                const chosenSkill = aiPlan.skill;
                const targeting = aiPlan.targeting;
                const needsSight = targeting.shape === 'single' || targeting.shape === 'circle';
                if (aiPlan.blunder && cur.team === 'enemy' && Math.random() < 0.5) {
                    cb().addFloatText(cur.x, cur.y - 30, '❓ 허둥지둥', '#94a3b8', 1.0);
                }
                if (aiPlan.move) {
                    await cb().animateMove(cur.id, aiPlan.move.end.x, aiPlan.move.end.y, false, aiPlan.move.points);
                }
                if (!mountedRef.current) return;

                const refreshedCur = unitsRef.current.find(u => u.id === cur.id);
                const refreshedTarget = unitsRef.current.find(u => u.id === target.id);
                if (refreshedCur && refreshedCur.hp > 0) {
                    let attackExecuted = false;
                    // 범위기는 조준점을, 단일은 대상 위치를 사용 (이동 후 다시 사거리·시야 확인, aiPlan.canAttack 게이트 제거)
                    if (refreshedTarget && refreshedTarget.hp > 0) {
                        const isArea = targeting.shape !== 'single';
                        const aimX = isArea ? aiPlan.aim.x : refreshedTarget.x;
                        const aimY = isArea ? aiPlan.aim.y : refreshedTarget.y;
                        const newDistM = pxToMeters(distPx(refreshedCur.x, refreshedCur.y, aimX, aimY));
                        const sightAfter = !needsSight || hasBg3LineOfSight(refreshedCur.x, refreshedCur.y, aimX, aimY, arena.obstacles);
                        if (newDistM <= targeting.rangeMeters + 0.6 && sightAfter) {
                            await cb().executeCombatAction(
                                refreshedCur,
                                aimX,
                                aimY,
                                chosenSkill,
                                isArea ? undefined : refreshedTarget,
                                true
                            );
                            attackExecuted = true;
                        }
                    }

                    // 원래 계획했던 스킬/대상이 이동 후 사거리·시야 밖이라면 현재 위치에서 기본 공격 또는 다른 공격 스킬로 맞힐 수 있는 생존 상대 재탐색
                    if (!attackExecuted) {
                        const aliveOpponents = unitsRef.current
                            .filter(u => u.team !== refreshedCur.team && u.hp > 0)
                            .sort((a, b) => distPx(refreshedCur.x, refreshedCur.y, a.x, a.y) - distPx(refreshedCur.x, refreshedCur.y, b.x, b.y));
                        const fallbackSkills: Array<Skill | null> = [
                            null,
                            ...(tactic ? tactic.skills : refreshedCur.skills).filter(
                                sk =>
                                    (sk.mpCost || 0) <= refreshedCur.mp &&
                                    sk.type !== SkillType.HEAL &&
                                    sk.type !== SkillType.BUFF &&
                                    sk.type !== SkillType.TELEPORT &&
                                    sk.type !== SkillType.SUMMON &&
                                    sk.type !== SkillType.CLONE &&
                                    !sk.isSummonSkill
                            )
                        ];
                        outerFallback: for (const opp of aliveOpponents) {
                            for (const fSkill of fallbackSkills) {
                                const ft = getBg3SkillTargeting(refreshedCur, fSkill);
                                const fNeedsSight = ft.shape === 'single' || ft.shape === 'circle';
                                const fDistM = pxToMeters(distPx(refreshedCur.x, refreshedCur.y, opp.x, opp.y));
                                const fSight = !fNeedsSight || hasBg3LineOfSight(refreshedCur.x, refreshedCur.y, opp.x, opp.y, arena.obstacles);
                                if (fDistM <= ft.rangeMeters + 0.6 && fSight) {
                                    await cb().executeCombatAction(
                                        refreshedCur,
                                        opp.x,
                                        opp.y,
                                        fSkill,
                                        ft.shape !== 'single' ? undefined : opp,
                                        true
                                    );
                                    attackExecuted = true;
                                    break outerFallback;
                                }
                            }
                        }
                    }

                if (!attackExecuted && tactic?.hold) {
                    commitUnits(unitsRef.current.map(u => (u.id === refreshedCur.id ? { ...u, isDefending: true } : u)));
                    cb().addFloatText(refreshedCur.x, refreshedCur.y - 30, '🛡️ 방어', '#38bdf8', 1.1);
                    setBannerMsg(`🛡️ ${refreshedCur.name}이(가) 자리를 지키며 방어합니다.`);
                } else if (!attackExecuted) {
                    setBannerMsg(`🏃 ${refreshedCur.name}이(가) 전선을 향해 진격했습니다!`);
                }
                    // Boss telegraphs an AoE for next round!
                    const telegraphTarget =
                        refreshedTarget && refreshedTarget.hp > 0
                            ? refreshedTarget
                            : unitsRef.current.find(u => u.team !== refreshedCur.team && u.hp > 0);
                    if (refreshedCur.isBoss && telegraphTarget && Math.random() < ((refreshedCur.bossPhase || 1) > 1 ? 0.9 : 0.65)) {
                        const planned = buildBossTelegraphs(refreshedCur, telegraphTarget, unitsRef.current.filter(u => u.team === 'ally' && u.hp > 0), roundNum);
                        setTelegraphs(prev => [...prev.filter(t => t.bossId !== refreshedCur.id), ...planned]);
                        setBannerMsg(`⚠️ ${refreshedCur.name}이(가) [${planned[0].skillName}] 공격을 예고했습니다! ${planned[0].hint || '붉은 구역 밖으로 피하세요!'}`);
                    }
                }
            } finally {
                if (mountedRef.current) {
                    if (!battleEndedRef.current) await waitEffect(0);
                    setBusySafe(false);
                    if (!battleEndedRef.current) {
                        await waitMs(quick ? 80 : aiCallbacksRef.current.fastMode ? 160 : 320);
                        if (mountedRef.current && !battleEndedRef.current) {
                            aiCallbacksRef.current.advanceTurn(batchEndIdx);
                        }
                    }
                }
            }
        };

        runAi();
    }, [activeUnitId, turnIdx, roundNum, autoBattle, companionAuto, battleEnded, arena.obstacles, setBusySafe, tutorialOpen]);

    // Canvas Click / Touch-Release World Point Handler (Move / Attack / Skill / Shove / Jump / Item)
    const handleCanvasClick = async (e: React.MouseEvent<HTMLCanvasElement>) => {
        const pt = screenToWorld(e.clientX, e.clientY);
        if (!pt) return;
        await handleCanvasWorldClick(pt);
    };

    const handleCanvasWorldClick = async (pt: { x: number; y: number }) => {
        if (!isPlayerTurn || isBusy || !activeUnit || battleEnded) return;

        // Clicking another ally in the shared initiative group switches active unit!
        // 부활 스킬 선택 중에는 전투불능(hp <= 0) 동료 무덤도 클릭 타겟으로 허용!
        const isResSkillSelected = actionMode === 'skill' && isBg3ResurrectionSkill(selectedSkill);
        const clickedDeadAlly = isResSkillSelected
            ? units.find(u => u.team === 'ally' && u.hp <= 0 && distPx(pt.x, pt.y, u.x, u.y) <= u.radius + 18)
            : undefined;
        const clickedAlly = units.find(
            u => u.team === 'ally' && u.hp > 0 && u.id !== activeUnit.id && distPx(pt.x, pt.y, u.x, u.y) <= u.radius + 12
        );
        const clickedSelf =
            actionMode === 'skill' && distPx(pt.x, pt.y, activeUnit.x, activeUnit.y) <= activeUnit.radius + 12
                ? activeUnit
                : undefined;
        const clickedEnemy = units
            .filter(u => u.team === 'enemy' && u.hp > 0 && distPx(pt.x, pt.y, u.x, u.y) <= u.radius + 14)
            .sort((a, b) => distPx(pt.x, pt.y, a.x, a.y) - distPx(pt.x, pt.y, b.x, b.y))[0];

        if (clickedAlly && actionMode === 'move' && sharedAllyGroup.includes(clickedAlly.id) && !(clickedEnemy && activeUnit.hasAction)) {
            setActiveUnitId(clickedAlly.id);
            setBannerMsg(`🔄 공유 이니셔티브 전환: ${clickedAlly.name} 선택!`);
            return;
        }

        // Shove mode
        if (actionMode === 'shove') {
            if (!clickedEnemy) {
                setBannerMsg('밀쳐낼 인접 적군을 클릭하세요.');
                return;
            }
            await executeShove(activeUnit, clickedEnemy);
            return;
        }

        // Item Targeting Mode (고정 타겟 범위 내 아군/적군/부활 무덤 선택 사용!)
        if (actionMode === 'item' && pendingItemUse) {
            if (!activeUnit.hasAction) {
                setBannerMsg('공격(주행동) 후에는 아이템을 사용할 수 없습니다.');
                setPendingItemUse(null);
                setActionMode('move');
                return;
            }
            const { item, quantity, rangeMeters, isEnemyTarget, isRevive } = pendingItemUse;
            const clickedItemTarget = isEnemyTarget
                ? units.find(u => u.team === 'enemy' && u.hp > 0 && distPx(pt.x, pt.y, u.x, u.y) <= u.radius + 18)
                : units.find(
                      u =>
                          u.team === 'ally' &&
                          (isRevive ? u.hp <= 0 : u.hp > 0) &&
                          distPx(pt.x, pt.y, u.x, u.y) <= u.radius + 18
                  );
            if (!clickedItemTarget) {
                setBannerMsg(
                    isEnemyTarget
                        ? `🎯 [${item.name}] 대상을 클릭하세요! (사거리 ${rangeMeters}m 내 적군)`
                        : isRevive
                            ? `🎯 [${item.name}] 부활시킬 동료의 무덤을 클릭하세요! (사거리 ${rangeMeters}m)`
                            : `🎯 [${item.name}] 사용할 아군(또는 자신)을 클릭하세요! (사거리 ${rangeMeters}m)`
                );
                return;
            }
            const dM = pxToMeters(distPx(activeUnit.x, activeUnit.y, clickedItemTarget.x, clickedItemTarget.y));
            if (dM > rangeMeters + 0.5) {
                setBannerMsg(`아이템 사용 사거리 밖입니다! (최대 ${rangeMeters}m, 현재 ${dM.toFixed(1)}m)`);
                return;
            }
            handleUseInventoryItem(item, quantity, clickedItemTarget.name);
            setPendingItemUse(null);
            setActionMode('move');
            return;
        }

        // Jump mode (보조행동 + 도약 거리만큼 이동력 소모, 벽을 넘고 기회공격을 피한다)
        if (actionMode === 'jump') {
            if (!activeUnit.hasBonusAction) {
                setBannerMsg('보조행동을 이미 사용했습니다.');
                return;
            }
            const jumpM = pxToMeters(distPx(activeUnit.x, activeUnit.y, pt.x, pt.y));
            if (jumpM > JUMP_RANGE_METERS) {
                setBannerMsg(`도약 최대 거리는 ${JUMP_RANGE_METERS}m입니다!`);
                return;
            }
            if (jumpM > getBg3JumpReach(activeUnit)) {
                setBannerMsg(`이동력이 부족합니다! (도약 ${jumpM.toFixed(1)}m / 남은 이동력 ${activeUnit.remainingMeters.toFixed(1)}m)`);
                return;
            }
            if (!isPointWalkable(pt.x, pt.y, activeUnit.id, arena.obstacles, units, arenaW, arenaH)) {
                setBannerMsg('착지할 수 없는 위치입니다.');
                return;
            }
            setIsBusy(true);
            await animateMove(activeUnit.id, pt.x, pt.y, true);
            setUnits(prev =>
                prev.map(u => (u.id === activeUnit.id ? { ...u, remainingMeters: Math.max(0, +(u.remainingMeters - jumpM).toFixed(1)) } : u))
            );
            setBannerMsg(`🦘 ${activeUnit.name} 도약 착지! (이동력 -${jumpM.toFixed(1)}m)`);
            setActionMode('move');
            setIsBusy(false);
            return;
        }

        // Skill or Attack mode (or direct click on enemy in move mode!)
        // 파괴 가능 오브젝트는 이동 모드에서 단순 왼쪽 클릭으로 터지지 않고, 공격('attack') 또는 스킬('skill') 모드에서만 파괴 가능
        const clickedDestructible = arena.obstacles.find(
            o => o.destructible && distPx(pt.x, pt.y, o.x, o.y) <= o.radius + 16
        );
        if (actionMode === 'attack' || actionMode === 'skill' || (actionMode === 'move' && clickedEnemy && activeUnit.hasAction)) {
            if (!activeUnit.hasAction) {
                setBannerMsg('주행동을 이미 썼습니다.');
                return;
            }
            const useSkill = actionMode === 'skill' ? selectedSkill : null;
            const explicitTgt = clickedDeadAlly || clickedEnemy || clickedAlly || clickedSelf;
            const objTargetingCheck = getBg3SkillTargeting(activeUnit, useSkill);
            if (actionMode === 'attack' && clickedDestructible && !explicitTgt) {
                const dObjM = pxToMeters(distPx(activeUnit.x, activeUnit.y, clickedDestructible.x, clickedDestructible.y));
                if (dObjM > objTargetingCheck.rangeMeters + 0.5) {
                    setBannerMsg(`오브젝트 사거리 밖입니다! (최대 ${objTargetingCheck.rangeMeters.toFixed(1)}m, 현재 ${dObjM.toFixed(1)}m)`);
                    return;
                }
                if (!hasBg3LineOfSight(activeUnit.x, activeUnit.y, clickedDestructible.x, clickedDestructible.y, arena.obstacles)) {
                    setBannerMsg('🧱 장애물에 시야가 막혀 오브젝트를 공격할 수 없습니다!');
                    return;
                }
                detonateDestructibleObstacle(clickedDestructible, activeUnit, activeUnit.id);
                setActionMode('move');
                setSelectedSkill(null);
                return;
            }
            // 사거리 밖의 적을 눌렀으면, 이번 턴 이동으로 닿는 자리까지 걸어간 뒤 공격한다
            let attacker = activeUnit;
            const aimed = clickedEnemy;
            if (aimed && !objTargetingCheck.isSupport && !objTargetingCheck.isTeleport && objTargetingCheck.shape !== 'square') {
                const tooFar = pxToMeters(distPx(attacker.x, attacker.y, aimed.x, aimed.y)) > objTargetingCheck.rangeMeters + 0.6;
                if (tooFar || !hasBg3LineOfSight(attacker.x, attacker.y, aimed.x, aimed.y, arena.obstacles)) {
                    const walk = findBg3AttackApproach(attacker, aimed, objTargetingCheck.rangeMeters, arena.obstacles, units, arenaW, arenaH);
                    if (walk) {
                        setBusySafe(true);
                        await animateMove(attacker.id, walk.point.x, walk.point.y, false, walk.path);
                        await waitMs(80);
                        setBusySafe(false);
                        const moved = unitsRef.current.find(u => u.id === activeUnit.id);
                        // 걷다가 기회공격에 쓰러졌으면 거기서 끝
                        if (!moved || moved.hp <= 0) return;
                        attacker = moved;
                    }
                }
            }
            const actionExecuted = await executeCombatAction(attacker, pt.x, pt.y, useSkill, explicitTgt);
            if (actionExecuted && objTargetingCheck.shape !== 'single') {
                const blastPx = metersToPx(objTargetingCheck.aoeRadiusMeters || 3.5);
                const hitObjs = arena.obstacles.filter(o => {
                    if (!o.destructible) return false;
                    if (objTargetingCheck.shape === 'circle') {
                        return distPx(pt.x, pt.y, o.x, o.y) <= blastPx + o.radius;
                    }
                    if (objTargetingCheck.shape === 'square') {
                        const wPx = metersToPx(objTargetingCheck.squareWidthMeters || 5);
                        const lPx = metersToPx(objTargetingCheck.squareLengthMeters || 10);
                        return isPointInSquareZone(activeUnit.x, activeUnit.y, pt.x, pt.y, wPx, lPx, o.x, o.y, o.radius);
                    }
                    const maxPx = metersToPx(objTargetingCheck.rangeMeters);
                    return isPointInConeZone(activeUnit.x, activeUnit.y, pt.x, pt.y, maxPx, objTargetingCheck.coneAngleDeg || 60, o.x, o.y, o.radius);
                });
                hitObjs.forEach(obj => detonateDestructibleObstacle(obj, activeUnit));
            }
            return;
        }

        // Gridless Free Movement (Split movement!)
        const moveM = pxToMeters(distPx(activeUnit.x, activeUnit.y, pt.x, pt.y));
        if (moveM < 0.35) return;
        if (activeUnit.remainingMeters <= 0.35) {
            setBannerMsg('이번 턴 이동력을 모두 썼습니다.');
            return;
        }
        // 사거리를 넘겨 누르면 BG3처럼 같은 방향의 최대 지점까지만 이동 (미리보기와 같은 계산)
        const stop = getBg3MoveStopPoint(activeUnit, pt, arena.obstacles, units, arenaW, arenaH);
        if (!stop.point) {
            setBannerMsg('장애물이나 다른 유닛이 있어 이동할 수 없습니다.');
            return;
        }
        if (stop.clamped) {
            setBannerMsg(`이동력이 부족해 최대 ${stop.distanceM.toFixed(1)}m 지점까지 이동합니다.`);
        }

        setIsBusy(true);
        await animateMove(activeUnit.id, stop.point.x, stop.point.y, false, stop.path);
        const movedUnit = unitsRef.current.find(u => u.id === activeUnit.id);
        if (movedUnit && movedUnit.remainingMeters <= 0.35 && movedUnit.hasAction) {
            setActionMode('attack');
            setSelectedSkill(null);
            setBannerMsg('공격할 적을 고르세요.');
        }
        setIsBusy(false);
    };

    // 방어 태세 (1턴간 받는 피해 45% 감소 + 소량 보호막 + 신력 실드 +2 복구)
    const handleDefendStance = () => {
        if (!activeUnit || !activeUnit.hasAction || isBusy) return;
        const shAdd = Math.max(80, Math.round(activeUnit.maxHp * 0.1));
        let brkRecovered = 0;
        if (activeUnit.sourceEntity) {
            brkRecovered = recoverAllyBreakGauge(
                activeUnit.sourceEntity as any,
                2,
                getAllyMaxBreakGauge(character, activeUnit.sourceEntity as any)
            );
        }
        addFloatText(
            activeUnit.x,
            activeUnit.y - 26,
            `🛡️ 방어 태세 (-45% · 쉴드 +${formatCompactKorean(shAdd)}${brkRecovered > 0 ? ` · 브레이크+${brkRecovered}` : ''})`,
            '#38bdf8',
            1.1
        );
        spawnParticles(activeUnit.x, activeUnit.y, '#38bdf8', 18, 2.8);
        setUnits(prev =>
            prev.map(u =>
                u.id === activeUnit.id
                    ? {
                          ...u,
                          hasAction: false,
                          isDefending: true,
                          // 방어 보호막은 겹쳐 쌓지 않고 큰 쪽으로 채운다
                          bonusShieldHp: Math.max(u.bonusShieldHp || 0, shAdd),
                          shieldHp: (u.shieldHp || 0) - (u.bonusShieldHp || 0) + Math.max(u.bonusShieldHp || 0, shAdd),
                          maxShieldHp: Math.max(u.maxShieldHp || 0, (u.shieldHp || 0) + shAdd),
                          breakGauge: (activeUnit.sourceEntity as any)?.breakGauge ?? u.breakGauge
                      }
                    : u
            )
        );
        const msg = `🛡️ ${activeUnit.name} 방어 태세 돌입! (피해 -45%, 보호막 +${formatCompactKorean(shAdd)}${brkRecovered > 0 ? `, 신력 실드 +${brkRecovered} 복구` : ''})`;
        setBannerMsg(msg);
        pushCombatLog(msg, 'info', roundNum);
    };

    // 실제 인벤토리 소모품 사용 (ItemSelectionModal + 정규 applyConsumableEffect 100% 연동 — 회복·버프·해독·부활·몬스터 포획 지원)
    const handleUseInventoryItem = (item: any, quantity: number = 1, targetName?: string) => {
        if (!activeUnit || isBusy || !item) return;
        const targetAlly =
            (targetName ? unitsRef.current.find(u => u.team === 'ally' && u.name === targetName) : null) || activeUnit;
        const targetEnemy =
            (targetName ? unitsRef.current.find(u => u.team === 'enemy' && u.hp > 0 && u.name === targetName) : null) ||
            unitsRef.current.find(u => u.team === 'enemy' && u.hp > 0);

        const txt = `${item.name || ''} ${item.description || ''} ${item.effect || ''}`.toLowerCase();
        const isRevive = /부활|소생|불사/.test(txt);

        let capturedMonsterObj: any;
        let capturedEnemyId: string | undefined;
        let revivedAllyId: string | undefined;
        const itemLogs: string[] = [];

        // React 19 비동기 업데이터 유실 방지: unitsRef.current에서 동기 계산 후 setUnits 전달!
        const nextUnitsAfterItem = unitsRef.current.map(u => {
            let next = { ...u };
            if (u.id === activeUnit.id) {
                next = { ...next, hasAction: false, hasBonusAction: false, remainingMeters: 0 };
            }
            if (u.id === targetAlly.id) {
                if (isRevive && next.hp <= 0) {
                    const revHp = Math.max(100, Math.round(next.maxHp * 0.5));
                    next.hp = revHp;
                    if (next.sourceEntity) {
                        (next.sourceEntity as any).isDead = false;
                        if ((next.sourceEntity as any).stats) (next.sourceEntity as any).stats.hp = revHp;
                    }
                    next = syncUnitFromSourceEntity(next);
                    revivedAllyId = next.id;
                    addFloatText(next.x, next.y - 28, `✨ 부활! +${formatCompactKorean(revHp)} HP`, '#fde047', 1.2);
                    itemLogs.push(`✨ [${item.name}] 사용! ${next.name}이(가) 부활했습니다!`);
                } else {
                    for (let q = 0; q < Math.max(1, quantity); q++) {
                        const res = applyBg3ConsumableItem(next, item, targetEnemy);
                        next = res.user;
                        itemLogs.push(...res.logs);
                        if (res.hpGain > 0) addFloatText(next.x, next.y - 28, `🧪 +${formatCompactKorean(res.hpGain)} HP`, '#4ade80', 1.15);
                        if (res.mpGain > 0) addFloatText(next.x, next.y - 42, `💧 +${formatCompactKorean(res.mpGain)} MP`, '#38bdf8', 1.1);
                        if (res.isCaptured && res.capturedMonster && targetEnemy) {
                            capturedMonsterObj = res.capturedMonster;
                            capturedEnemyId = targetEnemy.id;
                            addFloatText(targetEnemy.x, targetEnemy.y - 32, `🕸️ 포획 성공!`, '#fde047', 1.3);
                            break;
                        }
                    }
                }
            }
            return next;
        }).map(u => (capturedEnemyId && u.id === capturedEnemyId ? { ...u, hp: 0 } : u));

        setUnits(nextUnitsAfterItem);

        if (revivedAllyId) {
            setInitiativeOrder(prev => (prev.includes(revivedAllyId!) ? prev : [...prev, revivedAllyId!]));
        }

        // 실제 인벤토리 수량 차감 (+ 몬스터 포획 시 character.base.capturedMonsters에 정규 등록!)
        if (onUpdateCharacter) {
            let rem = quantity;
            const nextInv = (character.inventory || [])
                .map(inv => {
                    if (rem <= 0 || !inv || inv.name !== item.name) return inv;
                    const q = inv.quantity || 1;
                    if (q <= rem) {
                        rem -= q;
                        return null;
                    }
                    const left = q - rem;
                    rem = 0;
                    return { ...inv, quantity: left };
                })
                .filter(Boolean) as any[];
            const nextBase = capturedMonsterObj
                ? {
                      ...(character.base || {}),
                      capturedMonsters: [...((character.base as any)?.capturedMonsters || []), capturedMonsterObj]
                  }
                : character.base;
            const latestPlayerUnit = nextUnitsAfterItem.find(u => u.isPlayer);
            const syncedPlayerStatuses = Array.isArray((latestPlayerUnit?.sourceEntity as any)?.statusEffects)
                ? [...(latestPlayerUnit?.sourceEntity as any).statusEffects]
                : character.statusEffects;
            onUpdateCharacter({ ...character, inventory: nextInv, base: nextBase as any, statusEffects: syncedPlayerStatuses });
        }

        const msg = itemLogs[0] || `🎒 ${activeUnit.name}이(가) [${item.name}] x${quantity} 사용! (${targetAlly.name})`;
        setBannerMsg(msg);
        if (itemLogs.length > 0) itemLogs.forEach(l => pushCombatLog(l, 'heal', roundNum));
        else pushCombatLog(msg, 'heal', roundNum);
        setShowItemModal(false);

        const endedByItem = capturedEnemyId ? checkBattleOutcome(nextUnitsAfterItem, roundNum) : false;
        if (!endedByItem) {
            window.setTimeout(() => {
                if (mountedRef.current) {
                    advanceTurn();
                }
            }, 450);
        }
    };

    // Quick Bonus Action: Potion / Rally
    const handleBonusPotion = () => {
        if (!activeUnit || !activeUnit.hasBonusAction || isBusy) return;
        const healAmt = Math.max(150, Math.round(activeUnit.maxHp * 0.25));
        addFloatText(activeUnit.x, activeUnit.y - 26, `🧪 +${formatCompactKorean(healAmt)} HP · 공+15%`, '#4ade80', 1.15);
        spawnParticles(activeUnit.x, activeUnit.y, '#4ade80', 20, 3.0);
        setUnits(prev =>
            prev.map(u =>
                u.id === activeUnit.id
                    ? {
                          ...u,
                          hp: Math.min(u.maxHp, u.hp + healAmt),
                          hasBonusAction: false,
                          buffAtkMult: Math.min(2.0, +(u.buffAtkMult * 1.15).toFixed(2)),
                          activeBuffs: [...u.activeBuffs, { name: '전투 고양', atkMult: 1.15, turns: 2, color: '#4ade80' }]
                      }
                    : u
            )
        );
        setBannerMsg(`🧪 ${activeUnit.name} 보조행동 [전투 물약 & 고양] 사용!`);
    };

    // Dash Action (+100% movement meters)
    const handleDash = () => {
        if (!activeUnit || !activeUnit.hasAction || isBusy) return;
        addFloatText(activeUnit.x, activeUnit.y - 26, `💨 질주 (+${activeUnit.moveMeters.toFixed(1)}m)`, '#38bdf8', 1.1);
        spawnParticles(activeUnit.x, activeUnit.y, '#38bdf8', 16, 3.2);
        setUnits(prev =>
            prev.map(u =>
                u.id === activeUnit.id
                    ? { ...u, hasAction: false, remainingMeters: +(u.remainingMeters + u.moveMeters).toFixed(1) }
                    : u
            )
        );
        setBannerMsg(`💨 ${activeUnit.name} 질주! 이동 거리가 2배로 증가했습니다.`);
    };

    /** 사람은 크게, 몬스터는 조금 크게. 보스 그림은 원래 크다 */
    const drawnScaleOf = (u: Bg3Unit) => u.team === 'ally' || u.npcSprite ? BODY_SCALE : u.isBoss ? 1 : MONSTER_SCALE;

    // Main 60fps Canvas Renderer (ZERO square gridlines!)
    useEffect(() => {
        let rafId = 0;

        const render = (now: number) => {
            const canvas = canvasRef.current;
            if (!canvas) {
                rafId = requestAnimationFrame(loop);
                return;
            }
            // 화면 전체를 칠하므로 투명도 없는 캔버스로 만든다 (합성이 가벼움)
            const ctx = canvas.getContext('2d', { alpha: false });
            if (!ctx) return;

            const lowSpec = isLowSpec();
            const dpr = battlePixelRatio();
            const targetW = Math.floor(viewportSize.w * dpr);
            const targetH = Math.floor(viewportSize.h * dpr);
            if (canvas.width !== targetW || canvas.height !== targetH) {
                canvas.width = targetW;
                canvas.height = targetH;
            }

            ctx.save();
            ctx.scale(dpr, dpr);

            // Screen shake
            let shakeX = 0;
            let shakeY = 0;
            if (now < shakeRef.current.until) {
                const s = shakeRef.current.intensity * ((shakeRef.current.until - now) / 300);
                shakeX = (Math.random() - 0.5) * s * 2;
                shakeY = (Math.random() - 0.5) * s * 2;
            }

            // Smooth camera lerp toward target
            const follow = lowSpec ? 0.23 : 0.12; // 30fps에서도 같은 속도로 따라가게
            // '추적 중'이면 걷는 유닛을 따라간다. (턴이 바뀔 때만 카메라를 옮기면 걸어서 멀리 간 유닛이 화면 밖으로 나간다)
            const walking = walkAnimRef.current;
            if (walking && !overviewModeRef.current) {
                const wt = Math.max(0, Math.min(1, (now - walking.startTime) / walking.duration));
                cameraTargetRef.current = {
                    x: walking.sx + (walking.tx - walking.sx) * wt,
                    y: walking.sy + (walking.ty - walking.sy) * wt
                };
            }
            const cam = cameraRef.current;
            const camTo = cameraTargetRef.current;
            cam.x += (camTo.x - cam.x) * follow;
            cam.y += (camTo.y - cam.y) * follow;
            const ease = (from: number, to: number, snap: number) => Math.abs(to - from) < snap ? to : from + (to - from) * 0.16;
            tiltRef.current.now = ease(tiltRef.current.now, tiltRef.current.to, 0.002);
            hudRef.current.top = ease(hudRef.current.top, hudRef.current.toTop, 0.5);
            hudRef.current.bottom = ease(hudRef.current.bottom, hudRef.current.toBottom, 0.5);
            // 눈에 안 띄는 거리까지 오면 붙여서 완전히 멈춘다
            if (Math.abs(camTo.x - cam.x) < 0.3 && Math.abs(camTo.y - cam.y) < 0.3) { cam.x = camTo.x; cam.y = camTo.y; }

            stepCine(cineRef.current, now);
            const dim = dimRef.current;
            dim.now = ease(dim.now, now < dim.until ? dim.to : 0, 0.004);
            const { scale, offsetX, offsetY, tilt } = getTransform();
            // 끌어서 끝을 넘긴 만큼은 버린다 (되돌아올 때 헛돌지 않게)
            if (tilted && !overviewMode) cameraTargetRef.current = clampCam(cameraTargetRef.current.x, cameraTargetRef.current.y, scale, tilt);

            // 배경·바닥이 지난 프레임과 같으면 떠 둔 한 장을 찍고 다시 칠하지 않는다.
            // 시간에 따라 움직이는 바닥(대회장·훈련장)과 화면이 흔들리는 동안은 제외
            const groundUrl = getTerrainTileUrl(arena.cultureKey, 'ground');
            const backdropKey = !isTournamentArena && arena.arenaTheme !== 'training_ground' && arena.arenaTheme !== 'tournament' && !shakeX && !shakeY
                ? [canvas.width, canvas.height, offsetX, offsetY, scale, tilt, arenaW, arenaH, bgImgRef.current?.src, groundUrl, !!getCachedCityAssetImage(groundUrl)].join('|')
                : '';
            const backdrop = backdropRef.current;
            const reuseBackdrop = !!backdropKey && backdrop.key === backdropKey && !!backdrop.canvas;

            if (reuseBackdrop) {
                ctx.save();
                ctx.setTransform(1, 0, 0, 1, 0, 0);
                ctx.drawImage(backdrop.canvas!, 0, 0);
                ctx.restore();
            } else {
                // Fill dark slate backdrop
                ctx.fillStyle = '#070b14';
                ctx.fillRect(0, 0, viewportSize.w, viewportSize.h);

                // Background city illustration (subtle atmospheric bleed)
                if (bgImgRef.current && !tilted) {
                    ctx.save();
                    ctx.globalAlpha = 0.34;
                    const img = bgImgRef.current;
                    const coverScale = Math.max(viewportSize.w / img.width, viewportSize.h / img.height);
                    const dw = img.width * coverScale;
                    const dh = img.height * coverScale;
                    ctx.drawImage(img, (viewportSize.w - dw) / 2, (viewportSize.h - dh) / 2, dw, dh);
                    ctx.restore();
                }
            }

            ctx.translate(offsetX + shakeX, offsetY + shakeY);
            ctx.scale(scale, scale * tilt);
            /** 멀리 있는 것은 조금 작게, 가까운 것은 조금 크게 */
            const depthOf = (y: number) => tilted ? 1 + Math.max(-0.5, Math.min(0.5, ((y * scale * tilt + offsetY) / viewportSize.h) - 0.5)) * 0.24 : 1;
            const stand = (x: number, y: number, k: number, draw: () => void, foot = 0, lift = 0) => standAt(ctx, x, y, tilt, tilted ? k : 1, draw, foot, tilted ? lift : 0);
            const kOf = (u: Bg3Unit) => tilted ? (drawnScaleOf(u)) * depthOf(u.y) : 1;
            const textK = tilted ? Math.max(1, Math.min(1.5, 0.85 / scale)) : 1;
            const pill = (x: number, y: number, text: string, color: string, font?: string) => stand(x, y, textK, () => drawAimPill(ctx, x, y, text, color, font));

            // 전장 바깥은 같은 그림을 다시 깔지 않고, 색만 남긴 흐린 어둠으로 이어 준다
            if (tilted && !reuseBackdrop && bgImgRef.current) {
                const img = bgImgRef.current;
                const far = cachedLayer(`outside|${img.src}`, 28, 18, c => {
                    c.imageSmoothingQuality = 'high';
                    c.drawImage(img, 0, 0, 28, 18);
                });
                ctx.drawImage(far, -arenaW, -arenaH, arenaW * 3, arenaH * 3);
                ctx.fillStyle = 'rgba(5, 8, 18, 0.8)';
                ctx.fillRect(-arenaW, -arenaH, arenaW * 3, arenaH * 3);
            }

            // 토너먼트장 외곽 관중석 (아레나 클리핑 바깥쪽)
            let hasTournamentArt = false;
            if (isTournamentArena) {
                if (!bgImgRef.current) {
                    hasTournamentArt = drawTournamentTopBackdrop(ctx, arenaW, arenaH, tournamentArtKey);
                }
                // 큰 타격(화면 흔들림)이 나오면 관중이 잠깐 일제히 환호한다
                if (now < shakeRef.current.until) crowdExciteUntilRef.current = now + 1400;
                const excite = Math.max(0, Math.min(1, (crowdExciteUntilRef.current - now) / 900));
                if (!lowSpec) drawCrowd(ctx, tournamentSeats, now, excite, {
                    x0: -offsetX / scale,
                    y0: -offsetY / (scale * tilt),
                    x1: (viewportSize.w - offsetX) / scale,
                    y1: (viewportSize.h - offsetY) / (scale * tilt)
                }, tilt);
            }

            // Arena organic ground plate (2.5D battleground illustration scaled to cover arenaW x arenaH)
            ctx.save();
            ctx.beginPath();
            ctx.roundRect(0, 0, arenaW, arenaH, 24);
            ctx.clip();

            if (!reuseBackdrop) {
                // Soft edge vignette inside arena
                const paintVignette = (target: CanvasRenderingContext2D) => {
                    const vig = target.createRadialGradient(arenaW / 2, arenaH / 2, arenaH * 0.36, arenaW / 2, arenaH / 2, arenaW * 0.65);
                    vig.addColorStop(0, 'rgba(0,0,0,0)');
                    vig.addColorStop(1, 'rgba(2, 6, 23, 0.45)');
                    target.fillStyle = vig;
                    target.fillRect(0, 0, arenaW, arenaH);
                };
                let vignetted = false;

                if (bgImgRef.current) {
                    const img = bgImgRef.current;
                    const arenaCoverScale = Math.max(arenaW / img.width, arenaH / img.height) * 1.06;
                    const dw = img.width * arenaCoverScale;
                    const dh = img.height * arenaCoverScale;
                    ctx.drawImage(img, (arenaW - dw) / 2, (arenaH - dh) / 2, dw, dh);
                    paintVignette(ctx);
                    vignetted = true;
                    if (tilted) {
                        // 가장자리는 바깥 어둠으로 서서히 잠긴다
                        const edge = (x0: number, y0: number, x1: number, y1: number, x: number, y: number, w: number, h: number) => {
                            const g = ctx.createLinearGradient(x0, y0, x1, y1);
                            g.addColorStop(0, 'rgba(5, 8, 18, 0.86)');
                            g.addColorStop(0.4, 'rgba(5, 8, 18, 0.42)');
                            g.addColorStop(1, 'rgba(5, 8, 18, 0)');
                            ctx.fillStyle = g;
                            ctx.fillRect(x, y, w, h);
                        };
                        const d = Math.min(200, arenaH * 0.13);
                        edge(0, 0, 0, d, 0, 0, arenaW, d);
                        edge(0, arenaH, 0, arenaH - d, 0, arenaH - d, arenaW, d);
                        edge(0, 0, d, 0, 0, 0, d, arenaH);
                        edge(arenaW, 0, arenaW - d, 0, arenaW - d, 0, d, arenaH);
                    }
                } else if (hasTournamentArt) {
                    // 경기장 그림에 바닥이 이미 들어 있다
                } else if (arena.arenaTheme === 'training_ground' || arena.arenaTheme === 'tournament') {
                    drawThemedArenaGround(ctx, arenaW, arenaH, arena.arenaTheme, now);
                } else {
                    const groundImg = getCachedCityAssetImage(getTerrainTileUrl(arena.cultureKey, 'ground'));
                    if (groundImg) {
                        // 타일 수백 장을 매 프레임 깔지 않고 한 번 만든 판을 찍는다
                        const layer = cachedLayer(`${arena.cultureKey}|${arenaW}x${arenaH}`, arenaW, arenaH, c => {
                            c.globalAlpha = 0.56;
                            const tileSz = 112;
                            for (let gx = 0; gx < arenaW; gx += tileSz) {
                                for (let gy = 0; gy < arenaH; gy += tileSz) {
                                    c.drawImage(groundImg, gx, gy, tileSz, tileSz);
                                }
                            }
                            c.globalAlpha = 1;
                            paintVignette(c);
                        });
                        ctx.drawImage(layer, 0, 0);
                        vignetted = true;
                    } else {
                        const grad = ctx.createRadialGradient(arenaW / 2, arenaH / 2, 120, arenaW / 2, arenaH / 2, arenaW * 0.72);
                        grad.addColorStop(0, 'rgba(30, 58, 42, 0.72)');
                        grad.addColorStop(1, 'rgba(15, 23, 42, 0.85)');
                        ctx.fillStyle = grad;
                        ctx.fillRect(0, 0, arenaW, arenaH);
                    }
                }

                if (!hasTournamentArt && !vignetted) paintVignette(ctx);
                // 카메라가 두 프레임 연속 같은 자리면 지금까지 그린 것을 떠 둔다
                if (backdropKey && backdrop.lastKey === backdropKey) {
                    const snap = backdrop.canvas || (backdrop.canvas = document.createElement('canvas'));
                    snap.width = canvas.width;
                    snap.height = canvas.height;
                    snap.getContext('2d', { alpha: false })!.drawImage(canvas, 0, 0);
                    backdrop.key = backdropKey;
                }
            }
            backdrop.lastKey = backdropKey;
            drawBossPhaseScars(ctx, phaseScarsRef.current, arenaW, arenaH, now);
            if (tilted) {
                ctx.save();
                ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
                const haze = ctx.createLinearGradient(0, 0, 0, viewportSize.h * 0.55);
                haze.addColorStop(0, 'rgba(30, 41, 72, 0.62)');
                haze.addColorStop(1, 'rgba(30, 41, 72, 0)');
                ctx.fillStyle = haze;
                ctx.fillRect(0, 0, viewportSize.w, viewportSize.h * 0.55);
                ctx.restore();
            }

            // 0. 일반 사냥 전용 '도망 구역 (Escape Zone)' 렌더링 (전장 하단 후방)
            if (canFlee) {
                const escTop = arenaH - 132;
                const pulse = 0.16 + Math.abs(Math.sin(now * 0.004)) * 0.12;
                ctx.save();
                ctx.fillStyle = `rgba(16, 185, 129, ${pulse})`;
                ctx.fillRect(24, escTop, arenaW - 48, 110);
                ctx.strokeStyle = 'rgba(52, 211, 153, 0.85)';
                ctx.lineWidth = 2.5;
                ctx.setLineDash([10, 6]);
                ctx.strokeRect(24, escTop, arenaW - 48, 110);
                ctx.setLineDash([]);
                const portalImg = getEscapePortalImage();
                if (portalImg && portalImg.complete && portalImg.naturalWidth > 0) {
                    const pw = 112;
                    const ph = 76;
                    ctx.globalAlpha = 0.88;
                    ctx.drawImage(portalImg, arenaW * 0.5 - pw / 2, escTop + 26, pw, ph);
                    ctx.globalAlpha = 1;
                }
                const fleeText = '🏃 도망 구역';
                ctx.font = 'bold 12px sans-serif';
                const ftw = ctx.measureText(fleeText).width + 20;
                const fty = escTop + 98;
                stand(arenaW * 0.5, fty, textK, () => {
                ctx.fillStyle = 'rgba(6, 78, 59, 0.92)';
                ctx.beginPath();
                ctx.roundRect(arenaW * 0.5 - ftw / 2, fty - 14, ftw, 20, 6);
                ctx.fill();
                ctx.strokeStyle = 'rgba(52, 211, 153, 0.75)';
                ctx.lineWidth = 1;
                ctx.stroke();
                ctx.textAlign = 'center';
                ctx.fillStyle = '#a7f3d0';
                ctx.fillText(fleeText, arenaW * 0.5, fty);
                });
                ctx.restore();
            }

            // 1. Organic Elemental Surface Pools (+ 의미 안내 라벨 필 표기!)
            surfacesRef.current.forEach(pool => {
                const st = BG3_SURFACE_INFO[pool.type] || BG3_SURFACE_INFO.water;
                const pulse = 1 + Math.sin(now * 0.004 + pool.x) * 0.04;
                const r = pool.radius * pulse;
                const newArt = tilted ? surfaceArt(pool.type) : null;
                const surfImg = newArt || getCachedCityAssetImage(getPropAssetUrl('srpg', `surface_${pool.type}`));
                if (surfImg) {
                    ctx.save();
                    ctx.globalAlpha = 0.86;
                    const dw = r * 2.15;
                    const dh = r * (newArt ? 2.15 : 1.85);
                    ctx.drawImage(surfImg, pool.x - dw / 2, pool.y - dh / 2, dw, dh);
                    ctx.restore();
                } else {
                    const rg = ctx.createRadialGradient(pool.x, pool.y, r * 0.15, pool.x, pool.y, r);
                    rg.addColorStop(0, st.edge);
                    rg.addColorStop(0.65, st.fill);
                    rg.addColorStop(1, 'rgba(0,0,0,0)');
                    ctx.fillStyle = rg;
                    ctx.beginPath();
                    ctx.ellipse(pool.x, pool.y, r * 1.12, r * 0.88, 0, 0, Math.PI * 2);
                    ctx.fill();
                }

                const sInfo = BG3_SURFACE_INFO[pool.type];
                if (sInfo && !tilted) {
                    ctx.save();
                    enterStand(ctx, pool.x, pool.y, tilt, textK);
                    ctx.font = 'bold 9.5px sans-serif';
                    const tw = textWidth(ctx, sInfo.label) + 10;
                    ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
                    ctx.beginPath();
                    ctx.roundRect(pool.x - tw / 2, pool.y - 8, tw, 16, 5);
                    ctx.fill();
                    ctx.textAlign = 'center';
                    ctx.fillStyle = sInfo.textColor;
                    ctx.fillText(sInfo.label, pool.x, pool.y + 3);
                    ctx.restore();
                }
            });

            if (tilted && !lowSpec) surfacesRef.current.forEach(pool => {
                drawPoolLife(ctx, pool, now, weather === 'rain');
                const rise = riseColorOf(pool.type);
                if (rise) drawRisers(ctx, pool.x, pool.y, pool.radius, rise, pool.type === 'fire' ? 12 : 6, pool.type === 'fire' ? 120 : 80, now);
            });
            drawGroundMarks(ctx, groundMarksRef.current, now);

            // 2. Boss Telegraph Danger Circles
            /** 소품과 어둠 위에 다시 그리는 사거리 선과 글자 */
            const reachTop: Array<() => void> = [];
            const named = new Set<string>();
            telegraphsRef.current.forEach(tg => {
                const owner = unitsRef.current.find(u => u.id === tg.bossId);
                const color = TELEGRAPH_COLOR[owner ? bossKindOf(owner) : 'normal'];
                drawTelegraph(ctx, tg, color, now, Math.max(1, 0.9 / scale));
                // 여러 갈래여도 이름은 한 번만
                if (named.has(tg.bossId)) return;
                named.add(tg.bossId);
                const at = telegraphLabelAt(tg);
                reachTop.push(() => pill(at.x, at.y, `⚠️ ${tg.skillName}`, color));
            });

            // 3. Active Unit Move Range Circle & Enemy Melee Threat Circles
            const curActive = unitsRef.current.find(u => u.id === activeUnitId && u.hp > 0);
            if (curActive && curActive.team === 'ally' && !battleEnded) {
                const turnKey = `${curActive.id}|${roundNum}`;
                if (turnMetersRef.current.key !== turnKey) turnMetersRef.current = { key: turnKey, max: curActive.remainingMeters };
                turnMetersRef.current.max = Math.max(turnMetersRef.current.max, curActive.remainingMeters);
                const showReach = actionMode === 'move' && curActive.hasAction && !walkAnimRef.current
                    && (curActive.remainingMeters <= 0.35 || curActive.remainingMeters < turnMetersRef.current.max - 0.05);
                /** 멀리서 봐도 선이 가늘어지지 않게 화면 기준 굵기로 바꾼다 */
                const line = (px: number) => px * Math.max(1, 0.9 / scale);
                // Remaining movement circle (선명한 시안 실선 + 상단 이동거리 라벨 필!)
                if (actionMode === 'move' && curActive.remainingMeters > 0.2) {
                    const mrPx = metersToPx(curActive.remainingMeters);
                    ctx.save();
                    ctx.strokeStyle = '#22d3ee';
                    // 공격 사거리가 함께 보일 때는 이동 원을 옅은 선으로만 남긴다
                    ctx.fillStyle = showReach ? 'rgba(34, 211, 238, 0)' : 'rgba(34, 211, 238, 0.10)';
                    ctx.globalAlpha = showReach ? 0.45 : 1;
                    ctx.lineWidth = line(showReach ? 1.6 : 2.8);
                    ctx.beginPath();
                    ctx.arc(curActive.x, curActive.y, mrPx, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();

                    ctx.globalAlpha = 1;
                    // 이동 가능 거리 필 라벨 (원 상단)
                    const moveLabel = `${curActive.remainingMeters.toFixed(1)}m`;
                    // 기울인 시점은 인물이 커서 위쪽 라벨이 이름을 가린다: 원 아래에 둔다
                    const labelY = tilted ? curActive.y + mrPx + 32 : curActive.y - mrPx;
                    enterStand(ctx, curActive.x, tilted ? curActive.y + mrPx : labelY, tilt, textK);
                    ctx.font = 'bold 11.5px sans-serif';
                    const mTw = textWidth(ctx, moveLabel) + 14;
                    ctx.fillStyle = 'rgba(2, 6, 23, 0.9)';
                    ctx.beginPath();
                    ctx.roundRect(curActive.x - mTw / 2, labelY - 23, mTw, 19, 6);
                    ctx.fill();
                    ctx.strokeStyle = '#22d3ee';
                    ctx.lineWidth = 1.3;
                    ctx.stroke();
                    ctx.textAlign = 'center';
                    ctx.fillStyle = '#a5f3fc';
                    ctx.fillText(moveLabel, curActive.x, labelY - 9.5);
                    ctx.restore();
                }

                // 사거리(닿는 거리) 원 공통 — 이동 원(시안 실선·채움)과 구별되게 행동 색 + 선명한 이중 링
                const drawReachRing = (radiusM: number, color: string, label: string, strong = false) => {
                    const rPx = metersToPx(radiusM);
                    const ring = () => { ctx.beginPath(); ctx.arc(curActive.x, curActive.y, rPx, 0, Math.PI * 2); };
                    ctx.save();
                    // 안쪽은 옅게, 끝으로 갈수록 진하게 칠해 어디까지 닿는지 한눈에 보인다
                    const fill = ctx.createRadialGradient(curActive.x, curActive.y, rPx * 0.45, curActive.x, curActive.y, rPx);
                    fill.addColorStop(0, `${color}${strong ? '12' : '0c'}`);
                    fill.addColorStop(1, `${color}${strong ? '52' : '38'}`);
                    ctx.fillStyle = fill;
                    ring();
                    ctx.fill();
                    // 어두운 테 위에 밝은 실선: 밝은 바닥에서도 어두운 바닥에서도 보인다
                    ctx.strokeStyle = 'rgba(2, 6, 23, 0.75)';
                    ctx.lineWidth = line(strong ? 8 : 6.5);
                    ring();
                    ctx.stroke();
                    ctx.strokeStyle = color;
                    ctx.lineWidth = line(strong ? 4.2 : 3.2);
                    ring();
                    ctx.stroke();
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
                    ctx.lineWidth = line(1.4);
                    ctx.setLineDash([16, 22]);
                    ctx.lineDashOffset = -now * 0.02;
                    ring();
                    ctx.stroke();
                    ctx.restore();
                    reachTop.push(() => {
                        if (tilted) {
                            // 앞쪽 반원은 또렷하게, 인물 뒤로 지나가는 반원은 옅게
                            [[0, Math.PI, 1], [Math.PI, Math.PI * 2, 0.4]].forEach(([from, to, alpha]) => {
                                ctx.save();
                                ctx.globalAlpha = alpha;
                                ctx.strokeStyle = 'rgba(2, 6, 23, 0.7)';
                                ctx.lineWidth = line(strong ? 7 : 5.5);
                                ctx.beginPath();
                                ctx.arc(curActive.x, curActive.y, rPx, from, to);
                                ctx.stroke();
                                ctx.strokeStyle = color;
                                ctx.lineWidth = line(strong ? 4 : 3);
                                ctx.stroke();
                                ctx.restore();
                            });
                        }
                        pill(curActive.x, tilted ? curActive.y + rPx + 34 : curActive.y - rPx - 14, label, color, 'bold 11.5px sans-serif');
                    });
                };

                // 도약 사거리
                if (actionMode === 'jump') {
                    const jumpReach = getBg3JumpReach(curActive);
                    drawReachRing(jumpReach, BG3_AIM_COLORS.reposition, `🦘 도약 ${jumpReach.toFixed(1)}m (이동력 소모)`);
                }

                // 밀치기 사거리
                if (actionMode === 'shove') {
                    drawReachRing(SHOVE_RANGE_METERS, BG3_AIM_COLORS.shove, `${SHOVE_RANGE_METERS}m`);
                }

                // 아이템 사거리
                if (actionMode === 'item' && pendingItemUse) {
                    drawReachRing(
                        pendingItemUse.rangeMeters,
                        pendingItemUse.isEnemyTarget ? BG3_AIM_COLORS.attack : BG3_AIM_COLORS.support,
                        `${pendingItemUse.rangeMeters}m`
                    );
                }

                // 공격·스킬 시전 사거리 (이동 완료 후 주행동이 남아있으면 기본 공격 사거리도 자동 표시)
                const effectiveTargeting =
                    currentTargeting ||
                    (showReach
                        ? getBg3SkillTargeting(curActive, null)
                        : null);
                if (effectiveTargeting) {
                    const isBasicAttack = actionMode === 'attack' || !currentTargeting;
                    const reachColor = effectiveTargeting.isTeleport
                        ? BG3_AIM_COLORS.reposition
                        : effectiveTargeting.isSupport
                            ? BG3_AIM_COLORS.support
                            : BG3_AIM_COLORS.attack;
                    drawReachRing(
                        effectiveTargeting.rangeMeters,
                        reachColor,
                        `${isBasicAttack ? '⚔️ 공격 ' : ''}${effectiveTargeting.rangeMeters.toFixed(1)}m`,
                        isBasicAttack
                    );

                    // 일반 공격 모드일 때 사거리·시야 내 타격 가능한 적 유닛 발밑 강조 링
                    if (isBasicAttack) {
                        const pulse = 0.55 + 0.35 * Math.sin(now * 0.008);
                        unitsRef.current.forEach(e => {
                            if (e.team !== 'enemy' || e.hp <= 0) return;
                            const distM = pxToMeters(distPx(curActive.x, curActive.y, e.x, e.y));
                            if (distM > effectiveTargeting.rangeMeters + 0.6) return;
                            if (!hasBg3LineOfSight(curActive.x, curActive.y, e.x, e.y, arena.obstacles)) return;
                            ctx.save();
                            ctx.beginPath();
                            ctx.arc(e.x, e.y + (tilted ? FOOT : 0), (e.radius + 12) * (tilted ? kOf(e) : 1), 0, Math.PI * 2);
                            ctx.fillStyle = `rgba(239, 68, 68, ${0.22 + pulse * 0.2})`;
                            ctx.fill();
                            ctx.strokeStyle = `rgba(254, 202, 202, ${0.45 + pulse * 0.5})`;
                            ctx.lineWidth = line(3.4);
                            ctx.stroke();
                            ctx.restore();
                        });
                    }
                }

                // Enemy melee threat circles (red dashed)
                unitsRef.current.forEach(e => {
                    if (e.team === 'enemy' && e.hp > 0 && e.hasReaction) {
                        ctx.save();
                        ctx.strokeStyle = 'rgba(244, 63, 94, 0.34)';
                        ctx.lineWidth = 1.5;
                        ctx.setLineDash([4, 4]);
                        ctx.beginPath();
                        ctx.arc(e.x, e.y, metersToPx(e.meleeThreatMeters), 0, Math.PI * 2);
                        ctx.stroke();
                        ctx.restore();
                    }
                });
            }

            // 4. Organic SRPG Obstacles & Tactical Zones
            // 설명은 가리킨 것, 또는 지금 차례인 아군이 들어가 있는 것 하나만 띄운다
            const tipAt = hoverWorldRef.current;
            const near = (p: { x: number; y: number }, o: { x: number; y: number }, r: number) => distPx(p.x, p.y, o.x, o.y) <= r;
            const standing = curActive && curActive.team === 'ally' && !walkAnimRef.current ? curActive : null;
            const tipObstacle = !tilted ? undefined
                : (tipAt && arena.obstacles.find(o => near(tipAt, o, o.radius + 8) || (Math.abs(tipAt.x - o.x) < o.radius * 0.8 && tipAt.y < o.y && o.y - tipAt.y < propHeight(o, arena.cultureKey) * PROP_SCALE * 0.8 / tilt)))
                || (standing && arena.obstacles.find(o => (o.evaBonus || o.defBonus || o.healPct) && near(standing, o, o.radius)));
            const tipSurface = !tilted || tipObstacle ? undefined
                : (tipAt && surfacesRef.current.find(s => near(tipAt, s, s.radius))) || (standing && surfacesRef.current.find(s => near(standing, s, s.radius)));
            const drawObstacle = (obs: (typeof arena.obstacles)[number]) => {
                // Soft aura ring for tactical zones & destructible objects
                const pointed = tipObstacle?.id === obs.id;
                if (tilted && !pointed) {
                    // 테두리도 가리키거나 그 안에 섰을 때만 보인다
                } else if (obs.destructible) {
                    const dColor = obs.explosionEffect === 'fire' ? 'rgba(249, 115, 22, 0.7)' : obs.explosionEffect === 'ice' ? 'rgba(56, 189, 248, 0.7)' : 'rgba(192, 132, 252, 0.7)';
                    ctx.save();
                    ctx.strokeStyle = dColor;
                    ctx.lineWidth = 2;
                    ctx.setLineDash([4, 3]);
                    ctx.beginPath();
                    ctx.arc(obs.x, obs.y, obs.radius + 8, 0, Math.PI * 2);
                    ctx.stroke();
                    ctx.restore();
                } else if (obs.defBonus || obs.evaBonus || obs.healPct) {
                    ctx.save();
                    ctx.strokeStyle = obs.healPct ? 'rgba(74, 222, 128, 0.35)' : obs.defBonus ? 'rgba(250, 204, 21, 0.35)' : 'rgba(134, 239, 172, 0.3)';
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.arc(obs.x, obs.y, obs.radius + 14, 0, Math.PI * 2);
                    ctx.stroke();
                    ctx.restore();
                }

                ctx.save();
                const obsK = tilted ? PROP_SCALE * depthOf(obs.y) : 1;
                enterStand(ctx, obs.x, obs.y, tilt, obsK, tilted ? obs.radius * 0.6 : 0);
                // 뒤에 선 유닛이 가려지면 비쳐 보이게 한다
                const tall = (tilted ? propHeight(obs, arena.cultureKey) * 0.85 : obs.radius * 1.7) * obsK / tilt;
                if (tilted && unitsRef.current.some(u => u.hp > 0 && u.y < obs.y && obs.y - u.y < tall && Math.abs(u.x - obs.x) < obs.radius * 1.1)) ctx.globalAlpha = 0.6;
                // Ground shadow
                ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
                ctx.beginPath();
                ctx.ellipse(obs.x, obs.y + obs.radius * 0.55, obs.radius * 0.95, obs.radius * 0.42, 0, 0, Math.PI * 2);
                ctx.fill();

                if (!drawTrainingGroundProp(ctx, obs) && !(tilted && drawArenaProp(ctx, obs, arena.cultureKey, obs.y + obs.radius * 0.72, sunShadow, now, weather === 'rain' ? 1.9 : 1, lowSpec))) {
                    const img = getCachedCityAssetImage(getPropAssetUrl('srpg', obs.part));
                    if (img) {
                        const drawSz = obs.radius * 2.15;
                        ctx.drawImage(img, obs.x - drawSz / 2, obs.y - drawSz / 2 - 4, drawSz, drawSz);
                    }
                }

                // 전술 오브젝트 효과 안내 라벨 (파괴 가능 오브젝트 / 숲 회피+ / 성채 방어+ / 제단 회복+)
                const obsTip = obs.destructible
                    ? `${obs.explosionEffect === 'fire' ? '🔥' : obs.explosionEffect === 'ice' ? '❄️' : '⚡'} ${obs.label} (공격 시 폭발)`
                    : obs.kind === 'fort'
                    ? `🏰 ${obs.label} (1회성: +${obs.healPct || 15}% 회복 후 소멸)`
                    : obs.healPct
                        ? `✨ ${obs.label} (매턴 +${obs.healPct}%)`
                        : obs.defBonus
                            ? `🛡️ ${obs.label} (방어 +${obs.defBonus})`
                            : obs.evaBonus
                                ? `🌿 ${obs.label} (회피 +${obs.evaBonus}%)`
                                : obs.label || '';
                if (obsTip && !tilted) {
                    ctx.save();
                    ctx.font = 'bold 9px sans-serif';
                    const otw = textWidth(ctx, obsTip) + 10;
                    ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
                    ctx.beginPath();
                    ctx.roundRect(obs.x - otw / 2, obs.y + obs.radius * 0.68, otw, 15, 4);
                    ctx.fill();
                    ctx.textAlign = 'center';
                    ctx.fillStyle = obs.healPct ? '#86efac' : obs.defBonus ? '#fde68a' : obs.evaBonus ? '#a7f3d0' : '#cbd5e1';
                    ctx.fillText(obsTip, obs.x, obs.y + obs.radius * 0.68 + 10.5);
                    ctx.restore();
                }
                ctx.restore();
            };
            if (tilted) {
                // 세워 그린 그림이 전장 위쪽 끝에서 잘리지 않게 오려 내기를 끝낸다
                ctx.restore();
                ctx.save();
            } else arena.obstacles.forEach(drawObstacle);

            // 5. 조준 미리보기 — 실제 실행 규칙과 같은 판정으로 "누르면 일어날 일"을 그린다
            //    시안=이동 · 주황=공격 · 초록=지원 · 보라=도약/순간이동 · 흰색=밀치기 · 빨강=불가
            const hover = hoverWorldRef.current;
            let aimPreview: Bg3AimPreview | null = null;
            if (hover && curActive && curActive.team === 'ally' && !isBusy && !battleEnded) {
                aimPreview = buildAimPreview(hover, curActive);
                const pv = aimPreview;
                const color = BG3_AIM_COLORS[pv.tone];
                const tg = pv.kind === 'target' && actionMode === 'move' ? getBg3SkillTargeting(curActive, null) : currentTargeting;

                if (pv.kind === 'move') {
                    const stop = pv.stopPoint;
                    ctx.save();
                    if (stop) {
                        // 실제로 가는 구간: 시안 실선 (장애물을 돌아가면 꺾인 경로)
                        ctx.strokeStyle = BG3_AIM_COLORS.move;
                        ctx.lineWidth = 3.5;
                        ctx.lineCap = 'round';
                        ctx.lineJoin = 'round';
                        ctx.beginPath();
                        ctx.moveTo(curActive.x, curActive.y);
                        (pv.path && pv.path.length ? pv.path : [stop]).forEach(p => ctx.lineTo(p.x, p.y));
                        ctx.stroke();
                        // 닿지 못하는 나머지 구간: 빨간 점선
                        if (pv.clamped) {
                            ctx.strokeStyle = 'rgba(239, 68, 68, 0.75)';
                            ctx.lineWidth = 2;
                            ctx.setLineDash([5, 6]);
                            ctx.beginPath();
                            ctx.moveTo(stop.x, stop.y);
                            ctx.lineTo(hover.x, hover.y);
                            ctx.stroke();
                            ctx.setLineDash([]);
                            ctx.beginPath();
                            ctx.arc(hover.x, hover.y, 6, 0, Math.PI * 2);
                            ctx.stroke();
                        }
                        // 도착 지점 발자국 표식
                        ctx.fillStyle = 'rgba(34, 211, 238, 0.28)';
                        ctx.strokeStyle = BG3_AIM_COLORS.move;
                        ctx.lineWidth = 2.5;
                        ctx.beginPath();
                        ctx.ellipse(stop.x, stop.y + (tilted ? FOOT / 2 : 14), (curActive.radius + 4) * (tilted ? 1.3 : 1), (curActive.radius + 4) * (tilted ? 1 : 0.45), 0, 0, Math.PI * 2);
                        ctx.fill();
                        ctx.stroke();
                        pill(stop.x, stop.y - curActive.radius - 30, pv.label, BG3_AIM_COLORS.move);
                    } else {
                        // 설 수 없는 곳: 빨간 X
                        ctx.strokeStyle = BG3_AIM_COLORS.invalid;
                        ctx.lineWidth = 3;
                        ctx.beginPath();
                        ctx.moveTo(hover.x - 9, hover.y - 9);
                        ctx.lineTo(hover.x + 9, hover.y + 9);
                        ctx.moveTo(hover.x + 9, hover.y - 9);
                        ctx.lineTo(hover.x - 9, hover.y + 9);
                        ctx.stroke();
                        pill(hover.x, hover.y - 26, pv.label, BG3_AIM_COLORS.invalid);
                    }
                    ctx.restore();
                } else if (pv.kind === 'jump' || pv.kind === 'teleport') {
                    ctx.save();
                    ctx.strokeStyle = color;
                    ctx.lineWidth = 3;
                    ctx.setLineDash(pv.kind === 'teleport' ? [6, 5] : []);
                    ctx.beginPath();
                    ctx.moveTo(curActive.x, curActive.y);
                    if (pv.kind === 'jump') {
                        ctx.quadraticCurveTo((curActive.x + hover.x) / 2, Math.min(curActive.y, hover.y) - 90, hover.x, hover.y);
                    } else {
                        ctx.lineTo(hover.x, hover.y);
                    }
                    ctx.stroke();
                    ctx.setLineDash([]);
                    ctx.fillStyle = `${color}40`;
                    ctx.beginPath();
                    ctx.ellipse(hover.x, hover.y + (tilted ? FOOT / 2 : 14), (curActive.radius + 4) * (tilted ? 1.3 : 1), (curActive.radius + 4) * (tilted ? 1 : 0.45), 0, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();
                    ctx.restore();
                    pill(hover.x, hover.y - curActive.radius - 30, pv.label, color);
                } else if (tg && (pv.kind === 'target' || pv.kind === 'none') && actionMode !== 'item' && actionMode !== 'shove') {
                    // 효과 범위(채워진 영역) — 사거리 원(점선)과 구별
                    const areaColor = pv.valid ? color : pv.targets.length === 0 && pv.tone !== 'invalid' ? color : BG3_AIM_COLORS.invalid;
                    ctx.save();
                    if (!tg.isSupport || tg.shape !== 'single') {
                        // 시전자 → 조준점 가이드선
                        ctx.strokeStyle = `${areaColor}99`;
                        ctx.lineWidth = 1.6;
                        ctx.setLineDash([4, 4]);
                        ctx.beginPath();
                        ctx.moveTo(curActive.x, curActive.y);
                        ctx.lineTo(pv.focus ? pv.focus.x : hover.x, pv.focus ? pv.focus.y : hover.y);
                        ctx.stroke();
                        ctx.setLineDash([]);
                    }
                    if (tg.shape === 'circle') {
                        const rPx = metersToPx(tg.aoeRadiusMeters);
                        ctx.fillStyle = `${areaColor}40`;
                        ctx.strokeStyle = areaColor;
                        ctx.lineWidth = 3;
                        ctx.beginPath();
                        ctx.arc(hover.x, hover.y, rPx, 0, Math.PI * 2);
                        ctx.fill();
                        ctx.stroke();
                        ctx.restore();
                        pill(hover.x, hover.y - rPx - 14, `${pv.label} · 범위 ${tg.aoeRadiusMeters.toFixed(1)}m`, areaColor);
                    } else if (tg.shape === 'cone') {
                        const ang = Math.atan2(hover.y - curActive.y, hover.x - curActive.x);
                        const rPx = metersToPx(tg.rangeMeters);
                        const halfRad = (((tg.coneAngleDeg || 60) * Math.PI) / 180) * 0.5;
                        ctx.fillStyle = `${areaColor}40`;
                        ctx.strokeStyle = areaColor;
                        ctx.lineWidth = 3;
                        ctx.beginPath();
                        ctx.moveTo(curActive.x, curActive.y);
                        ctx.arc(curActive.x, curActive.y, rPx, ang - halfRad, ang + halfRad);
                        ctx.closePath();
                        ctx.fill();
                        ctx.stroke();
                        ctx.restore();
                        pill(hover.x, hover.y - 30, pv.label, areaColor);
                    } else if (tg.shape === 'square') {
                        const ang = Math.atan2(hover.y - curActive.y, hover.x - curActive.x);
                        const wPx = metersToPx(tg.squareWidthMeters || 5);
                        const lPx = metersToPx(tg.squareLengthMeters || 10);
                        ctx.translate(curActive.x, curActive.y);
                        ctx.rotate(ang);
                        ctx.fillStyle = `${areaColor}40`;
                        ctx.strokeStyle = areaColor;
                        ctx.lineWidth = 3;
                        ctx.fillRect(0, -wPx / 2, lPx, wPx);
                        ctx.strokeRect(0, -wPx / 2, lPx, wPx);
                        ctx.restore();
                        pill(hover.x, hover.y - 30, pv.label, areaColor);
                    } else {
                        ctx.restore();
                        // 단일 대상: 대상이 잡히면 대상 쪽에 라벨, 없으면 커서에 작은 과녁 + 안내
                        if (pv.focus) {
                            stand(pv.focus.x, pv.focus.y, kOf(pv.focus), () => drawAimPill(ctx, pv.focus!.x, getBg3UnitHeadTopY(pv.focus!) - (tilted ? 26 : 60), pv.label, areaColor), FOOT);
                        } else {
                            ctx.save();
                            ctx.strokeStyle = `${color}cc`;
                            ctx.lineWidth = 2;
                            ctx.beginPath();
                            ctx.arc(hover.x, hover.y, 14, 0, Math.PI * 2);
                            ctx.moveTo(hover.x - 20, hover.y);
                            ctx.lineTo(hover.x + 20, hover.y);
                            ctx.moveTo(hover.x, hover.y - 20);
                            ctx.lineTo(hover.x, hover.y + 20);
                            ctx.stroke();
                            ctx.restore();
                            pill(hover.x, hover.y - 32, pv.label, color);
                        }
                    }
                } else if (pv.focus) {
                    // 아이템·밀치기 단일 대상
                    stand(pv.focus.x, pv.focus.y, kOf(pv.focus), () => drawAimPill(ctx, pv.focus!.x, getBg3UnitHeadTopY(pv.focus!) - (tilted ? 26 : 60), pv.label, color), FOOT);
                } else if (pv.label) {
                    pill(hover.x, hover.y - 26, pv.label, color);
                }

                // 맞을 대상 발밑 링 (유닛보다 먼저 그려서 발밑에 깔리게)
                pv.targets.forEach(t => stand(t.x, t.y, kOf(t), () => drawAimTargetRing(ctx, t, BG3_AIM_COLORS[pv.valid ? pv.tone : 'invalid'], now, t === pv.focus), FOOT));
            }

            // 6. Units (Sorted by Y for 2.5D depth — 전투불능 동료는 무덤/비석 오브젝트로 유지 표기!)
            const isResTargetMode = actionMode === 'skill' && isBg3ResurrectionSkill(selectedSkill);
            const sortedUnits = [...unitsRef.current]
                .filter(u => u.hp > 0 || (u.team === 'ally' && !u.isSummon) || now - (deathAtRef.current[u.id] ?? -1e9) < DISSOLVE_MS)
                .sort((a, b) => a.y - b.y);
            const heldDraws: Array<() => void> = [];
            // 이름표와 체력바는 어둠 위에 그려 언제나 또렷하게 한다
            const plates: Array<() => void> = [];
            /** 걷거나 밀려나는 중에도 빛이 몸을 따라가게, 이번 프레임에 그린 자리 */
            const drawnAt: Record<string, { x: number; y: number }> = {};
            const drawUnit = (u: Bg3Unit) => {
                // 통합 프레임 재생 중인 시전자는 그림 안에 있으므로 스프라이트를 그리지 않는다
                const hiddenWin = hiddenWindowRef.current[u.id];
                if (hiddenWin && now >= hiddenWin.from && now < hiddenWin.until) return;
                // 전투불능 동료 -> 무덤(비석) 오브젝트 렌더링 (추후 assets/visuals/gravestone.png 생성 시 자동 표시)
                if (u.hp <= 0 && u.team === 'ally' && !u.isSummon) {
                    const gx = u.x;
                    const gy = u.y;
                    ctx.save();
                    enterStand(ctx, gx, gy, tilt, kOf(u), FOOT);

                    // 부활 스킬 선택 중일 때 황금빛 부활 가능 펄스 링 표시
                    if (isResTargetMode) {
                        const pulse = 1 + Math.sin(now * 0.008) * 0.14;
                        ctx.strokeStyle = 'rgba(250, 204, 21, 0.92)';
                        ctx.lineWidth = 3;
                        ctx.setLineDash([7, 5]);
                        ctx.beginPath();
                        ctx.ellipse(gx, gy + 10, (u.radius + 10) * pulse, (u.radius + 10) * 0.52 * pulse, 0, 0, Math.PI * 2);
                        ctx.stroke();
                        ctx.setLineDash([]);
                    }

                    // 바닥 그림자 & 흙무덤
                    ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
                    ctx.beginPath();
                    ctx.ellipse(gx, gy + 14, 24, 10, 0, 0, Math.PI * 2);
                    ctx.fill();

                    ctx.fillStyle = '#44403c';
                    ctx.beginPath();
                    ctx.ellipse(gx, gy + 10, 20, 8, 0, 0, Math.PI * 2);
                    ctx.fill();

                    const graveImg = getGravestoneImage();
                    if (graveImg && graveImg.complete && graveImg.naturalWidth > 0) {
                        const gw = 48;
                        const gh = 54;
                        ctx.drawImage(graveImg, gx - gw / 2, gy - gh + 14, gw, gh);
                    } else {
                        // 스타일리시 캔버스 석재 비석 (추후 이미지 생성 전까지 기본 표시)
                        const stoneGrad = ctx.createLinearGradient(gx - 15, gy - 32, gx + 15, gy + 10);
                        stoneGrad.addColorStop(0, '#94a3b8');
                        stoneGrad.addColorStop(0.55, '#64748b');
                        stoneGrad.addColorStop(1, '#334155');
                        ctx.fillStyle = stoneGrad;
                        ctx.strokeStyle = '#1e293b';
                        ctx.lineWidth = 2;
                        ctx.beginPath();
                        ctx.moveTo(gx - 14, gy + 8);
                        ctx.lineTo(gx - 14, gy - 16);
                        ctx.arc(gx, gy - 16, 14, Math.PI, 0, false);
                        ctx.lineTo(gx + 14, gy + 8);
                        ctx.closePath();
                        ctx.fill();
                        ctx.stroke();

                        // 비석 받침대
                        ctx.fillStyle = '#475569';
                        ctx.fillRect(gx - 18, gy + 5, 36, 6);
                        ctx.strokeRect(gx - 18, gy + 5, 36, 6);

                        // 각인 십자가
                        ctx.strokeStyle = '#cbd5e1';
                        ctx.lineWidth = 2.2;
                        ctx.beginPath();
                        ctx.moveTo(gx, gy - 23);
                        ctx.lineTo(gx, gy - 5);
                        ctx.moveTo(gx - 6, gy - 16);
                        ctx.lineTo(gx + 6, gy - 16);
                        ctx.stroke();
                    }

                    // 이름표 & 상태 안내
                    ctx.font = 'bold 10px sans-serif';
                    ctx.textAlign = 'center';
                    const label = isResTargetMode ? `✨ ${u.name} (부활 가능)` : `⚰️ ${u.name} (전투불능)`;
                    ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
                    ctx.fillText(label, gx + 1, gy - 37);
                    ctx.fillStyle = isResTargetMode ? '#fde047' : '#cbd5e1';
                    ctx.fillText(label, gx, gy - 38);

                    ctx.restore();
                    return;
                }

                let ux = u.x;
                let uy = u.y;
                let jumpArcY = 0;
                let walkFrame = 1;

                // Walking interpolation
                const wa = walkAnimRef.current?.unitId === u.id ? walkAnimRef.current : groupWalkRef.current[u.id];
                if (wa) {
                    const t = Math.max(0, Math.min(1, (now - wa.startTime) / wa.duration));
                    ux = wa.sx + (wa.tx - wa.sx) * t;
                    uy = wa.sy + (wa.ty - wa.sy) * t;
                    if (wa.isJump) jumpArcY = Math.sin(t * Math.PI) * 68;
                    walkFrame = Math.floor(now / 110) % 3;
                }

                let face = faceRef.current[u.id];
                if (!face) {
                    // 처음에는 가장 가까운 상대를 본다
                    let near: Bg3Unit | undefined;
                    for (const o of sortedUnits) if (o.team !== u.team && o.hp > 0 && (!near || distPx(o.x, o.y, u.x, u.y) < distPx(near.x, near.y, u.x, u.y))) near = o;
                    face = faceRef.current[u.id] = { left: near ? near.x < u.x - 4 : u.dir === 'left', dir: u.dir };
                }
                if (u.dir !== face.dir) {
                    face.dir = u.dir;
                    if (u.dir === 'left' || u.dir === 'right') face.left = u.dir === 'left';
                }
                const swingNow = attackRef.current[u.id];
                if (wa && Math.abs(wa.tx - wa.sx) > 2) face.left = wa.tx < wa.sx;
                else if (swingNow && now - swingNow.start < (swingNow.ms || 400) && Math.abs(Math.cos(swingNow.angle)) > 0.05) face.left = Math.cos(swingNow.angle) < 0;

                // Melee lunge offset
                const lunge = lungeMapRef.current[u.id];
                if (lunge && now < lunge.until) {
                    const p = Math.sin(((lunge.until - now) / 210) * Math.PI);
                    ux += lunge.dx * p;
                    uy += lunge.dy * p;
                }

                // 맞으면 살짝 밀려났다 돌아옴
                const knock = knockRef.current[u.id];
                if (knock) {
                    const kt = (now - knock.start) / knock.dur;
                    if (kt >= 1) delete knockRef.current[u.id];
                    else {
                        const kf = knockbackFactor(Math.max(0, kt));
                        // 맞은 순간 몸이 짧게 떨린다
                        const shiver = now - knock.start < 110 && knock.dx + knock.dy !== 0 ? Math.sin(now * 0.16) * 3 : 0;
                        ux += knock.dx * kf + shiver;
                        uy += knock.dy * kf;
                    }
                }

                const isSelected = u.id === activeUnitId;
                const isShared = sharedAllyGroup.includes(u.id);
                // 쓰러지는 중(흩어지며 사라짐): 그림만 바래게 그리고 고리·HP바는 생략
                const deathAt = u.hp <= 0 ? deathAtRef.current[u.id] : undefined;
                const dissolveP = deathAt != null ? Math.min(1, Math.max(0, (now - deathAt) / DISSOLVE_MS)) : -1;
                const isDissolving = dissolveP >= 0;

                // 보스 몬스터 그림 크기: 일반 보스는 보통 몬스터의 3배 이상, 신화 보스는 일반 보스의 2배,
                // 절대신·신의 사자·마신·제너럴은 3배. 사람 모습(RPG 스프라이트)의 보스는 그대로
                const bossArt = u.team === 'enemy' && u.isBoss && !u.npcSprite && !/rpg_sprites|_rpg\.png/.test(u.visualUrl || u.spriteUrl || '');
                const bossRank = !u.isMythicBoss ? 1 : /절대신|의 사자|\[성전 사자\]|\[사자\]|엘클|마신 임페리얼|\[마신\]|제너럴/.test(u.name) ? 3 : 2;
                // 몸집은 보스 이름별(bossSizes): 사람만 한 보스는 조금 작게, 용·거인·크라켄은 훨씬 크게
                const bossBody = bossArt ? bossBaseSize(u.name) * (0.9 + 0.1 * Math.log10(Math.max(1, u.level || 1))) : 1;
                const bossSize = bossArt
                    ? (u.isMythicBoss ? Math.min(1000, 76 * 1.15 * 3 * Math.min(1.6, bossBody) * bossRank) : Math.min(520, 76 * 1.15 * 3 * bossBody))
                    : 0;
                const k = tilted ? (bossArt ? 1 : drawnScaleOf(u)) * depthOf(uy) : 1;
                ctx.save();
                enterStand(ctx, ux, uy, tilt, k, FOOT);
                const hold = (draw: () => void) => heldDraws.push(() => stand(ux, uy, k, draw, FOOT));
                /** 세워 그린 자리의 점을 바닥 좌표로 (무기 끝에서 나가는 효과) */
                const toGround = (q: { x: number; y: number }) => tilted
                    ? { x: ux + (q.x - ux) * k, y: uy + FOOT / 2 + ((q.y - uy - FOOT) * k + FX_LIFT) / tilt } : q;
                if (!isDissolving) {
                // Ground shadow
                // 몸집이 큰 몬스터는 그림자도 크게
                const shadowK = bossSize ? bossSize / 110 : u.team === 'enemy' && monsterSheetUrl(u.visualUrl) ? monsterScale(u) * (u.isBoss ? 1.45 : 1.1) : 1;
                ctx.fillStyle = 'rgba(0,0,0,0.45)';
                ctx.beginPath();
                ctx.ellipse(ux, uy + 14, u.radius * 0.95 * shadowK, u.radius * 0.42 * shadowK, 0, 0, Math.PI * 2);
                ctx.fill();

                // Active / Team Ring — 지금 차례인 유닛은 금빛 이중 고리 + 도는 눈금 + 은은한 빛
                ctx.save();
                if (isSelected) {
                    const pulse = 1 + Math.sin(now * 0.006) * 0.05;
                    const rx = (u.radius + 7) * pulse;
                    const ry = rx * 0.48;
                    const glow = ctx.createRadialGradient(ux, uy + 12, 0, ux, uy + 12, rx * 1.25);
                    glow.addColorStop(0, 'rgba(251,191,36,.28)');
                    glow.addColorStop(1, 'rgba(251,191,36,0)');
                    ctx.fillStyle = glow;
                    ctx.beginPath();
                    ctx.ellipse(ux, uy + 12, rx * 1.25, ry * 1.25, 0, 0, Math.PI * 2);
                    ctx.fill();
                    if (!lowSpec) {
                        // 고리의 번짐은 기본 크기로 한 번 그려 두고 맥박에 맞춰 늘린다
                        const bx = u.radius + 7;
                        const by = bx * 0.48;
                        ctx.save();
                        ctx.translate(ux, uy + 12);
                        ctx.scale(pulse, pulse);
                        drawGlow(ctx, 'turnRing', -bx, -by, bx * 2, by * 2, 'rgba(251,191,36,.9)', 10, c => {
                            c.strokeStyle = '#fcd34d';
                            c.lineWidth = 2.6;
                            c.beginPath();
                            c.ellipse(bx, by, bx, by, 0, 0, Math.PI * 2);
                            c.stroke();
                        });
                        ctx.restore();
                    }
                    ctx.strokeStyle = '#fcd34d';
                    ctx.lineWidth = 2.6;
                    ctx.beginPath();
                    ctx.ellipse(ux, uy + 12, rx, ry, 0, 0, Math.PI * 2);
                    ctx.stroke();
                    ctx.strokeStyle = 'rgba(254,243,199,.75)';
                    ctx.lineWidth = 1;
                    ctx.beginPath();
                    ctx.ellipse(ux, uy + 12, rx - 4, ry - 2, 0, 0, Math.PI * 2);
                    ctx.stroke();
                    // 도는 눈금 4개
                    ctx.translate(ux, uy + 12);
                    ctx.scale(1, 0.48);
                    ctx.rotate(now * 0.0018);
                    ctx.strokeStyle = '#fde68a';
                    ctx.lineWidth = 3;
                    ctx.lineCap = 'round';
                    for (let k = 0; k < 4; k++) {
                        const a0 = (k * Math.PI) / 2;
                        ctx.beginPath();
                        ctx.arc(0, 0, rx + 6, a0 - 0.18, a0 + 0.18);
                        ctx.stroke();
                    }
                } else {
                    const side = u.team === 'ally' ? (isShared ? '#34d399' : '#38bdf8') : '#ff4058';
                    const rx = (u.radius + 6) * Math.min(3.2, Math.max(1, shadowK * 0.8));
                    ctx.beginPath();
                    ctx.ellipse(ux, uy + 12, rx, rx * 0.48, 0, 0, Math.PI * 2);
                    ctx.fillStyle = `${side}38`;
                    ctx.fill();
                    ctx.strokeStyle = 'rgba(2, 6, 23, 0.7)';
                    ctx.lineWidth = 5;
                    ctx.stroke();
                    ctx.strokeStyle = side;
                    ctx.lineWidth = 2.6;
                    ctx.stroke();
                }
                ctx.restore();
                }

                // Rotating Buff Aura Ring!
                if (!isDissolving && u.activeBuffs.length > 0) {
                    ctx.save();
                    ctx.translate(ux, uy + 10);
                    ctx.scale(1, 0.5);
                    ctx.rotate(now * 0.003);
                    ctx.strokeStyle = u.activeBuffs[0].color || '#fde047';
                    ctx.lineWidth = 3;
                    ctx.setLineDash([10, 7]);
                    ctx.beginPath();
                    ctx.arc(0, 0, u.radius + 13, 0, Math.PI * 2);
                    ctx.stroke();
                    ctx.restore();
                }

                // 클래스를 해방한 아군의 오라 (인물 뒤)
                if (!lowSpec && !isDissolving && u.team === 'ally' && !u.isSummon) {
                    const aura = resolveAura(u.sourceEntity);
                    const auraImage = aura && getAuraImage(aura.art, aura.color);
                    if (aura?.custom) drawCustomAura(ctx, aura.custom, ux, uy + 12 - jumpArcY, 100 + aura.rank * 16, now, 0.9);
                    else if (aura && auraImage) drawAura(ctx, auraImage, ux, uy + 12 - jumpArcY, 100 + aura.rank * 16, now, 0.9);
                }

                // Draw Unit Sprite / Enemy Token
                const drawY = uy - jumpArcY - (isDissolving ? dissolveP * 20 : 0);
                // 화면에 그려지는 몸 크기 (전투 효과의 크기 기준)
                const bodySize = bossSize || (u.team === 'enemy' ? Math.min(230, (u.isBoss ? 112 : 76) * 1.15 * monsterScale(u)) : 72);
                if (bossSize && !lowSpec && !isDissolving) {
                    // 보스 종류별 오라: 절대신 엘라 7 · 마신 6 · 제너럴 5 · 신의 사자 4 · 신화보스 3 · 일반보스 2 · 그 밖의 보스 1
                    const auraKind = /절대신|엘라/.test(u.name) ? 7
                        : /마신 임페리얼|\[마신\]/.test(u.name) ? 6
                        : /제너럴/.test(u.name) ? 5
                        : /의 사자|\[성전 사자\]|\[사자\]|엘클/.test(u.name) ? 4
                        : u.isMythicBoss ? 3
                        : /^\[(BOSS|보스)\]/.test(u.name) ? 1 : 2;
                    drawBossAura(ctx, ux, drawY + 18, bossSize * (1 + 0.18 * ((u.bossPhase || 1) - 1)), now, (u.bossPhase || 1) > 1 ? bossPhaseInfo(u, u.bossPhase!).color : u.isMythicBoss ? '#a855f7' : '#f43f5e', auraKind);
                }
                if ((u.bossPhase || 1) > 1 && !isDissolving) {
                    ctx.save();
                    ctx.strokeStyle = bossPhaseInfo(u, u.bossPhase!).color;
                    ctx.globalAlpha = 0.55 + 0.35 * Math.sin(now / 160);
                    ctx.lineWidth = 3 + (u.bossPhase || 1);
                    ctx.beginPath();
                    ctx.ellipse(ux, drawY + 18, Math.max(40, bodySize * 0.34), Math.max(16, bodySize * 0.12), 0, 0, Math.PI * 2);
                    ctx.stroke();
                    ctx.restore();
                }
                drawnBodyRef.current[u.id] = bodySize * k;
                const isFlashing = (hitFlashRef.current[u.id] || 0) > now;
                ctx.save();
                let tintFilter = '';
                if (isDissolving) {
                    ctx.globalAlpha = Math.max(0, 1 - dissolveP);
                    // 0.25 단위로 끊어야 거른 그림을 다시 쓸 수 있다
                    tintFilter = `grayscale(1) brightness(${(1.6 + Math.round(dissolveP * 4) * 0.4).toFixed(1)})`;
                } else if (isFlashing) tintFilter = (hitFlashRef.current[u.id] - now) > 150 ? 'brightness(3.4) saturate(0.15)' : 'brightness(1.9)';
                const tint = (img: HTMLImageElement | HTMLCanvasElement) => tintFilter ? filteredImage(img, tintFilter) : img;
                const drawChibi = () => {
                    // 도형으로 그리는 대체 인물은 걸 그림이 없어 filter를 그대로 쓴다
                    if (tintFilter) ctx.filter = tintFilter;
                    drawFallbackChibiSprite(ctx, ux, drawY + 12, 48, u.dir, walkFrame, u.regionKey, u.genderKey);
                    ctx.filter = 'none';
                };
                const isRpgSheetUrl = (url?: string) => !!url && (url.includes('rpg_sprites') || url.includes('_rpg.png'));
                const enemySheetUrl = u.team !== 'enemy' ? undefined : isTournamentArena && !u.name.startsWith('[만신전 신수]') ? resolveTournamentOpponentSprite(u.name, tournamentCharacterRef.current) : u.npcSprite ? u.spriteUrl : isRpgSheetUrl(u.visualUrl) ? u.visualUrl : (!u.visualUrl && isRpgSheetUrl(u.spriteUrl) ? u.spriteUrl : undefined);
                // 동작 그림이 있는 인물은 그 칸을 보여 주고, 나머지는 그림을 기울인다
                const pose = isDissolving ? null : poseFrameOf(u.team === 'enemy' ? enemySheetUrl : u.spriteUrl, now, attackRef.current[u.id], hurtRef.current[u.id], u.team === 'ally' ? { ...getLpcActionPose(u.spriteUrl), ...(u.sourceEntity as any)?.customPose } : undefined);
                const poseArt = pose ? getStageArt(pose.url) : null;
                // 몬스터 동작 띠: 쉬는 동안에도 불러 두어 첫 공격에 빠지지 않게 한다
                // 아군도 몬스터 외형을 입었으면 같은 띠로 그린다
                const monUrl = isDissolving ? undefined : u.team === 'ally' ? monsterLookSheetUrl(u.spriteUrl) : !enemySheetUrl ? monsterSheetUrl(u.visualUrl) : undefined;
                // 그려질 크기 (아래 그리기와 같은 식): 클수록 외곽선을 가늘게 만든다
                const artSize = u.team === 'enemy' ? bossSize || Math.min(230, (u.isBoss ? 112 : 76) * 1.15 * monsterScale(u)) : (u.isPlayer ? 62 : 54) * 1.3;
                // 몬스터 외형이라도 올려 둔 동작 그림이 있으면 그 동안은 그 그림을 쓴다
                const monArt = monUrl && !(u.team === 'ally' && poseArt) ? getMonsterArt(monUrl, artSize) : null;
                // 보스 전용 띠가 받아졌으면 몬스터 띠 대신 쓴다. 신화 보스는 쓰러지는 동작도 있다
                const bossSheet = u.team === 'enemy' && u.isBoss && !enemySheetUrl ? bossFormSheetOf(u.visualUrl, u.bossPhase) || bossSheetOf(u.visualUrl) : undefined;
                // 띠는 오른쪽을 보는 그림이라, 가장 가까운 상대가 왼쪽에 있으면 뒤집는다
                const foe = monArt ? sortedUnits.filter(o => o.team !== u.team && o.hp > 0).sort((p, q) => Math.hypot(p.x - u.x, p.y - u.y) - Math.hypot(q.x - u.x, q.y - u.y))[0] : undefined;
                const faceLeft = !!foe && foe.x < u.x;
                const walking = wa && wa.unitId === u.id && now - wa.startTime < wa.duration ? { dx: wa.tx - wa.sx } : undefined;
                const monMove = monArt ? monsterFrameOf(now, attackRef.current[u.id], hurtRef.current[u.id], walking, faceLeft) : null;
                // 입장 동영상이 가리는 동안에는 등장 동작을 아껴 둔다
                if (bossSheet && (videoOnRef.current || bossBornRef.current[u.id] == null)) bossBornRef.current[u.id] = now;
                const bossState = {
                    now, faceLeft, walk: walking, attack: attackRef.current[u.id], hurt: hurtRef.current[u.id],
                    cast: bossCastRef.current[u.id], bornAt: bossBornRef.current[u.id], dying: dissolveP, drawn: artSize
                };
                const bossPose = bossSheet && (!isDissolving || bossSheet.mythic) ? bossFrame(bossSheet, bossState) : null;
                const mythicMove = !!bossPose && !!bossSheet?.mythic;
                // 몬스터 동작 띠에는 코드 움직임(웅크림·돌진·흔들림)을 더해 4칸의 빈틈을 메운다
                if (!isDissolving && mythicMove) applyBossMotion(ctx, ux, drawY + 14, bossState);
                else if (!isDissolving && monArt) applyUnitMotion(ctx, ux, drawY + 14, now, attackRef.current[u.id], hurtRef.current[u.id], Math.min(4, Math.max(1.3, bodySize / 80)), bossSize ? 0.35 : 0.7);
                else if (!isDissolving && !poseArt && !monMove) applyUnitMotion(ctx, ux, drawY + 10, now, attackRef.current[u.id], hurtRef.current[u.id]);
                // 서 있는 동안 발끝을 고정하고 살짝 숨쉰다
                if (!isDissolving && !mythicMove && !pose && !monMove?.frame && !attackRef.current[u.id] && u.hp > 0) {
                    const breath = Math.sin(now / 420 + u.x * 0.05) * 0.018;
                    ctx.translate(ux, drawY + 14);
                    ctx.scale(1 - breath * 0.5, 1 + breath);
                    ctx.translate(-ux, -(drawY + 14));
                }
                const drawPose = (size: number) => {
                    const pw = poseArt!.width / pose!.count;
                    ctx.save();
                    ctx.translate(ux, 0);
                    if (pose!.flip) ctx.scale(-1, 1);
                    ctx.drawImage(tint(poseArt!), pose!.frame * pw, 0, pw, poseArt!.height, -size, drawY - size * 0.78, size * 2, size);
                    ctx.restore();
                };

                // 해·달빛에 눕는 그림자
                const paintBody = (cast: (draw: () => void) => void, color?: string) => {
                    const strip = (img: HTMLImageElement | HTMLCanvasElement, frame: number, frames: number, flip: boolean, size: number, top: number) => cast(() => {
                        const dark = silhouette(img, color), fw = dark.width / frames;
                        ctx.translate(ux, 0);
                        if (flip) ctx.scale(-1, 1);
                        ctx.drawImage(dark, frame * fw, 0, fw, dark.height, -size / 2, top, size, size);
                    });
                    const foeSize = bossSize || Math.min(230, (u.isBoss ? 112 : 76) * 1.15 * monsterScale(u));
                    const foeTop = drawY + (u.isBoss ? 112 : 76) * 0.18 - foeSize * 0.97;
                    if (u.team === 'enemy' && bossPose) strip(bossPose.art, bossPose.frame, bossPose.frames, bossPose.flip, foeSize, foeTop);
                    else if (u.team === 'enemy' && monArt) strip(monArt, monMove?.frame ?? 0, MONSTER_SHEET_FRAMES, monMove ? monMove.flip : faceLeft, foeSize, foeTop);
                    else if (u.team === 'ally' && !monArt && !u.isSummon) {
                        const sz = u.isPlayer ? 62 : 54;
                        const sheet = getCachedRpgSpriteImage(u.spriteUrl);
                        const held = sheet ? armedArtOf(u.spriteUrl, weaponFxKind(u.sourceEntity), (u.sourceEntity as any)?.customWeaponArt?.[weaponFxKind(u.sourceEntity) || '']) : null;
                        if (held) cast(() => drawArmed(ctx, silhouette(held, color), pose?.step !== undefined && pose.progress !== undefined ? { kind: 'attack', progress: pose.progress }
                            : walkFrame !== 1 ? { kind: 'walk', step: Math.floor(now / 120) } : { kind: 'idle' }, ux, drawY - sz * 0.78, sz, pose ? pose.flip : face.left));
                        else if (sheet && !pose) cast(() => {
                            const dark = silhouette(sheet, color), fw = dark.width / 3, fh = dark.height / 4;
                            ctx.drawImage(dark, walkFrame * fw, (DIRECTION_ROW_MAP[u.dir] ?? 0) * fh, fw, fh, ux - sz / 2, drawY - sz * 0.78, sz, sz);
                        });
                    }
                };
                if (tilted && !isDissolving) {
                    paintBody(draw => castShadow(ctx, ux, drawY + 13, sunShadow, draw));
                    // 아군은 푸른, 적은 붉은 테두리. 덩치 큰 보스는 두르지 않는다
                    if (!lowSpec && !bossSize) {
                        const edge = Math.max(1.1, 1.5 / (k * scale));
                        [[-edge, 0], [edge, 0], [0, -edge], [0, edge]].forEach(([dx, dy]) => paintBody(draw => {
                            ctx.save();
                            ctx.translate(dx, dy);
                            draw();
                            ctx.restore();
                        }, u.team === 'ally' ? '#4cc9ff' : '#ff4058'));
                    }
                }

                if (u.team === 'enemy') {
                    const enemySheet = enemySheetUrl ? getCachedRpgSpriteImage(enemySheetUrl) : null;
                    const realMonster = !enemySheetUrl ? getCachedMonsterSprite(u.visualUrl) : null;
                    const sz = u.isBoss ? 112 : 76;
                    // 동작 띠가 있으면 쉴 때도 첫 칸을 써서 모습과 보는 방향이 바뀌지 않게 한다
                    if (bossPose) {
                        const size = bossSize || Math.min(230, sz * 1.15 * monsterScale(u));
                        const fw = bossPose.art.width / bossPose.frames;
                        ctx.save();
                        ctx.translate(ux, 0);
                        if (bossPose.flip) ctx.scale(-1, 1);
                        if (bossPose.ghost) {
                            ctx.save();
                            ctx.globalAlpha *= bossPose.ghost.alpha;
                            ctx.drawImage(tint(bossPose.art), bossPose.ghost.frame * fw, 0, fw, bossPose.art.height, -size / 2, drawY + sz * 0.18 - size * 0.97, size, size);
                            ctx.restore();
                        }
                        ctx.drawImage(tint(bossPose.art), bossPose.frame * fw, 0, fw, bossPose.art.height, -size / 2, drawY + sz * 0.18 - size * 0.97, size, size);
                        ctx.restore();
                    } else if (monArt) {
                        // 초대형 보스가 전장을 덮지 않게 상한을 둔다
                        const size = bossSize || Math.min(230, sz * 1.15 * monsterScale(u));
                        const fw = monArt.width / MONSTER_SHEET_FRAMES;
                        ctx.save();
                        ctx.translate(ux, 0);
                        if (monMove ? monMove.flip : faceLeft) ctx.scale(-1, 1);
                        ctx.drawImage(tint(monArt), (monMove?.frame ?? 0) * fw, 0, fw, monArt.height, -size / 2, drawY + sz * 0.18 - size * 0.97, size, size);
                        ctx.restore();
                    } else if (enemySheet && !pose?.custom && armedArtOf(enemySheetUrl, enemyWeaponFxKind(u.sourceEntity))) {
                        // 적도 무기를 그려 둔 인물이면 아군과 같은 그림을 쓴다
                        const foeArmed = armedArtOf(enemySheetUrl, enemyWeaponFxKind(u.sourceEntity))!;
                        const charSz = u.isBoss ? 72 : 56;
                        const state = pose?.step !== undefined && pose.progress !== undefined ? { kind: 'attack' as const, progress: pose.progress }
                            : walkFrame !== 1 ? { kind: 'walk' as const, step: Math.floor(now / 120) }
                                : { kind: 'idle' as const };
                        drawWithDash(ctx, ux, drawY + 14, () => drawArmed(ctx, tint(foeArmed), state, ux, drawY - charSz * 0.78, charSz, pose ? pose.flip : face.left), dashUnitRef.current === u.id);
                        delete swingMapRef.current[u.id];
                    } else if (enemySheet && pose && poseArt) {
                        drawPose(u.isBoss ? 72 : 56);
                    } else if (enemySheet) {
                        const charSz = u.isBoss ? 72 : 56;
                        const fw = enemySheet.width / 3;
                        const fh = enemySheet.height / 4;
                        const row = DIRECTION_ROW_MAP[u.dir] ?? 0;
                        drawWithDash(ctx, ux, drawY + 14, () => ctx.drawImage(tint(enemySheet), walkFrame * fw, row * fh, fw, fh, ux - charSz / 2, drawY - charSz * 0.78, charSz, charSz), dashUnitRef.current === u.id);
                    } else if (realMonster) {
                        if (realMonster.isCutout) {
                            // 투명화 처리된 실제 몬스터 스프라이트! (비율 유지 + 은은한 그림자)
                            const aspect = realMonster.width / Math.max(1, realMonster.height);
                            const monSize = bossSize || sz * monsterScale(u); // 몸집
                            const drawW = aspect >= 1 ? monSize : monSize * aspect;
                            const drawH = aspect >= 1 ? monSize / aspect : monSize;
                            const body = tint(realMonster.source as HTMLImageElement | HTMLCanvasElement);
                            const top = bossSize ? drawY + 30 - drawH : drawY - drawH * 0.82; // 큰 보스는 발끝을 바닥에 맞춘다
                            if (lowSpec || tintFilter) ctx.drawImage(body, ux - drawW / 2, top, drawW, drawH);
                            else drawGlowImage(ctx, body, ux - drawW / 2, top, drawW, drawH, u.isBoss ? 'rgba(244, 63, 94, 0.55)' : 'rgba(0, 0, 0, 0.65)', u.isBoss ? 14 : 8);
                        } else {
                            // 풀 채색 판타지 몬스터 일러스트: 원본 100% 보존 + BG3 고급 원형 메달 미니어처 토큰 (aspect-cover 크롭 + 이중 금속 테두리 + 보스 오라)
                            const rad = bossSize ? bossSize * 0.355 : u.isBoss ? 46 : 31;
                            const cy = drawY - rad * 0.76;

                            // 외곽 발광 오라
                            const paintBase = (c: CanvasRenderingContext2D, bx: number, by: number) => {
                                c.fillStyle = '#0f172a';
                                c.beginPath();
                                c.arc(bx, by, rad + 2, 0, Math.PI * 2);
                                c.fill();
                            };
                            if (lowSpec) paintBase(ctx, ux, cy);
                            else drawGlow(ctx, 'medal', ux - rad - 2, cy - rad - 2, (rad + 2) * 2, (rad + 2) * 2, u.isBoss ? 'rgba(251, 191, 36, 0.75)' : 'rgba(244, 63, 94, 0.6)', u.isBoss ? 18 : 10, c => paintBase(c, rad + 2, rad + 2));

                            // 원형 클립 + object-cover 중앙 상단 포커스 (얼굴/상반신이 찌그러지지 않게!)
                            ctx.save();
                            ctx.beginPath();
                            ctx.arc(ux, cy, rad, 0, Math.PI * 2);
                            ctx.closePath();
                            ctx.clip();
                            const sw = realMonster.width || 128;
                            const sh = realMonster.height || 128;
                            const coverScale = Math.max((rad * 2) / sw, (rad * 2) / sh);
                            const dw = sw * coverScale;
                            const dh = sh * coverScale;
                            ctx.drawImage(tint(realMonster.source as HTMLImageElement | HTMLCanvasElement), ux - dw / 2, cy - dh * 0.44, dw, dh);

                            // 은은한 내부 비네팅으로 메달 입체감 강조
                            const innerVig = ctx.createRadialGradient(ux, cy, rad * 0.55, ux, cy, rad);
                            innerVig.addColorStop(0, 'rgba(0,0,0,0)');
                            innerVig.addColorStop(1, 'rgba(2, 6, 23, 0.55)');
                            ctx.fillStyle = innerVig;
                            ctx.fillRect(ux - rad, cy - rad, rad * 2, rad * 2);
                            ctx.restore();

                            // 이중 금속 베벨 링
                            ctx.save();
                            ctx.strokeStyle = u.isBoss ? '#fbbf24' : '#f43f5e';
                            ctx.lineWidth = u.isBoss ? 4 : 2.8;
                            ctx.beginPath();
                            ctx.arc(ux, cy, rad, 0, Math.PI * 2);
                            ctx.stroke();

                            ctx.strokeStyle = u.isBoss ? 'rgba(254, 240, 138, 0.85)' : 'rgba(253, 164, 175, 0.7)';
                            ctx.lineWidth = 1.2;
                            ctx.beginPath();
                            ctx.arc(ux, cy, rad - 3, 0, Math.PI * 2);
                            ctx.stroke();
                            ctx.restore();
                        }
                    } else if (u.enemyTokenPart) {
                        const tok = getCachedCityAssetImage(getPropAssetUrl('srpg', u.enemyTokenPart));
                        const tokSz = u.isBoss ? 88 : 62;
                        if (tok) {
                            ctx.drawImage(tint(tok), ux - tokSz / 2, drawY - tokSz * 0.72, tokSz, tokSz);
                        } else {
                            drawChibi();
                        }
                    } else {
                        drawChibi();
                    }
                } else {
                    const sheet = getCachedRpgSpriteImage(u.spriteUrl);
                    const sz = u.isPlayer ? 62 : 54;
                    const armed = u.team === 'ally' && !u.isSummon && !monArt && sheet ? armedArtOf(u.spriteUrl, weaponFxKind(u.sourceEntity), (u.sourceEntity as any)?.customWeaponArt?.[weaponFxKind(u.sourceEntity) || '']) : null;
                    if (monArt) {
                        const size = sz * 1.3;
                        const fw = monArt.width / MONSTER_SHEET_FRAMES;
                        ctx.save();
                        ctx.translate(ux, 0);
                        if (monMove ? monMove.flip : faceLeft) ctx.scale(-1, 1);
                        ctx.drawImage(tint(monArt), (monMove?.frame ?? 0) * fw, 0, fw, monArt.height, -size / 2, drawY + 14 - size * 0.97, size, size);
                        ctx.restore();
                        delete swingMapRef.current[u.id]; // 몬스터 그림은 제 무기를 들고 있다
                    } else if (armed && !pose?.custom) {
                        // 무기까지 그려 둔 인물. 옆모습만 있어 위아래로는 마지막으로 본 좌우를 따른다
                        const faceL = pose ? pose.flip : face.left;
                        const state = pose?.step !== undefined && pose.progress !== undefined ? { kind: 'attack' as const, progress: pose.progress }
                            : walkFrame !== 1 ? { kind: 'walk' as const, step: Math.floor(now / 120) }
                                : { kind: 'idle' as const };
                        drawWithDash(ctx, ux, drawY + 14, () => drawArmed(ctx, tint(armed), state, ux, drawY - sz * 0.78, sz, faceL), dashUnitRef.current === u.id);
                        delete swingMapRef.current[u.id];
                    } else if (pose && poseArt && (sheet || monsterLookSheetUrl(u.spriteUrl))) {
                        drawPose(sheet ? sz : sz * 1.3);
                    } else if (sheet) {
                        const fw = sheet.width / 3;
                        const fh = sheet.height / 4;
                        const row = DIRECTION_ROW_MAP[u.dir] ?? 0;
                        drawWithDash(ctx, ux, drawY + 14, () => ctx.drawImage(tint(sheet), walkFrame * fw, row * fh, fw, fh, ux - sz / 2, drawY - sz * 0.78, sz, sz), dashUnitRef.current === u.id);
                    } else {
                        drawChibi();
                    }

                    // 무기는 이름표·다른 유닛에 가리지 않게 유닛을 다 그린 뒤에 얹는다
                    const swing = swingMapRef.current[u.id];
                    // 쉬거나 걸을 때도 장착 무기를 들고 있다 (옆을 볼 때만)
                    const restKind = !armed && !swing && !pose && sheet && !monArt && !lpcHasWeapon(u.spriteUrl) && !isUploadedSprite(u.spriteUrl) && u.team === 'ally' && !u.isSummon && (u.dir === 'left' || u.dir === 'right')
                        ? weaponFxKind(u.sourceEntity) : null;
                    if (restKind) {
                        const faceL = u.dir === 'left';
                        const entity = u.sourceEntity as any;
                        hold(() => drawRestWeapon(ctx, restKind, weaponGradeOf(entity), entity?.customWeaponArt?.[restKind], restHandOf(ux - sz / 2, drawY - sz * 0.78, sz, faceL), sz, faceL, now));
                    }
                    // 동작 그림이 있으면 그 칸의 손에 쥐여 그리고, 없으면 몸 옆에서 휘두른다
                    if (pose?.ownWeapon) delete swingMapRef.current[u.id]; // 올린 그림에 무기가 있다
                    const step = pose?.step;
                    const hand = swing && poseArt && step !== undefined ? handOf(poseArt, pose!.url, pose!.frame, pose!.count, step, pose!.kind) : null;
                    if (swing && hand) {
                        swing.inHand = true;
                        const at = { x: ux + (pose!.flip ? -1 : 1) * (hand.x - 0.5) * sz * 2, y: drawY - sz * 0.78 + hand.y * sz };
                        const flip = pose!.flip;
                        const progress = pose!.progress!;
                        hold(() => {
                            const tip = drawHandWeapon(ctx, swing, at, flip, progress, now);
                            // 근접 효과는 손에 든 무기를 계속 따라간다
                            if (tip) weaponFxRef.current.forEach(f => { if (f.owner === u.id && f.flight === 0) { attachMeleeFx(f, at, tip, now); f.frame = { x: ux, y: uy, k }; } });
                            // 쏘는 순간의 무기 끝에서 효과가 나가게 한 번만 맞춘다
                            const fx = tip && progress >= 0.3 ? weaponFxRef.current.find(f => f.owner === u.id && f.flight > 0 && !f.fromTip) : undefined;
                            if (fx) { fx.from = toGround(tip!); fx.fromTip = true; }
                        });
                    } else if (swing?.inHand) {
                        // 동작이 끝났다. 맞아서 끊긴 동안은 잠시 감춘다
                        if (!pose) delete swingMapRef.current[u.id];
                    } else if (swing && !pose?.ownWeapon) {
                        hold(() => {
                            const ends = {} as { hand: { x: number; y: number }; tip: { x: number; y: number } };
                            if (!drawHeldWeapon(ctx, swing, ux, drawY - sz * 0.3, now, ends)) { delete swingMapRef.current[u.id]; return; }
                            // 동작 그림이 없어도 효과가 몸 옆에서 휘두르는 무기를 따라간다
                            if (!ends.tip) return;
                            weaponFxRef.current.forEach(f => {
                                if (f.owner !== u.id) return;
                                if (f.flight === 0) { attachMeleeFx(f, ends.hand, ends.tip, now); f.frame = { x: ux, y: uy, k }; }
                                else if (!f.fromTip) { f.from = toGround(ends.tip); f.fromTip = true; }
                            });
                        });
                    }

                    // 탈것 장착 아군: 캐릭터 좌측 하단에 탈것 visualUrl 원형 메달 상시 표기!
                    if (u.mountName) {
                        const mx = ux - u.radius - 7;
                        const my = drawY - 10;
                        const mRad = 13;
                        const mSprite = getCachedMonsterSprite(u.mountVisualUrl);
                        ctx.save();
                        ctx.beginPath();
                        ctx.arc(mx, my, mRad + 1.5, 0, Math.PI * 2);
                        ctx.fillStyle = '#0f172a';
                        ctx.fill();
                        if (mSprite) {
                            ctx.beginPath();
                            ctx.arc(mx, my, mRad, 0, Math.PI * 2);
                            ctx.closePath();
                            ctx.clip();
                            const sw = mSprite.width || 64;
                            const sh = mSprite.height || 64;
                            const sc = Math.max((mRad * 2) / sw, (mRad * 2) / sh);
                            ctx.drawImage(mSprite.source, mx - (sw * sc) / 2, my - (sh * sc) * 0.45, sw * sc, sh * sc);
                        } else {
                            ctx.fillStyle = '#065f46';
                            ctx.beginPath();
                            ctx.arc(mx, my, mRad, 0, Math.PI * 2);
                            ctx.fill();
                            ctx.font = '12px sans-serif';
                            ctx.textAlign = 'center';
                            ctx.fillStyle = '#ecfdf5';
                            ctx.fillText('🐎', mx, my + 4);
                        }
                        ctx.restore();
                        ctx.save();
                        ctx.strokeStyle = '#34d399';
                        ctx.lineWidth = 2;
                        ctx.beginPath();
                        ctx.arc(mx, my, mRad, 0, Math.PI * 2);
                        ctx.stroke();
                        ctx.restore();
                    }
                }
                ctx.restore();
                if (isDissolving) { ctx.restore(); return; }
                if (!lowSpec && (monArt || bossSize)) drawAttackFx(ctx, ux, drawY + 18, bodySize, now, attackRef.current[u.id]);
                drawHitFx(ctx, ux, drawY + 18, bodySize, now, hurtRef.current[u.id]);

                // 화면에서 글자가 9px 안팎으로 보이도록 이름표를 통째로 키운다 (아래 ctx.restore까지)
                const plateK = Math.max(1, Math.min(1.8, 1.05 / scale)) / k;
                // Name + HP Bar (12px, 내부에 HP 수치+% 정렬) + MP Bar (10px, 내부에 MP % 정렬) + Shield Bar
                const barW = u.isBoss ? 116 : 86;
                const hpBarH = 12;
                const mpBarH = 10;
                // 큰 몬스터는 이름·체력바를 머리 위로 올린다 (화면 밖으로는 나가지 않게)
                const monTop = bossSize && !enemySheetUrl ? bossSize - 24
                    : monArt && u.team === 'enemy' ? Math.min(230, (u.isBoss ? 112 : 76) * 1.15 * monsterScale(u)) * 0.9 - 14 : 0;
                // 화면보다 큰 보스도 체력바는 화면 위쪽 끝에 남긴다 (발이 화면 안에 있을 때)
                const footPx = offsetY + (uy + FOOT / 2) * scale * tilt;
                const barMin = bossSize && footPx > 60 ? uy + FOOT + (52 - footPx) / (k * scale) : -Infinity;
                const barY = tilted ? Math.max(barMin, drawY - Math.max(u.isBoss ? 92 : 64, monTop)) : Math.max(42, drawY - Math.max(u.isBoss ? 96 : 68, monTop));
                const hpPct = Math.max(0, Math.min(1, u.hp / Math.max(1, u.maxHp)));
                const hpPctInt = Math.round(hpPct * 100);

                drawnAt[u.id] = { x: ux, y: uy };
                const plateAt = ctx.getTransform();
                plates.push(() => {
                ctx.save();
                ctx.setTransform(plateAt);
                ctx.save();
                ctx.translate(ux, barY + 22);
                ctx.scale(plateK, plateK);
                ctx.translate(-ux, -(barY + 22));

                // 기울인 시점: 가는 막대 하나. 이름과 수치는 지금 차례·가리킨 유닛·보스만
                const onBossBar = tilted && u.id === bossBarIdRef.current;
                const detail = !onBossBar && (!tilted || isSelected || u.isBoss || (!!hover && distPx(hover.x, hover.y, u.x, u.y) <= u.radius + 12));
                if (onBossBar) {
                    // 화면 위 큰 체력바가 대신한다
                } else if (tilted) {
                    const slimY = barY + 7;
                    const seen = hpTrailRef.current[u.id] || (hpTrailRef.current[u.id] = { shown: hpPct, hp: hpPct, at: 0 });
                    if (hpPct !== seen.hp) { seen.at = hpPct < seen.hp ? now : 0; seen.hp = hpPct; }
                    // 맞고 0.35초 뒤부터 하얀 부분이 줄어든다
                    if (hpPct >= seen.shown) seen.shown = hpPct;
                    else if (now - seen.at > 350) seen.shown = Math.max(hpPct, seen.shown - 0.018);
                    const trail = seen.shown;
                    drawSlimBar(ctx, {
                        x: ux, y: slimY, w: u.isBoss ? 110 : 54, hp: hpPct, trail, mp: u.team === 'ally' && u.maxMp > 0 ? Math.max(0, Math.min(1, u.mp / u.maxMp)) : undefined,
                        shield: (u.shieldHp || 0) / Math.max(1, u.maxShieldHp || u.maxHp), ally: u.team === 'ally', boss: !!u.isBoss,
                        pips: { left: u.breakGauge ?? (u.maxBreakGauge || 0), max: u.maxBreakGauge || 0, broken: isUnitShinryokuBroken((u.sourceEntity as any)?.statusEffects) }
                    });
                    if (!detail && !(u.activeBuffs || []).length && !(u.activeStatuses || []).length) {
                        // 멀리서도 편을 알아보는 세모
                        ctx.beginPath();
                        ctx.moveTo(ux - 6, slimY - 12);
                        ctx.lineTo(ux + 6, slimY - 12);
                        ctx.lineTo(ux, slimY - 4);
                        ctx.closePath();
                        ctx.fillStyle = u.team === 'ally' ? '#4cc9ff' : '#ff4058';
                        ctx.fill();
                        ctx.strokeStyle = 'rgba(2, 6, 23, 0.9)';
                        ctx.lineWidth = 1.2;
                        ctx.stroke();
                    }
                    if (detail) drawLabel(ctx, `${formatCompactKorean(u.hp)} (${hpPctInt}%)${(u.shieldHp || 0) > 0 ? ` +🛡️${formatCompactKorean(u.shieldHp)}` : ''}`, ux, slimY - 7, { font: 'bold 9px sans-serif', fill: '#ffffff', stroke: 'rgba(2, 6, 23, 0.9)', lineWidth: 2.4 });
                } else {
                // HP 바 배경 & 채움
                ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
                ctx.fillRect(ux - barW / 2, barY, barW, hpBarH);
                ctx.fillStyle = u.team === 'ally' ? '#16a34a' : u.isBoss ? '#e11d48' : '#dc2626';
                ctx.fillRect(ux - barW / 2, barY, barW * hpPct, hpBarH);
                ctx.strokeStyle = 'rgba(255,255,255,0.22)';
                ctx.lineWidth = 0.8;
                ctx.strokeRect(ux - barW / 2, barY, barW, hpBarH);

                // HP 수치 + % 를 HP 칸 내부 정중앙에 깔끔하게 표기!
                const hpInnerText = (u.shieldHp || 0) > 0
                    ? `${formatCompactKorean(u.hp)} (${hpPctInt}%) +🛡️${formatCompactKorean(u.shieldHp)}`
                    : `${formatCompactKorean(u.hp)} (${hpPctInt}%)`;
                drawLabel(ctx, hpInnerText, ux, barY + hpBarH / 2 + 0.5, { font: 'bold 9px sans-serif', fill: '#ffffff', stroke: 'rgba(2, 6, 23, 0.9)', lineWidth: 2.4 });

                // 보호막 / 마나 쉴드 파란 게이지 바 (HP 바 바로 위)
                if ((u.shieldHp || 0) > 0) {
                    const shPct = Math.min(1, u.shieldHp / Math.max(1, u.maxShieldHp || u.maxHp));
                    ctx.fillStyle = '#38bdf8';
                    ctx.fillRect(ux - barW / 2, barY - 4, barW * shPct, 3.2);
                }

                // 아군 캐릭터/동료 MP 게이지 바 (HP 바 바로 아래 + 내부에 MP % 정중앙 표기!)
                if (u.team === 'ally' && u.maxMp > 0) {
                    const mpY = barY + hpBarH + 1;
                    const mpPct = Math.max(0, Math.min(1, u.mp / Math.max(1, u.maxMp)));
                    const mpPctInt = Math.round(mpPct * 100);
                    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
                    ctx.fillRect(ux - barW / 2, mpY, barW, mpBarH);
                    ctx.fillStyle = '#2563eb';
                    ctx.fillRect(ux - barW / 2, mpY, barW * mpPct, mpBarH);
                    ctx.strokeStyle = 'rgba(147, 197, 253, 0.25)';
                    ctx.lineWidth = 0.7;
                    ctx.strokeRect(ux - barW / 2, mpY, barW, mpBarH);

                    drawLabel(ctx, `MP ${mpPctInt}%`, ux, mpY + mpBarH / 2 + 0.5, { font: 'bold 8.5px sans-serif', fill: '#e0f2fe', stroke: 'rgba(2, 6, 23, 0.9)', lineWidth: 2.2 });
                }

                // 신력 쉴드(브레이크 게이지) 명시적 뱃지 (HP바 우측)
                const maxBrk = u.maxBreakGauge || 0;
                if (maxBrk > 0) {
                    const curBrk = u.breakGauge ?? maxBrk;
                    const isBroken = isUnitShinryokuBroken((u.sourceEntity as any)?.statusEffects);
                    const badgeX = ux + barW / 2 + 4;
                    const badgeY = barY;
                    const badgeText = isBroken ? '💥BREAK' : `⚡${curBrk}/${maxBrk}`;
                    ctx.save();
                    ctx.font = 'bold 9px sans-serif';
                    const tw = textWidth(ctx, badgeText) + 8;
                    ctx.fillStyle = isBroken ? 'rgba(153, 27, 27, 0.92)' : u.team === 'ally' ? 'rgba(12, 74, 110, 0.92)' : 'rgba(120, 53, 15, 0.92)';
                    ctx.strokeStyle = isBroken ? '#f87171' : u.team === 'ally' ? '#38bdf8' : '#fbbf24';
                    ctx.lineWidth = 1;
                    ctx.beginPath();
                    ctx.roundRect(badgeX, badgeY, tw, 13, 4);
                    ctx.fill();
                    ctx.stroke();
                    ctx.textAlign = 'left';
                    ctx.fillStyle = isBroken ? '#fef08a' : u.team === 'ally' ? '#e0f2fe' : '#fef3c7';
                    ctx.fillText(badgeText, badgeX + 4, badgeY + 9.5);
                    ctx.restore();
                }

                }

                // 버프/상태이상 캔버스 미니 젬 인디케이터 (상세 아이콘·효과는 좌측 하단 패널 & 마우스 호버 툴팁에서 확인)
                const buffCount = (u.activeBuffs || []).length;
                const statusCount = (u.activeStatuses || []).length;
                if (buffCount > 0 || statusCount > 0) {
                    // 같은 그림은 한 번만, 상태이상을 먼저 보여 준다
                    const icons = [...new Set([
                        ...(u.activeStatuses || []).map(st => statusIconIndex(st.name)),
                        ...(u.activeBuffs || []).map(bf => statusIconIndex((bf as any).name || '', true))
                    ])].slice(0, 5);
                    const startX = ux - ((icons.length - 1) * 17) / 2;
                    icons.forEach((icon, i) => {
                        if (drawStatusIcon(ctx, icon, startX + i * 17, !tilted ? barY - 25 : detail ? barY - 33 : barY - 11, 16)) return;
                        ctx.fillStyle = '#f43f5e';
                        ctx.beginPath();
                        ctx.arc(startX + i * 17, barY - 22, 3.5, 0, Math.PI * 2);
                        ctx.fill();
                    });
                }

                const displayUnitName = `Lv.${u.level} ${u.name}`;
                // 글자 가운데를 기준선보다 조금 위에 둔다
                if (detail) drawLabel(ctx, displayUnitName, ux, barY - (tilted ? 13 : 10), {
                    font: u.isBoss ? 'bold 13px sans-serif' : 'bold 11px sans-serif',
                    fill: u.team === 'ally' ? '#e0f2fe' : u.isBoss ? '#fde047' : '#fecdd3',
                    shadow: '#020617'
                });

                // Hover Damage & Hit Chance Preview over Enemy! (만/억/조 단위 + 신력상성)
                if (hover && curActive && curActive.team === 'ally' && u.team === 'enemy' && distPx(hover.x, hover.y, u.x, u.y) <= u.radius + 30) {
                    const prev = calculateBg3Damage(curActive, u, actionMode === 'skill' ? selectedSkill : null, arena.obstacles, surfacesRef.current, character, true);
                    const atkEl = (actionMode === 'skill' ? (selectedSkill as any)?.shinryokuType : null) || curActive.element || '무속성';
                    const defEl = u.element || '무속성';
                    const affInfo = SHINRYOKU_AFFINITY[atkEl];
                    const matchupTag =
                        affInfo && defEl !== '무속성'
                            ? affInfo.strong?.includes(defEl)
                                ? ` · ▲우위(${atkEl}▶${defEl})`
                                : affInfo.weak?.includes(defEl)
                                    ? ` · ▼열세(${atkEl}◀${defEl})`
                                    : ''
                            : '';
                    const tip = `🎯 ${prev.hitChance}% · 예상 ${formatCompactKorean(prev.damage)}${prev.comboName ? ` · ${prev.comboName}` : ''}${matchupTag}`;
                    ctx.font = 'bold 12px sans-serif';
                    const tw = textWidth(ctx, tip) + 16;
                    ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
                    ctx.beginPath();
                    ctx.roundRect(ux - tw / 2, barY - 38, tw, 22, 8);
                    ctx.fill();
                    ctx.strokeStyle = '#fbbf24';
                    ctx.lineWidth = 1.5;
                    ctx.stroke();
                    ctx.fillStyle = '#fef08a';
                    ctx.fillText(tip, ux, barY - 23);
                }
                ctx.restore();
                ctx.restore();
                });
                ctx.restore();
            };
            if (tilted) {
                // 나무 뒤로 지나가면 가려지고 앞에 서면 가리게, 한 줄로 세워 뒤에서부터 그린다
                [...sortedUnits.map(u => ({ y: u.y, draw: () => drawUnit(u) })), ...arena.obstacles.map(raw => {
                    // 천막은 시작 자리의 아군을 가리지 않게 뒤로 물려 그린다 (회복 범위는 그대로)
                    const o = raw.kind === 'ally_camp' ? { ...raw, y: raw.y - 185 } : raw;
                    return { y: o.y, draw: () => drawObstacle(o) };
                })]
                    .sort((p, q) => p.y - q.y).forEach(d => d.draw());
            } else sortedUnits.forEach(drawUnit);
            heldDraws.forEach(draw => draw());

            // 5-a. 조명: 어둠을 덮고 인물·불·기술이 있는 자리를 밝힌다
            if (tilted) {
                const lights: MoodLight[] = [];
                const light = (x: number, y: number, r: number, color?: string, power?: number, lift = 0, tint?: number) =>
                    lights.push({ x: offsetX + shakeX + x * scale, y: offsetY + shakeY + y * scale * tilt - lift * scale, r: r * scale, color, power, tint });
                const flicker = 0.9 + 0.1 * Math.sin(now / 90) * Math.sin(now / 37);
                sortedUnits.forEach(u => {
                    const at = drawnAt[u.id];
                    if (u.hp <= 0 || !at) return;
                    const mine = u.id === activeUnitId;
                    light(at.x, at.y, u.isBoss ? 330 : mine ? 230 : 165, u.isBoss ? '#ff8a5c' : mine ? '#ffdf9e' : undefined, u.isBoss || mine ? 0.95 : 0.75, u.isBoss ? 90 : 24, 0.4);
                });
                arena.obstacles.forEach(o => {
                    if (o.kind === 'fire_barrel' || o.part === 'magma_vent') light(o.x, o.y, 170 * flicker, '#ff8a3c', 0.9, 10);
                    else if (o.kind === 'mana_obelisk') light(o.x, o.y, 170, '#b98cff', 0.85, 14);
                    else if (o.part === 'holy_pillar') light(o.x, o.y, 160, '#ffe39a', 0.85, 14);
                    else if (o.kind === 'ice_crystal' || o.part === 'ice_pillar') light(o.x, o.y, 140, '#8fdcff', 0.8, 10);
                    else if (o.kind === 'ally_camp') light(o.x, o.y - 185, 170 * flicker, '#ffc46b', 0.8, 16);
                });
                surfacesRef.current.forEach(p => {
                    const color = ({ fire: '#ff7a2e', holy: '#ffe9a3', electrified: '#8fb8ff', moon: '#c7d2fe', poison: '#86efac' } as Record<string, string>)[p.type];
                    if (color) light(p.x, p.y, p.radius * 1.9 * (p.type === 'fire' ? flicker : 1), color, 0.75);
                });
                projectilesRef.current.forEach(p => {
                    const q = Math.max(0, Math.min(1, (now - p.startTime) / p.duration));
                    light(p.sx + (p.tx - p.sx) * q, p.sy + (p.ty - p.sy) * q, 150, p.color, 1, FX_LIFT);
                });
                explosionsRef.current.forEach(x => {
                    const left = 1 - (now - x.startTime) / x.duration;
                    if (left > 0 && left <= 1) light(x.x, x.y, x.maxRadius * 2.2, x.color, left);
                });
                impactFlashesRef.current.forEach(x => {
                    const left = 1 - (now - x.startTime) / x.duration;
                    if (left > 0 && left <= 1) light(x.x, x.y, x.size * 5, x.color, left, FX_LIFT);
                });
                ctx.save();
                ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
                drawMoodLight(ctx, viewportSize.w, viewportSize.h, mood, lights, now, dim.now, lowSpec);
                if (weather === 'rain') drawRain(ctx, viewportSize.w, viewportSize.h, now, offsetX, offsetY, lowSpec);
                else drawMoodMotes(ctx, viewportSize.w, viewportSize.h, mood, now, offsetX, offsetY, lowSpec);
                ctx.restore();
            }
            if (tilted) {
                // 앞쪽 장식. 그 근처에 유닛이나 커서가 오면 비켜 준다
                const floor = viewportSize.h - hudRef.current.bottom + 34;
                const cornerW = Math.min(260, viewportSize.w * 0.2);
                const busy = (side: number) => [...unitsRef.current.filter(u => u.hp > 0), ...(hoverWorldRef.current ? [hoverWorldRef.current] : [])].some(p => {
                    const px = offsetX + p.x * scale, py = offsetY + p.y * scale * tilt;
                    return py > floor - 210 && py < floor + 60 && (side ? px > viewportSize.w - cornerW : px < cornerW);
                });
                const fade = frontFadeRef.current;
                fade[0] = ease(fade[0], busy(0) ? 0.15 : 0.95, 0.01);
                fade[1] = ease(fade[1], busy(1) ? 0.15 : 0.95, 0.01);
                ctx.save();
                ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
                if (!overviewMode) drawForeground(ctx, viewportSize.w, floor, arena.cultureKey, offsetX - viewportSize.w / 2 + arenaW * scale / 2, now, fade);
                ctx.restore();
            }
            reachTop.forEach(draw => draw());
            plates.forEach(draw => draw());
            if (tipObstacle) pill(tipObstacle.x, tipObstacle.y + tipObstacle.radius * 0.9 + 22, obstacleTip(tipObstacle), '#e2c27a');
            else if (tipSurface) pill(tipSurface.x, tipSurface.y + 10, surfaceTip(tipSurface.type), BG3_SURFACE_INFO[tipSurface.type].textColor);

            // 5-b. 맞을 대상 머리 위 화살표 (유닛 위에 그려 가려지지 않게 · 이미 명중률 툴팁이 뜬 유닛은 생략)
            if (aimPreview && aimPreview.targets.length > 0) {
                const arrowColor = BG3_AIM_COLORS[aimPreview.valid ? aimPreview.tone : 'invalid'];
                aimPreview.targets.forEach(t => {
                    if (t === aimPreview!.focus) return;
                    if (hover && t.team === 'enemy' && distPx(hover.x, hover.y, t.x, t.y) <= t.radius + 30) return;
                    stand(t.x, t.y, kOf(t), () => drawAimTargetArrow(ctx, t, arrowColor, now), FOOT);
                });
            }

            // 7. Layer B Live On-Field VFX: Projectiles
            // 6.5 탈것 몬스터 자동 협공 돌진 애니메이션 렌더링!
            mountDashAnimsRef.current = mountDashAnimsRef.current.filter(anim => now - anim.startTime < anim.duration);
            mountDashAnimsRef.current.forEach(anim => {
                const p = Math.min(1, (now - anim.startTime) / anim.duration);
                // 0~0.4 달려감 → 0.4~0.7 공격(제자리에서 덮침) → 0.7~1 물러나며 사라짐
                const lungeT = p < 0.4 ? p / 0.4 : p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
                const ease = 1 - Math.pow(1 - lungeT, 2);
                // 목표 바로 앞까지만 간다 (겹치지 않게 조금 앞에서 멈춤)
                const dxm = anim.tx - anim.sx, dym = anim.ty - anim.sy;
                const lenm = Math.max(1, Math.hypot(dxm, dym));
                const stop = Math.max(0, lenm - 34) / lenm;
                const cx = anim.sx + dxm * stop * ease;
                const foot = anim.sy + dym * stop * ease + 14;
                const sheetUrl = monsterSheetUrl(anim.visualUrl);
                const sheet = sheetUrl ? getStageArt(sheetUrl) : null;
                const mSprite = sheet ? null : getCachedMonsterSprite(anim.visualUrl);
                const size = Math.min(150, 76 * 1.15 * monsterScale({ name: anim.mountName } as any));
                const faceLeft = dxm < 0;
                const alpha = p > 0.88 ? (1 - p) / 0.12 : 1;

                ctx.save();
                enterStand(ctx, cx, foot, tilt, tilted ? MONSTER_SCALE * depthOf(foot) : 1);
                // 발밑 그림자
                ctx.save();
                ctx.globalAlpha = alpha * 0.4;
                ctx.fillStyle = '#000';
                ctx.beginPath();
                ctx.ellipse(cx, foot, size * 0.32, size * 0.1, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();

                ctx.save();
                ctx.globalAlpha = alpha;
                ctx.translate(cx, foot);
                if (faceLeft) ctx.scale(-1, 1);
                if (sheet) {
                    // 동작 띠: 달릴 때 0~3칸, 공격할 때 4~7칸 (오른쪽을 보는 그림)
                    const fw = sheet.width / MONSTER_SHEET_FRAMES;
                    const frame = p < 0.4 || p >= 0.7 ? Math.floor(now / 90) % 4 : 4 + Math.min(3, Math.floor(((p - 0.4) / 0.3) * 4));
                    ctx.drawImage(sheet, frame * fw, 0, fw, sheet.height, -size / 2, -size * 0.98, size, size);
                } else if (mSprite) {
                    const sw = mSprite.width || 64;
                    const sh = mSprite.height || 64;
                    const sc = size / Math.max(sw, sh);
                    ctx.drawImage(mSprite.source, -(sw * sc) / 2, -sh * sc * 0.98, sw * sc, sh * sc);
                } else {
                    ctx.font = 'bold 30px sans-serif';
                    ctx.textAlign = 'center';
                    ctx.fillText('🐎', 0, -8);
                }
                ctx.restore();


                ctx.save();
                ctx.globalAlpha = alpha;
                ctx.font = 'bold 10px sans-serif';
                ctx.textAlign = 'center';
                ctx.fillStyle = '#6ee7b7';
                ctx.fillText(`🐎 ${anim.mountName}`, cx, foot - size - 4);
                ctx.restore();
                ctx.restore();
                // 때리는 순간 타격선
                if (p >= 0.45 && p < 0.7) stand(anim.tx, anim.ty, MONSTER_SCALE, () => drawHitFx(ctx, anim.tx, anim.ty + 10, size, now, { start: anim.startTime + anim.duration * 0.45 }), FOOT);
            });
            projectilesRef.current = projectilesRef.current.filter(p => now - p.startTime < p.duration);
            projectilesRef.current.forEach(p => {
                const t = Math.min(1, (now - p.startTime) / p.duration);
                const cx = p.sx + (p.tx - p.sx) * t;
                const cy = p.sy + (p.ty - p.sy) * t;
                ctx.save();
                if (tilted) ctx.translate(0, -FX_LIFT / tilt);
                ctx.strokeStyle = p.color;
                ctx.lineWidth = p.radius * 0.7;
                ctx.globalAlpha = 0.65;
                ctx.beginPath();
                ctx.moveTo(p.sx + (p.tx - p.sx) * Math.max(0, t - 0.25), p.sy + (p.ty - p.sy) * Math.max(0, t - 0.25));
                ctx.lineTo(cx, cy);
                ctx.stroke();

                enterStand(ctx, cx, cy, tilt, 1);
                const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, p.radius * 2.2);
                g.addColorStop(0, '#ffffff');
                g.addColorStop(0.4, p.color);
                g.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.globalAlpha = 1;
                ctx.fillStyle = g;
                ctx.beginPath();
                ctx.arc(cx, cy, p.radius * 2.2, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            });

            // 8. Layer B Live On-Field VFX: Wide Glowing Slash Arcs
            /** 맞는 효과는 몸 높이에 세워서 */
            const fxAt = <R,>(at: { x: number; y: number }, draw: () => R): R => {
                ctx.save();
                enterStand(ctx, at.x, at.y, tilt, tilted ? 1.35 : 1, 0, tilted ? FX_LIFT : 0);
                const res = draw();
                ctx.restore();
                return res;
            };
            /** 무기 효과: 손에 든 것은 그 인물의 좌표로, 날아가는 것은 양 끝을 화면에 맞춰 옮긴다 */
            const drawWeapon = (fx: WeaponFx): boolean => {
                if (!tilted) return drawWeaponFx(ctx, fx, now);
                ctx.save();
                let res: boolean;
                if (fx.at && fx.frame) {
                    enterStand(ctx, fx.frame.x, fx.frame.y, tilt, fx.frame.k, FOOT);
                    res = drawWeaponFx(ctx, fx, now);
                } else {
                    const fk = 1.35;
                    const flat = (q: { x: number; y: number }) => ({ x: q.x / fk, y: (q.y * tilt - FX_LIFT) / fk });
                    ctx.scale(fk, fk / tilt);
                    res = drawWeaponFx(ctx, { ...fx, from: flat(fx.from), to: flat(fx.to), at: fx.at && { ...fx.at, ...flat(fx.at) } }, now);
                }
                ctx.restore();
                return res;
            };
            slashArcsRef.current = slashArcsRef.current.filter(s => now - s.startTime < s.duration);
            slashArcsRef.current.forEach(s => fxAt(s, () => drawHitSlash(ctx, s, now)));
            weaponFxRef.current = weaponFxRef.current.filter(drawWeapon);
            tierFxRef.current = tierFxRef.current.filter(fx => fxAt(fx, () => drawTierFx(ctx, fx, now)));
            customHitFxRef.current = customHitFxRef.current.filter(fx => fxAt(fx, () => drawCustomHitFx(ctx, fx, getFxImage(fx.art.url), now)));

            // 9. Layer B Live On-Field VFX: Expanding AoE & Kill Shockwave Rings
            explosionsRef.current = explosionsRef.current.filter(ex => now - ex.startTime < ex.duration);
            explosionsRef.current.forEach(ex => { if (now >= ex.startTime) drawHitShockwave(ctx, ex, now); });

            // 9.5 타격 섬광
            impactFlashesRef.current = impactFlashesRef.current.filter(fl => now - fl.startTime < fl.duration);
            impactFlashesRef.current.forEach(fl => fxAt(fl, () => drawImpactFlash(ctx, fl, now)));

            // 9.6 속성별 타격 효과
            elementFxRef.current = elementFxRef.current.filter(e => now - e.startTime < e.duration);
            elementFxRef.current.forEach(e => fxAt(e, () => drawElementFx(ctx, e, now)));

            // 10. Particles
            particlesRef.current = particlesRef.current.filter(pt => pt.life < pt.maxLife);
            const hitFrozen = now < hitStopUntilRef.current;
            particlesRef.current.forEach((pt, i) => {
                if (!lowSpec) return fxAt(pt, () => stepAndDrawParticle(ctx, pt, hitFrozen));
                // 낮음: 절반만 그리고, 30fps라 수명을 두 배 빨리 보낸다
                if (!hitFrozen) { pt.life += 1; pt.x += pt.vx; pt.y += pt.vy; }
                if (i % 2 === 0) fxAt(pt, () => stepAndDrawParticle(ctx, pt, hitFrozen));
                else if (!hitFrozen) pt.life += 1;
            });

            // 10.5 전리품 수루룩 드롭 분수 연출 (몬스터 처치 시 실제 전리품 이미지 + 희귀도 발광 카드!)
            lootDropAnimsRef.current = lootDropAnimsRef.current.filter(ld => now - ld.startTime < ld.duration);
            lootDropAnimsRef.current.forEach(ld => {
                if (now < ld.startTime) return;
                const elapsed = now - ld.startTime;
                const t = Math.min(1, elapsed / ld.duration);
                const flyT = Math.min(1, t / 0.24);
                const easeOut = 1 - Math.pow(1 - flyT, 3);
                const arcY = t < 0.24
                    ? Math.sin(flyT * Math.PI) * 52
                    : t < 0.34
                        ? Math.sin(((t - 0.24) / 0.1) * Math.PI) * 14
                        : Math.sin(now * 0.006) * 2.5;
                const lx = ld.sx + (ld.tx - ld.sx) * easeOut;
                const ly = ld.sy + (ld.ty - ld.sy) * easeOut - arcY;
                const alpha = t > 0.82 ? Math.max(0, (1 - t) / 0.18) : 1;
                const cardSz = 30;
                const lImg = getCachedLootImage(ld.imageUrl);

                ctx.save();
                enterStand(ctx, lx, ly, tilt, textK);
                ctx.globalAlpha = alpha;
                ctx.shadowColor = ld.rarityColor;
                ctx.shadowBlur = lowSpec ? 0 : 12;

                ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
                ctx.strokeStyle = ld.rarityColor;
                ctx.lineWidth = 2.2;
                ctx.beginPath();
                ctx.roundRect(lx - cardSz / 2, ly - cardSz / 2, cardSz, cardSz, 7);
                ctx.fill();
                ctx.stroke();
                ctx.shadowBlur = 0;

                if (lImg && lImg.complete && lImg.naturalWidth > 0) {
                    ctx.save();
                    ctx.beginPath();
                    ctx.roundRect(lx - cardSz / 2 + 2, ly - cardSz / 2 + 2, cardSz - 4, cardSz - 4, 5);
                    ctx.clip();
                    ctx.drawImage(lImg, lx - cardSz / 2 + 2, ly - cardSz / 2 + 2, cardSz - 4, cardSz - 4);
                    ctx.restore();
                } else {
                    ctx.font = '16px sans-serif';
                    ctx.textAlign = 'center';
                    ctx.fillText('🎁', lx, ly + 6);
                }

                const shortName = ld.name.length > 9 ? `${ld.name.slice(0, 8)}…` : ld.name;
                ctx.font = 'bold 9.5px sans-serif';
                ctx.textAlign = 'center';
                ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
                ctx.fillText(shortName, lx + 1, ly + cardSz / 2 + 12);
                ctx.fillStyle = ld.rarityColor;
                ctx.fillText(shortName, lx, ly + cardSz / 2 + 11);
                ctx.restore();
            });

            // 11. Floating Damage / Combo / Kill Texts
            floatsRef.current = floatsRef.current.filter(f => now - f.startTime < f.duration);
            floatsRef.current.forEach(f => stand(f.x, f.y, textK, () => drawFloatText(ctx, f, now), 0, TEXT_LIFT));

            ctx.restore(); // end clip
            // 화면 전체 효과는 카메라 이동·확대를 빼고 화면 좌표로 그린다
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            drawCritVignette(ctx, viewportSize.w, viewportSize.h, critAtRef.current, now);
            if (battleEndFxRef.current) {
                drawBattleEndBand(ctx, viewportSize.w, viewportSize.h, battleEndFxRef.current.kind, battleEndFxRef.current.at, now);
            }
            ctx.restore(); // end dpr

            rafId = requestAnimationFrame(loop);
        };

        // 프레임 시각은 그 사이에 만든 효과보다 이를 수 있어 쓰지 않는다
        let drawnAt = 0;
        const loop = () => {
            const at = performance.now();
            if (isLowSpec() && at - drawnAt < 30) {
                rafId = requestAnimationFrame(loop);
                return;
            }
            drawnAt = at;
            try {
                render(at);
            } catch (e) {
                console.error(e);
                // 그리다 끊기면 저장해 둔 좌표계가 남으므로 캔버스를 비우고 계속 그린다
                const canvas = canvasRef.current;
                if (canvas) canvas.width += 0;
                rafId = requestAnimationFrame(loop);
            }
        };

        rafId = requestAnimationFrame(loop);
        return () => cancelAnimationFrame(rafId);
    }, [viewportSize, getTransform, arena, activeUnitId, actionMode, currentTargeting, selectedSkill, pendingItemUse, sharedAllyGroup, isBusy, battleEnded, character, tilted, mood]);

    const aliveInitiativeUnits = useMemo(
        () =>
            initiativeOrder
                .map(id => units.find(u => u.id === id))
                .filter((u): u is Bg3Unit => Boolean(u && u.hp > 0)),
        [initiativeOrder, units]
    );

    const activePlayerSkills = useMemo(() => {
        if (!activeUnit) return [];
        return activeUnit.skills.slice(0, 4);
    }, [activeUnit]);

    // SRPG 숏컷(CombatQuickSlots) 현재 유닛 및 단축키 트리거 연동
    const activeAllyEntity: Character | Companion = useMemo(() => {
        if (activeUnit && activeUnit.team === 'ally') {
            return (activeUnit.sourceEntity as Character | Companion) || character;
        }
        return character;
    }, [activeUnit, character]);

    const activeShortcuts: string[] = useMemo(() => {
        const raw = (activeAllyEntity as any)?.skillShortcuts || (character as any)?.skillShortcuts;
        if (Array.isArray(raw) && raw.length > 0) return raw;
        return (activeUnit?.skills || character.skills || []).slice(0, 8).map(s => s.name);
    }, [activeAllyEntity, character, activeUnit]);

    const handleTriggerShortcutSlot = useCallback(
        (slotIdx: number) => {
            if (!isPlayerTurn || isBusy || !activeUnit || battleEnded) return;
            const entry = activeShortcuts[slotIdx];
            if (!entry) return;
            const foundSkill = activeUnit.skills.find(s => s.name === entry || s.id === entry);
            if (foundSkill) {
                if (!activeUnit.hasAction) {
                    setBannerMsg('주행동을 이미 썼습니다.');
                    return;
                }
                if ((foundSkill.mpCost || 0) > activeUnit.mp) {
                    setBannerMsg(`MP가 부족합니다! (${foundSkill.name} 필요 MP ${foundSkill.mpCost})`);
                    return;
                }
                setSelectedSkill(foundSkill);
                setActionMode('skill');
                setBannerMsg(`${foundSkill.name}: 쓸 곳을 고르세요.`);
                return;
            }
            // 소비 아이템 숏컷인 경우 보조행동으로 회복 적용
            if (activeUnit.hasBonusAction) {
                handleBonusPotion();
            }
        },
        [isPlayerTurn, isBusy, activeUnit, battleEnded, activeShortcuts]
    );

    useCombatKeybindHandler(
        combatKeybinds,
        Boolean(isPlayerTurn && !isBusy && !showSkillBook && !showKeybindModal && !reactionPrompt && !activeVideo),
        handleTriggerShortcutSlot
    );

    // 모드·유닛이 바뀌면 금지 커서 초기화 (마우스를 안 움직여도 남지 않게)
    useEffect(() => {
        setHoverInvalid(false);
    }, [actionMode, selectedSkill, activeUnitId]);

    // ESC: 열린 스킬창·아이템창을 닫고, 없으면 스킬·아이템·밀치기·도약 조준을 취소
    useEffect(() => {
        const onEsc = (e: KeyboardEvent) => {
            if (e.key !== 'Escape') return;
            if (qtePrompt || showKeybindModal || reactionPrompt || activeVideo) return;
            if (showSkillBook) {
                setShowSkillBook(false);
            } else if (showItemModal) {
                setShowItemModal(false);
            } else if (!cancelAiming()) {
                return;
            }
            e.preventDefault();
            e.stopPropagation();
        };
        window.addEventListener('keydown', onEsc);
        return () => window.removeEventListener('keydown', onEsc);
    }, [qtePrompt, showKeybindModal, reactionPrompt, activeVideo, showSkillBook, showItemModal, cancelAiming]);

    // 스페이스바(Space)로 즉시 턴 종료 (QTE/모달/입력창이 열려있지 않을 때)
    useEffect(() => {
        const onSpaceEndTurn = (e: KeyboardEvent) => {
            if (e.code !== 'Space') return;
            const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
            if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
            if (!isPlayerTurn || isBusy || battleEnded || qtePrompt || showSkillBook || showItemModal || showKeybindModal || reactionPrompt || activeVideo) {
                return;
            }
            e.preventDefault();
            advanceTurn();
        };
        window.addEventListener('keydown', onSpaceEndTurn);
        return () => window.removeEventListener('keydown', onSpaceEndTurn);
    }, [isPlayerTurn, isBusy, battleEnded, qtePrompt, showSkillBook, showItemModal, showKeybindModal, reactionPrompt, activeVideo, advanceTurn]);

    // 보스 단계 전환(해방): 체력이 경계에 닿은 보스를 강화하고 컷인을 띄운 뒤 새 모양의 공격을 예고한다
    const [phaseCutIn, setPhaseCutIn] = useState<{ name: string; title: string; line: string; color: string; image?: string; phase: number; key: number } | null>(null);
    useEffect(() => {
        const boss = units.find(u => u.phasePending && u.hp > 0);
        if (!boss || battleEnded) return;
        const next = raiseBossPhase(boss);
        const info = bossPhaseInfo(boss, next.bossPhase!);
        setUnits(prev => prev.map(u => (u.id === boss.id && u.phasePending ? raiseBossPhase(u) : u)));
        const allies = units.filter(u => u.team === 'ally' && u.hp > 0);
        if (allies.length > 0) {
            const planned = buildBossTelegraphs(next, allies[0], allies, roundNum);
            setTelegraphs(prev => [...prev.filter(t => t.bossId !== boss.id), ...planned]);
        }
        setPhaseCutIn({ name: boss.name, title: info.title, line: info.line, color: info.color, image: bossFormArtOf(boss.visualUrl, next.bossPhase) || boss.visualUrl || boss.spriteUrl, phase: next.bossPhase!, key: Date.now() });
        pushCombatLog(`🔥 [${info.title}] ${boss.name}이(가) ${next.bossPhase}단계에 들어섰습니다! 공격력 +15%, 보호막 생성!`, 'warn', roundNum);
        spawnParticles(boss.x, boss.y - 20, info.color, 60, 6);
        phaseScarsRef.current.push(makeBossPhaseScar(boss.x, boss.y + 18, info.color, next.bossPhase!));
        playBossPhaseSound(next.bossPhase!);
        triggerShake(16, 600);
        playShot(boss.x, boss.y - 90, 1.25, 2300);
        dimRef.current = { ...dimRef.current, to: 0.24, until: performance.now() + 2300 };
    }, [units]);
    useEffect(() => {
        if (!phaseCutIn) return;
        const t = window.setTimeout(() => setPhaseCutIn(null), 2400);
        return () => window.clearTimeout(t);
    }, [phaseCutIn]);

    // 살아 있는 보스 가운데 체력이 가장 큰 하나를 화면 위 큰 체력바로 보여 준다
    const barBoss = units.filter(u => u.team === 'enemy' && u.isBoss && !u.isSummon && u.hp > 0).sort((p, q) => q.maxHp - p.maxHp)[0];
    bossBarIdRef.current = barBoss?.id || null;

    return (
        <div ref={rootRef} style={{ '--boss-h': barBoss ? '84px' : '0px' } as React.CSSProperties} className="relative flex flex-col w-full h-full bg-[#070b16] text-slate-100 overflow-hidden select-none rounded-xl border border-white/10">
            <Bg3MetalStyle />
            {tutorialOpen && !battleEnded && !activeVideo && <Bg3TutorialOverlay canFlee={canFlee} onClose={closeTutorial} />}

            {/* 보스 입장 / 파이널 클래스 사자 전용 동영상 컷신 오버레이 */}
            {activeVideo && (
                <div className="fixed inset-0 z-[400] bg-black flex items-center justify-center">
                    <div className="relative w-full h-full overflow-hidden">
                        {activeVideo.url?.includes('youtube.com') || activeVideo.url?.includes('youtu.be') ? (
                            <CutsceneYouTube url={activeVideo.url} />
                        ) : (
                            <video
                                src={activeVideo.url}
                                autoPlay
                                className="w-full h-full object-contain"
                                onEnded={() => setActiveVideo(null)}
                                onError={() => setActiveVideo(null)}
                            />
                        )}
                        <button
                            type="button"
                            onClick={() => setActiveVideo(null)}
                            className="absolute bottom-4 right-4 z-50 px-3 py-1 rounded-full bg-black/40 hover:bg-black/80 text-white/60 hover:text-white text-[11px] font-bold"
                            title="영상 건너뛰기"
                        >
                            건너뛰기
                        </button>
                    </div>
                </div>
            )}

            {/* 상단 헤더 + BG3 이니셔티브 포트레이트 바 (AGI + WIS 순) */}
            <div ref={topHudRef} className="absolute top-0 inset-x-0 z-20 pointer-events-none [&>*]:pointer-events-auto bg-gradient-to-b from-[#070b16]/90 via-[#070b16]/60 to-transparent [text-shadow:0_1px_3px_#000] px-3 pt-1.5 pb-2 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2">
                {/* 모바일: 제목은 한 줄을 다 쓰고 컨트롤 버튼은 아랫줄로 (한 줄이면 제목이 버튼에 가려짐) */}
                <div className="min-w-0 w-full sm:w-auto">
                    <div className="flex items-center gap-1.5 min-w-0">
                        <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-300 text-[11px] font-black whitespace-nowrap shrink-0">
                            R{roundNum}
                        </span>
                        <h3 className="text-xs sm:text-sm font-black text-white truncate">{title}</h3>
                    </div>
                    <p className="text-[11px] text-slate-400 truncate">{bannerMsg}</p>
                </div>

                {/* BG3 Initiative Portrait Strip */}
                <div className="hidden md:flex items-center gap-1 overflow-x-auto max-w-[54%] [scrollbar-width:thin] [scrollbar-color:#fbbf2466_transparent] pt-2 pb-1 px-1.5">
                    {aliveInitiativeUnits.map((u, orderIdx) => {
                        const isCur = u.id === activeUnitId;
                        const canSwitch = sharedAllyGroup.includes(u.id) && isPlayerTurn && !isBusy;
                        return (
                            <button
                                key={u.id}
                                type="button"
                                onClick={() => {
                                    if (canSwitch) {
                                        setActiveUnitId(u.id);
                                        setActionMode('move');
                                    }
                                }}
                                title={`${u.name} (이니셔티브 AGI+WIS: ${u.initiative})`}
                                className={`bg3m bg3m-sm relative text-left shrink-0 ${
                                    isCur ? 'bg3-turn-now -translate-y-0.5' : canSwitch ? 'cursor-pointer' : 'opacity-95'
                                }`}
                            >
                                {/* 순서 번호 / 지금 차례 표시 */}
                                {isCur ? (
                                    <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-1.5 rounded-full bg-gradient-to-b from-amber-200 to-amber-400 text-slate-950 text-[8px] font-black leading-[13px] border border-amber-100 shadow-[0_0_8px_rgba(251,191,36,.6)] whitespace-nowrap">
                                        NOW
                                    </span>
                                ) : (
                                    <span className="absolute -top-3 -left-2 w-3.5 h-3.5 rounded-full bg-[#070b16] border border-amber-200/25 text-amber-200/80 text-[8px] font-black leading-[12px] text-center">
                                        {orderIdx + 1}
                                    </span>
                                )}
                                <div className="flex items-center gap-2.5 pl-1">
                                    <div className="relative w-7 h-7 shrink-0">
                                    {u.visualUrl ? (
                                        <img
                                            src={u.visualUrl}
                                            alt={u.name}
                                            className={`w-7 h-7 rounded-full object-cover object-top shrink-0 ${
                                                isCur ? 'border-amber-300' : u.team === 'ally' ? 'border-sky-400/80' : u.isBoss ? 'border-amber-400' : 'border-rose-400/80'
                                            }`}
                                        />
                                    ) : (
                                        <div
                                            className={`w-7 h-7 rounded-full shrink-0 flex items-center justify-center text-[10px] font-black border-2 ${
                                                u.team === 'ally'
                                                    ? 'bg-sky-900 border-sky-400 text-sky-200'
                                                    : 'bg-rose-900 border-rose-400 text-rose-200'
                                            }`}
                                        >
                                            {u.name.slice(0, 1)}
                                        </div>
                                    )}
                                    <Bg3PortraitRing />
                                    </div>
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-1">
                                            <span className={`text-[11px] font-bold truncate max-w-[60px] ${u.team === 'ally' ? 'text-sky-200' : 'text-rose-200'}`}>
                                                {u.name}
                                            </span>
                                            <span className="text-[9px] font-mono text-amber-300/90">{u.initiative}</span>
                                        </div>
                                        <div className="w-16 h-[5px] bg-black/70 rounded-full overflow-hidden mt-0.5">
                                            <div
                                                className={`h-full ${u.team === 'ally' ? 'bg-emerald-400' : 'bg-rose-500'}`}
                                                style={{ width: `${Math.max(0, Math.min(100, (u.hp / Math.max(1, u.maxHp)) * 100))}%` }}
                                            />
                                        </div>
                                    </div>
                                </div>
                            </button>
                        );
                    })}
                </div>

                {/* 우측 컨트롤 */}
                <div className="flex items-center gap-1.5 shrink-0 ml-auto">
                    <button
                        type="button"
                        onClick={() => setShowLogDrawer(v => !v)}
                        className={`bg3m bg3m-sm px-2 py-1 rounded-lg text-xs font-bold border flex items-center gap-1 ${
                            showLogDrawer ? 'bg-indigo-600/35 border-indigo-400 text-indigo-200' : 'bg-[#0c1324] border-amber-200/15 text-slate-300'
                        }`}
                        title="전투 상세 로그 패널 열기/닫기"
                    >
                        📜 로그
                    </button>
                    <button
                        type="button"
                        onClick={() => setFastMode(v => !v)}
                        className={`bg3m bg3m-sm px-2 py-1 rounded-lg text-xs font-bold border flex items-center gap-1 ${
                            fastMode ? 'bg-amber-500/20 border-amber-400 text-amber-300' : 'bg-[#0c1324] border-amber-200/15 text-slate-300'
                        }`}
                    >
                        <FastForward size={13} /> 고속
                    </button>
                    <button
                        type="button"
                        onClick={() => setQteEnabled(v => !v)}
                        className={`bg3m bg3m-sm px-2 py-1 rounded-lg text-xs font-bold border flex items-center gap-1 ${
                            qteEnabled ? 'bg-yellow-500/20 border-yellow-400 text-yellow-300' : 'bg-[#0c1324] border-amber-200/15 text-slate-400'
                        }`}
                        title="공격 스킬 시전 시 JUST IMPACT 타이밍 바 (1.25배 피해 + 브레이크 추가)"
                    >
                        ⚡ QTE
                    </button>
                    <button
                        type="button"
                        onClick={toggleCompanionAuto}
                        aria-pressed={companionAuto}
                        title="동료와 소환수만 전술 창 설정대로 자동 행동 (주인공은 직접)"
                        className={`bg3m bg3m-sm px-2 py-1 rounded-lg text-xs font-bold border flex items-center gap-1 whitespace-nowrap ${
                            companionAuto ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300' : 'bg-[#0c1324] border-amber-200/15 text-slate-300'
                        }`}
                    >
                        <span>동료 자동</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setAutoBattle(v => !v)}
                        className={`bg3m bg3m-sm px-2 py-1 rounded-lg text-xs font-bold border flex items-center gap-1 ${
                            autoBattle ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300' : 'bg-[#0c1324] border-amber-200/15 text-slate-300'
                        }`}
                    >
                        <Bot size={13} /> 자동
                    </button>
                </div>
            </div>

            {/* 100% 풀-뷰포트 무격자 캔버스 영역 */}
            <div ref={containerRef} className="absolute inset-0 overflow-hidden">
                {/* Layer A: 캔버스 좌표계와 1:1 일치시켜 적의 정확한 위치에서 VFX/프레임 애니메이션이 터지도록 배치 */}
                <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
                    <CombatVFXOverlay />
                </div>

                {barBoss && !battleEnded && (
                    <Bg3BossBar
                        key={barBoss.id}
                        name={barBoss.name}
                        level={barBoss.level}
                        hp={barBoss.hp}
                        maxHp={barBoss.maxHp}
                        hpText={`${formatCompactKorean(barBoss.hp)} / ${formatCompactKorean(barBoss.maxHp)} (${Math.ceil((barBoss.hp / Math.max(1, barBoss.maxHp)) * 100)}%)`}
                        shield={barBoss.shieldHp || 0}
                        shieldText={(barBoss.shieldHp || 0) > 0 ? formatCompactKorean(barBoss.shieldHp) : undefined}
                        phase={barBoss.bossPhase || 1}
                        maxPhase={bossMaxPhase(barBoss)}
                        breakLeft={barBoss.breakGauge ?? (barBoss.maxBreakGauge || 0)}
                        breakMax={barBoss.maxBreakGauge || 0}
                        color={TELEGRAPH_COLOR[bossKindOf(barBoss)]}
                    />
                )}

                {/* 보스 해방 컷인 */}
                {phaseCutIn && (
                    <div key={phaseCutIn.key} className="pointer-events-none absolute inset-0 z-50 flex items-center justify-center" style={{ animation: 'bossPhaseFade 2400ms ease forwards' }}>
                        <style>{'@keyframes bossPhaseFade{0%{opacity:0}8%{opacity:1}85%{opacity:1}100%{opacity:0}}@keyframes bossPhaseIn{from{transform:translateX(-60px);opacity:0}to{transform:none;opacity:1}}'}</style>
                        <div className="absolute inset-0" style={{ background: `radial-gradient(ellipse at center, ${phaseCutIn.color}55 0%, rgba(3,5,12,0.82) 70%)` }} />
                        <div className="relative w-full py-4 bg-black/70 border-y-2 flex items-center justify-center gap-4 px-4" style={{ borderColor: phaseCutIn.color, animation: 'bossPhaseIn 360ms cubic-bezier(0.22,1,0.36,1)' }}>
                            {phaseCutIn.image && <img src={phaseCutIn.image} alt="" referrerPolicy="no-referrer" className="h-36 w-36 object-contain shrink-0" style={{ filter: `drop-shadow(0 0 16px ${phaseCutIn.color})` }} />}
                            <div className="min-w-0">
                                <div className="text-xs font-bold text-slate-300">{phaseCutIn.name} · {phaseCutIn.phase}단계</div>
                                <div className="text-2xl font-black" style={{ color: phaseCutIn.color }}>{phaseCutIn.title}</div>
                                <div className="text-sm text-slate-100">"{phaseCutIn.line}"</div>
                            </div>
                        </div>
                    </div>
                )}

                {/* 💞 인연 합체기 듀얼 visualUrl 합체 컷인 배너 */}
                {bondCutIn && (
                    <div className="pointer-events-none absolute inset-x-0 top-[calc(var(--hud-top,0px)+var(--boss-h,0px)+56px)] z-40 flex items-center justify-center px-4">
                        <div className="relative flex items-center gap-0 rounded-2xl bg-gradient-to-r from-pink-950/95 via-[#070b16]/95 to-amber-950/95 border-2 border-pink-400/85 px-4 py-2.5 shadow-[0_0_40px_rgba(244,114,182,0.55)] backdrop-blur-md">
                            <div
                                className="flex items-center gap-2 pr-2"
                                style={{ animation: 'bondLeftIn 320ms cubic-bezier(0.22,1,0.36,1) forwards' }}
                            >
                                {bondCutIn.casterVisualUrl ? (
                                    <img
                                        src={bondCutIn.casterVisualUrl}
                                        alt={bondCutIn.casterName}
                                        className="w-16 h-16 rounded-xl object-cover object-top border-2 border-pink-400 shadow-lg"
                                    />
                                ) : (
                                    <div className="w-16 h-16 rounded-xl bg-pink-900/70 border-2 border-pink-400 flex items-center justify-center text-xl font-black text-pink-200">
                                        {bondCutIn.casterName.slice(0, 1)}
                                    </div>
                                )}
                            </div>
                            <div className="px-3 text-center">
                                <div className="text-[10px] font-black tracking-widest text-pink-300 uppercase">💞 BOND RESONANCE</div>
                                <div className="text-base sm:text-lg font-black text-transparent bg-clip-text bg-gradient-to-r from-pink-300 via-amber-200 to-pink-300 whitespace-nowrap">
                                    {bondCutIn.skillName}
                                </div>
                                <div className="text-[11px] font-bold text-slate-200">
                                    {bondCutIn.casterName} × {bondCutIn.partnerName}
                                </div>
                            </div>
                            <div
                                className="flex items-center gap-2 pl-2"
                                style={{ animation: 'bondRightIn 320ms cubic-bezier(0.22,1,0.36,1) forwards' }}
                            >
                                {bondCutIn.partnerVisualUrl ? (
                                    <img
                                        src={bondCutIn.partnerVisualUrl}
                                        alt={bondCutIn.partnerName}
                                        className="w-16 h-16 rounded-xl object-cover object-top border-2 border-amber-300 shadow-lg"
                                    />
                                ) : (
                                    <div className="w-16 h-16 rounded-xl bg-amber-900/70 border-2 border-amber-300 flex items-center justify-center text-xl font-black text-amber-200">
                                        {bondCutIn.partnerName.slice(0, 1)}
                                    </div>
                                )}
                            </div>
                            <style>{`
                                @keyframes bondLeftIn { from { transform: translateX(-44px); opacity: 0.2; } to { transform: translateX(6px); opacity: 1; } }
                                @keyframes bondRightIn { from { transform: translateX(44px); opacity: 0.2; } to { transform: translateX(-6px); opacity: 1; } }
                            `}</style>
                        </div>
                    </div>
                )}

                {/* QTE JUST IMPACT 타이밍 바 오버레이 */}
                {qtePrompt && (
                    <div
                        onClick={() => resolveQteNow()}
                        className="absolute inset-x-0 bottom-[calc(var(--hud-bottom,0px)+40px)] z-40 flex flex-col items-center justify-center px-4 cursor-pointer select-none"
                    >
                        <div className="w-full max-w-md rounded-2xl bg-[#070b16]/95 border-2 border-amber-400/80 p-3 shadow-[0_0_50px_rgba(251,191,36,.12),0_30px_80px_rgba(0,0,0,.7)] backdrop-blur-md">
                            <div className="flex items-center justify-between text-xs font-black mb-1.5">
                                <span className="text-amber-300">⚡ JUST IMPACT — {qtePrompt.skillName}</span>
                                <span className="text-slate-300 text-[10px]">클릭 또는 SPACE!</span>
                            </div>
                            <div className="relative h-5 rounded-full bg-[#0c1324] border border-amber-200/15 overflow-hidden">
                                {/* 중앙 황금 JUST 존 */}
                                <div className="absolute inset-y-0 left-[37%] w-[26%] bg-amber-400/40 border-x-2 border-amber-300" />
                                <div className="absolute inset-y-0 left-[46%] w-[8%] bg-yellow-300/70" />
                                {/* 이동 커서 */}
                                <div
                                    className="absolute inset-y-0 w-2 bg-white shadow-[0_0_12px_#fde047] rounded-full"
                                    style={{
                                        left: '0%',
                                        animation: `qteSlide ${qtePrompt.duration}ms linear forwards`
                                    }}
                                />
                            </div>
                            <style>{`@keyframes qteSlide { from { left: 0%; } to { left: 98%; } }`}</style>
                        </div>
                    </div>
                )}

                {/* 💞 인연 게이지 & 준비된 인연 합체기 플로팅 바 (우측 상단, 접기/펼치기 지원!) */}
                {Array.isArray(character.bondSkills) && character.bondSkills.length > 0 && (() => {
                    const bondTargets = resolvedCompanions
                        .filter(c => character.bondSkills?.some(bs => bs.companionId === c.id))
                        .slice(0, 3);
                    if (bondTargets.length === 0) return null;
                    const maxGauge = bondTargets.reduce((m, c) => Math.max(m, bondGauges[c.id] || 0), 0);
                    const hasReadyBond = maxGauge >= 100;

                    if (!bondPanelOpen) {
                        return (
                            <button
                                type="button"
                                onClick={() => setBondPanelOpen(true)}
                                className={`absolute top-2.5 right-2.5 z-20 flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 shadow-xl backdrop-blur-sm border text-[11px] font-black transition-all ${
                                    hasReadyBond
                                        ? 'bg-gradient-to-r from-pink-600/95 to-amber-500/95 border-amber-300 text-white animate-pulse'
                                        : 'bg-[#070b16]/88 border-pink-500/50 text-pink-200 hover:border-pink-400'
                                }`}
                                title="인연 게이지 펼치기"
                            >
                                <span>💞 {hasReadyBond ? '합체기 준비!' : `인연 ${maxGauge}%`}</span>
                                <span className="text-[10px] opacity-80">▼</span>
                            </button>
                        );
                    }

                    return (
                        <div className="absolute top-[calc(var(--hud-top,0px)+4px)] right-2.5 z-20 flex flex-col gap-1 w-[178px] sm:w-[205px] rounded-xl bg-[#070b16]/90 border border-pink-500/45 p-2 shadow-xl backdrop-blur-sm">
                            <div className="text-[10px] font-black text-pink-300 flex items-center justify-between gap-1 border-b border-pink-500/20 pb-1">
                                <span>💞 인연 게이지</span>
                                <button
                                    type="button"
                                    onClick={() => setBondPanelOpen(false)}
                                    className="px-1.5 py-0.5 rounded bg-[#0c1324] hover:bg-[#16203a] border border-pink-500/40 text-[9px] font-bold text-pink-200"
                                    title="인연 게이지 접기"
                                >
                                    접기 ▲
                                </button>
                            </div>
                            {bondTargets.map(c => {
                                const g = bondGauges[c.id] || 0;
                                const readySkill = g >= 100 ? character.bondSkills?.find(bs => bs.companionId === c.id) : undefined;
                                return (
                                    <div key={c.id} className="space-y-0.5">
                                        <div className="flex items-center justify-between text-[10px]">
                                            <span className="text-slate-200 font-bold truncate">{c.name}</span>
                                            <span className={`font-mono font-black ${g >= 100 ? 'text-pink-300 animate-pulse' : 'text-slate-400'}`}>{g}%</span>
                                        </div>
                                        <div className="h-1.5 rounded-full bg-[#16203a] overflow-hidden">
                                            <div
                                                className={`h-full transition-all ${g >= 100 ? 'bg-gradient-to-r from-pink-500 to-amber-300' : 'bg-pink-500/80'}`}
                                                style={{ width: `${Math.min(100, g)}%` }}
                                            />
                                        </div>
                                        {readySkill && isPlayerTurn && activeUnit?.hasAction && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setSelectedSkill({ ...(readySkill as any), isBondSkill: true, companionId: c.id });
                                                    setActionMode('skill');
                                                    setBannerMsg(`💞 인연 합체기 [${readySkill.name}] 준비! 전장을 터치해 조준 후 떼면 발동합니다!`);
                                                }}
                                                className="w-full mt-0.5 py-0.5 px-1.5 rounded bg-gradient-to-r from-pink-600 to-amber-500 text-white text-[10px] font-black shadow hover:brightness-110"
                                            >
                                                💞 {readySkill.name} 발동!
                                            </button>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    );
                })()}

                {/* 태블릿/모바일 친화적 터치 확대·축소 컨트롤 플로팅 바 (좌측 상단) */}
                <div className="absolute top-[calc(var(--hud-top,0px)+var(--boss-h,0px)+4px)] md:top-[calc(var(--hud-top,0px)+4px)] left-2.5 z-20 flex flex-col items-start gap-1">
                <div className="flex items-center gap-0.5 backdrop-blur-sm">
                    <button
                        type="button"
                        onClick={() => {
                            setOverviewMode(false);
                            setZoom(z => Math.max(tilted ? 0.9 : 0.5, +(z - 0.35).toFixed(2)));
                        }}
                        className="bg3m bg3m-sm min-w-[28px] min-h-[28px] px-1 rounded-md bg-[#0c1324] hover:bg-[#16203a] active:scale-95 text-slate-100 font-black text-sm border border-amber-200/15 flex items-center justify-center"
                        title="화면 축소 (-)"
                    >
                        −
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setOverviewMode(false);
                            setZoom(z => Math.min(7, +(z + 0.35).toFixed(2)));
                        }}
                        className="bg3m bg3m-sm min-w-[28px] min-h-[28px] px-1 rounded-md bg-[#0c1324] hover:bg-[#16203a] active:scale-95 text-slate-100 font-black text-sm border border-amber-200/15 flex items-center justify-center"
                        title="화면 확대 (+)"
                    >
                        +
                    </button>
                    <button
                        type="button"
                        onClick={() => setOverviewMode(v => !v)}
                        className={`bg3m bg3m-sm min-h-[28px] px-1.5 rounded-lg text-[11px] font-bold border flex items-center justify-center ${
                            overviewMode
                                ? 'bg-sky-600/30 border-sky-400 text-sky-200'
                                : 'bg-[#0c1324] border-amber-200/15 text-slate-300'
                        }`}
                        title="전체 전장 보기 / 유닛 추적"
                    >
                        {overviewMode ? '🗺️ 전체' : '🎯 추적'}
                    </button>
                    <button
                        type="button"
                        aria-expanded={viewMenuOpen}
                        onClick={() => setViewMenuOpen(v => !v)}
                        className="bg3m bg3m-sm min-h-[28px] px-1.5 rounded-lg text-[11px] font-bold border flex items-center justify-center bg-[#0c1324] border-amber-200/15 text-slate-300"
                        title="카메라 각도와 연출"
                    >
                        🎥 시점
                    </button>
                </div>
                {viewMenuOpen && (
                <div className="flex items-center gap-0.5">
                    <button
                        type="button"
                        onClick={() => {
                            setOverviewMode(false);
                            setZoom(defaultZoomRef.current);
                        }}
                        className="bg3m bg3m-sm min-h-[28px] px-1.5 rounded-md bg-[#0c1324]/90 hover:bg-[#16203a] text-amber-300 font-mono font-bold text-[11px] border border-amber-200/15 flex items-center justify-center"
                        title="기본 배율로 초기화"
                    >
                        {overviewMode ? '전체' : `${Math.round(zoom * 100)}%`}
                    </button>
                                            <button
                            type="button"
                            aria-pressed={cineOn}
                            onClick={() => { saveCinematic(!cineOn); setCineOn(!cineOn); }}
                            className={`bg3m bg3m-sm min-h-[28px] px-1.5 rounded-lg text-[11px] font-bold border flex items-center justify-center ${cineOn ? 'bg-amber-500/25 border-amber-300 text-amber-200' : 'bg-[#0c1324] border-amber-200/15 text-slate-300'}`}
                            title="카메라 연출 켜기 / 끄기 (기술·처치 때 다가가기)"
                        >
                            🎬 연출
                        </button>
                </div>
                )}
                {tilted && viewMenuOpen && (
                    <label
                        className="flex items-center gap-1.5 rounded-xl bg-[#070b16]/85 border border-amber-200/15 px-2 min-h-[28px] text-[11px] font-bold text-slate-300 shadow-xl"
                        title="카메라 각도 (휠 버튼을 누른 채 위아래로 끌기 · PageUp / PageDown)"
                    >
                        세움
                        <input
                            ref={tiltSliderRef}
                            type="range"
                            aria-label="카메라 눕히기"
                            min={TILT_MIN}
                            max={TILT_MAX}
                            step={0.01}
                            defaultValue={TILT_MIN + TILT_MAX - tiltRef.current.to}
                            onChange={e => setTiltAngle(TILT_MIN + TILT_MAX - Number(e.target.value))}
                            onPointerUp={e => e.currentTarget.blur()}
                            className="w-28 sm:w-32 accent-amber-400 touch-none"
                        />
                        눕힘
                    </label>
                )}
                </div>

                {/* 조준 중 안내 칩: 지금 무엇을 조준 중인지 + 취소 버튼 (모바일은 ESC가 없으니 버튼으로) */}
                {isPlayerTurn && !isBusy && actionMode !== 'move' && (() => {
                    const aim =
                        actionMode === 'skill' && selectedSkill
                            ? { icon: '✨', name: selectedSkill.name, color: currentTargeting?.isTeleport ? BG3_AIM_COLORS.reposition : currentTargeting?.isSupport ? BG3_AIM_COLORS.support : BG3_AIM_COLORS.attack }
                            : actionMode === 'item' && pendingItemUse
                                ? { icon: '🎒', name: pendingItemUse.item?.name || '아이템', color: pendingItemUse.isEnemyTarget ? BG3_AIM_COLORS.attack : BG3_AIM_COLORS.support }
                                : actionMode === 'shove'
                                    ? { icon: '🤚', name: '밀치기', color: BG3_AIM_COLORS.shove }
                                    : actionMode === 'jump'
                                        ? { icon: '🦘', name: '도약', color: BG3_AIM_COLORS.reposition }
                                        : { icon: '⚔️', name: '기본 공격', color: BG3_AIM_COLORS.attack };
                    return (
                        <div
                            className="absolute bottom-[calc(var(--hud-bottom,0px)+6px)] right-2.5 sm:right-auto sm:left-1/2 sm:-translate-x-1/2 z-30 flex items-center gap-2 rounded-xl bg-[#070b16]/92 border-2 pl-2.5 pr-1 py-1 shadow-xl backdrop-blur-md max-w-[62vw] sm:max-w-none"
                            style={{ borderColor: aim.color }}
                        >
                            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: aim.color }} />
                            <span className="text-[11px] sm:text-xs font-black text-white truncate">
                                {aim.icon} {aim.name}
                            </span>
                            <button
                                type="button"
                                onClick={() => cancelAiming()}
                                className="shrink-0 px-2 py-1 rounded-lg bg-[#16203a] hover:bg-slate-700 border border-amber-200/25 text-[11px] font-bold text-slate-200"
                            >
                                ✕ 취소
                            </button>
                        </div>
                    );
                })()}

                <canvas
                    ref={canvasRef}
                    data-bg3-arena="1"
                    onContextMenu={e => e.preventDefault()}
                    onMouseDown={e => {
                        if (e.button === 2 || e.button === 1) {
                            const turning = e.button === 1 && tilted;
                            if (turning) e.preventDefault();
                            else setOverviewMode(false);
                            panDragRef.current = { dragging: true, lastX: e.clientX, lastY: e.clientY, tilt: turning };
                            rightClickStartRef.current = e.button === 2 ? { x: e.clientX, y: e.clientY } : null;
                        }
                    }}
                    onMouseUp={e => {
                        panDragRef.current.dragging = false;
                        // 우클릭을 끌지 않고 떼면 조준 취소 (끌면 기존처럼 화면 이동)
                        const rc = rightClickStartRef.current;
                        rightClickStartRef.current = null;
                        if (e.button === 2 && rc && Math.hypot(e.clientX - rc.x, e.clientY - rc.y) < 6) {
                            cancelAiming();
                        }
                    }}
                    onMouseMove={e => {
                        if (panDragRef.current.dragging && panDragRef.current.tilt) {
                            // 휠 버튼을 누르고 위로 끌면 눕고 아래로 끌면 선다
                            setTiltAngle(tiltRef.current.to + (e.clientY - panDragRef.current.lastY) * 0.003);
                            panDragRef.current.lastY = e.clientY;
                        } else if (panDragRef.current.dragging) {
                            const dx = e.clientX - panDragRef.current.lastX;
                            const dy = e.clientY - panDragRef.current.lastY;
                            panDragRef.current.lastX = e.clientX;
                            panDragRef.current.lastY = e.clientY;
                            const { scale, tilt } = getTransform();
                            cameraTargetRef.current.x = Math.max(120, Math.min(arenaW - 120, cameraTargetRef.current.x - dx / scale));
                            cameraTargetRef.current.y = Math.max(120, Math.min(arenaH - 120, cameraTargetRef.current.y - dy / (scale * tilt)));
                            cameraRef.current.x = cameraTargetRef.current.x;
                            cameraRef.current.y = cameraTargetRef.current.y;
                        }
                        const wPt = screenToWorld(e.clientX, e.clientY);
                        hoverWorldRef.current = wPt;
                        if (wPt) {
                            const overEnemy = unitsRef.current.some(
                                u => u.team === 'enemy' && u.hp > 0 && distPx(wPt.x, wPt.y, u.x, u.y) <= u.radius + 18
                            );
                            if (overEnemy !== hoveringEnemy) setHoveringEnemy(overEnemy);
                            const cur = unitsRef.current.find(u => u.id === activeUnitId && u.hp > 0);
                            const pv = cur && cur.team === 'ally' && !isBusy && !battleEnded ? buildAimPreview(wPt, cur) : null;
                            // 이동 모드의 빈 바닥은 '최대 지점까지 이동'이 되므로 금지 표시는 실제로 못 누를 때만
                            const invalid = Boolean(pv && !pv.valid && (pv.kind !== 'none' || actionMode !== 'move'));
                            if (invalid !== hoverInvalid) setHoverInvalid(invalid);
                        }
                    }}
                    onMouseLeave={() => {
                        panDragRef.current.dragging = false;
                        rightClickStartRef.current = null;
                        hoverWorldRef.current = null;
                        if (hoveringEnemy) setHoveringEnemy(false);
                        if (hoverInvalid) setHoverInvalid(false);
                    }}
                    onTouchStart={e => {
                        const tg = touchGestureRef.current;
                        if (e.touches.length === 2) {
                            const t0 = e.touches[0];
                            const t1 = e.touches[1];
                            const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
                            tg.mode = 'pinch';
                            tg.pinchStartDist = Math.max(10, dist);
                            tg.pinchStartZoom = overviewMode ? 1.0 : zoom;
                            tg.lastX = (t0.clientX + t1.clientX) / 2;
                            tg.lastY = (t0.clientY + t1.clientY) / 2;
                            tg.moved = true;
                            hoverWorldRef.current = null;
                            setOverviewMode(false);
                        } else if (e.touches.length === 1) {
                            const t = e.touches[0];
                            tg.startX = t.clientX;
                            tg.startY = t.clientY;
                            tg.lastX = t.clientX;
                            tg.lastY = t.clientY;
                            tg.moved = false;
                            // 모바일 스킬/공격/아이템/밀치기/도약 조준 모드:
                            // 터치하는 즉시 PC와 동일한 스킬 범위(광역 원/사거리/타겟 강조)를 실시간 표시하고,
                            // 드래그로 위치를 조정한 뒤 터치를 떼면 해당 위치에 즉시 발동!
                            if (actionMode !== 'move' && isPlayerTurn && !isBusy && !battleEnded) {
                                tg.mode = 'aim';
                                const wPt = screenToWorld(t.clientX, t.clientY);
                                hoverWorldRef.current = wPt;
                            } else {
                                tg.mode = 'pan';
                            }
                        }
                    }}
                    onTouchMove={e => {
                        const tg = touchGestureRef.current;
                        if (e.touches.length === 2 && tg.mode === 'pinch') {
                            const t0 = e.touches[0];
                            const t1 = e.touches[1];
                            const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
                            const ratio = dist / Math.max(10, tg.pinchStartDist);
                            const nextZoom = Math.max(tilted ? 0.9 : 0.5, Math.min(7, +(tg.pinchStartZoom * ratio).toFixed(2)));
                            setZoom(nextZoom);

                            const midX = (t0.clientX + t1.clientX) / 2;
                            const midY = (t0.clientY + t1.clientY) / 2;
                            const dx = midX - tg.lastX;
                            const dy = midY - tg.lastY;
                            tg.lastX = midX;
                            tg.lastY = midY;
                            const { scale, tilt } = getTransform();
                            cameraTargetRef.current.x = Math.max(120, Math.min(arenaW - 120, cameraTargetRef.current.x - dx / scale));
                            cameraTargetRef.current.y = Math.max(120, Math.min(arenaH - 120, cameraTargetRef.current.y - dy / (scale * tilt)));
                            cameraRef.current.x = cameraTargetRef.current.x;
                            cameraRef.current.y = cameraTargetRef.current.y;
                        } else if (e.touches.length === 1 && tg.mode === 'aim') {
                            const t = e.touches[0];
                            tg.lastX = t.clientX;
                            tg.lastY = t.clientY;
                            const wPt = screenToWorld(t.clientX, t.clientY);
                            hoverWorldRef.current = wPt;
                        } else if (e.touches.length === 1 && tg.mode === 'pan') {
                            const t = e.touches[0];
                            const totalMove = Math.hypot(t.clientX - tg.startX, t.clientY - tg.startY);
                            if (totalMove > 12) {
                                tg.moved = true;
                                setOverviewMode(false);
                                const dx = t.clientX - tg.lastX;
                                const dy = t.clientY - tg.lastY;
                                const { scale, tilt } = getTransform();
                                cameraTargetRef.current.x = Math.max(120, Math.min(arenaW - 120, cameraTargetRef.current.x - dx / scale));
                                cameraTargetRef.current.y = Math.max(120, Math.min(arenaH - 120, cameraTargetRef.current.y - dy / (scale * tilt)));
                                cameraRef.current.x = cameraTargetRef.current.x;
                                cameraRef.current.y = cameraTargetRef.current.y;
                            }
                            tg.lastX = t.clientX;
                            tg.lastY = t.clientY;
                        }
                    }}
                    onTouchEnd={e => {
                        const tg = touchGestureRef.current;
                        if (tg.mode === 'aim' && e.touches.length === 0) {
                            const aimedPt = hoverWorldRef.current || screenToWorld(tg.lastX, tg.lastY);
                            tg.moved = true; // 브라우저 합성 onClick 중복 실행 방지
                            tg.mode = 'none';
                            hoverWorldRef.current = null;
                            if (aimedPt) {
                                void handleCanvasWorldClick(aimedPt);
                            }
                            window.setTimeout(() => {
                                touchGestureRef.current.moved = false;
                            }, 280);
                            return;
                        }
                        window.setTimeout(() => {
                            touchGestureRef.current.mode = 'none';
                            touchGestureRef.current.moved = false;
                        }, 60);
                    }}
                    onClick={e => {
                        if (touchGestureRef.current.moved) return;
                        handleCanvasClick(e);
                    }}
                    onWheel={e => {
                        setOverviewMode(false);
                        setZoom(z => Math.max(tilted ? 0.9 : 0.5, Math.min(7, +(z + (e.deltaY < 0 ? 0.22 : -0.22)).toFixed(2))));
                    }}
                    style={{
                        cursor: hoverInvalid
                            ? 'not-allowed'
                            : actionMode === 'skill' || actionMode === 'item' || actionMode === 'shove'
                                ? CURSOR_SKILL_TARGET
                                : actionMode === 'attack' || (actionMode === 'move' && hoveringEnemy)
                                    ? CURSOR_ATTACK_SWORD
                                    : 'pointer'
                    }}
                    className="block w-full h-full touch-none"
                />

                {/* [Item #4 & #7 + 모바일 최적화] 좌측 하단 현재 턴 캐릭터 스탯 · 버프 패널 (모바일 기본 접힘, 탭으로 토글!) */}
                {activeUnit && !statsPanelOpen && (
                    <button
                        type="button"
                        onClick={() => setStatsPanelOpen(true)}
                        className="bg3m absolute bottom-[calc(var(--hud-bottom,0px)+6px)] left-2.5 z-20 flex items-center gap-1.5 rounded-xl bg-[#070b16]/90 border border-amber-200/15 px-2.5 py-1.5 shadow-xl backdrop-blur-md text-[11px] font-bold text-slate-100 hover:border-amber-400/70"
                    >
                        {activeUnit.visualUrl && (
                            <img
                                src={activeUnit.visualUrl}
                                alt={activeUnit.name}
                                className="w-5 h-5 rounded-full object-cover object-top border border-amber-400/70"
                            />
                        )}
                        <span>스탯</span>
                        {(activeUnit.maxBreakGauge || 0) > 0 && (
                            <span className="text-amber-300 font-mono">
                                ⚡{activeUnit.breakGauge ?? activeUnit.maxBreakGauge}/{activeUnit.maxBreakGauge}
                            </span>
                        )}
                        {(activeUnit.activeBuffs?.length || 0) > 0 && (
                            <span className="text-yellow-300 font-mono">✨{activeUnit.activeBuffs.length}</span>
                        )}
                        <span className="text-slate-400 text-[10px]">▲</span>
                    </button>
                )}
                {activeUnit && statsPanelOpen && (
                    <div data-stat-panel className="bg3-panel absolute bottom-[calc(var(--hud-bottom,0px)+4px)] left-2 z-30 w-[290px] sm:w-[320px] max-w-[88vw] max-h-[calc(100%-var(--hud-top,0px)-var(--hud-bottom,0px)-12px)] overflow-y-auto custom-scrollbar p-1 space-y-2.5 text-slate-100">
                        {/* 캐릭터 헤더 (상단 고정 + 명확한 접기 버튼!) */}
                        <div className="sticky -top-1 pt-1.5 pb-1 bg-[#0a1120] flex items-start justify-between gap-2 z-10">
                            <div className="flex items-center gap-2 min-w-0">
                                <div className="relative w-7 h-7 shrink-0 m-2 scale-[1.35]">
                                    {activeUnit.visualUrl ? (
                                        <img src={activeUnit.visualUrl} alt={activeUnit.name} className="w-7 h-7 rounded-full object-cover object-top" />
                                    ) : (
                                        <div className="w-7 h-7 rounded-full bg-[#16203a] flex items-center justify-center text-xs font-black text-amber-300">{activeUnit.name.slice(0, 1)}</div>
                                    )}
                                    <Bg3PortraitRing />
                                </div>
                                <div className="min-w-0">
                                    <div className="bg3-title text-base font-black leading-tight truncate">{activeUnit.name}</div>
                                    <div className="text-[10px] text-slate-400 truncate">Lv.{activeUnit.level} · {activeUnit.jobLabel}</div>
                                    {(() => {
                                        const src = activeUnit.sourceEntity as any;
                                        const tierOrder = [
                                            ClassTier.NONE,
                                            ClassTier.F,
                                            ClassTier.FIRST,
                                            ClassTier.SECOND,
                                            ClassTier.LAST,
                                            ClassTier.FINAL
                                        ];
                                        const currentTier: string = src?.classTier || ClassTier.NONE;
                                        const potentialTier: string | undefined = src?.liberationPotential;
                                        const unitSkills: Skill[] = Array.isArray(src?.skills) ? src.skills : [];
                                        let highestTierIdx = Math.max(0, tierOrder.indexOf(currentTier as ClassTier));
                                        unitSkills.forEach(sk => {
                                            const idx = tierOrder.indexOf(sk.tier);
                                            if (idx > highestTierIdx) {
                                                highestTierIdx = idx;
                                            }
                                        });
                                        const actualClassName =
                                            src?.finalClassName ||
                                            src?.lastClassName ||
                                            src?.secondClassName ||
                                            src?.firstClassName ||
                                            null;
                                        const elementLabel = activeUnit.element || src?.shinryokuType || '무속성';
                                        return (
                                            <div className="flex flex-wrap items-center gap-1 mt-0.5">
                                                <span className="bg3-cell text-[10px] font-bold px-1.5 py-0.5 text-indigo-200 break-keep">
                                                    🔓 해방: {currentTier}{potentialTier && potentialTier !== currentTier ? ` (한계 ${potentialTier})` : ''}
                                                </span>
                                                <span className="bg3-cell text-[10px] font-bold px-1.5 py-0.5 text-amber-200">
                                                    👑 클래스명: {actualClassName || '미해방'}
                                                </span>
                                                <span className="bg3-cell text-[10px] font-bold px-1.5 py-0.5 text-cyan-200">
                                                    ✨ 신력: {elementLabel}
                                                </span>
                                            </div>
                                        );
                                    })()}
                                    {activeUnit.mountName && (
                                        <div className="flex items-center gap-1 mt-0.5">
                                            {activeUnit.mountVisualUrl && (
                                                <img
                                                    src={activeUnit.mountVisualUrl}
                                                    alt={activeUnit.mountName}
                                                    className="w-4 h-4 rounded-full object-cover object-top border border-emerald-400/80 shrink-0"
                                                />
                                            )}
                                            <span className="text-[9px] font-bold text-emerald-300 truncate">🐎 {activeUnit.mountName}</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                            <div className="flex flex-col items-end gap-1 shrink-0">
                                <button
                                    type="button"
                                    onClick={() => setStatsPanelOpen(false)}
                                    className="bg3m bg3m-sm text-[11px] font-black text-amber-200 hover:text-white px-2 py-0.5 rounded-lg bg-amber-950/90 hover:bg-amber-800 border border-amber-400/70 shadow"
                                    title="스탯 패널 접기"
                                >
                                    접기 ▼
                                </button>
                                {(activeUnit.maxBreakGauge || 0) > 0 && (
                                    <span className="bg3-cell text-[10px] font-black text-amber-300 px-1.5 py-0.5 whitespace-nowrap">
                                        ⚡ 쉴드 {activeUnit.breakGauge ?? activeUnit.maxBreakGauge}/{activeUnit.maxBreakGauge}
                                    </span>
                                )}
                                {(activeUnit.shieldHp || 0) > 0 && (
                                    <span className="bg3-cell text-[10px] font-bold text-cyan-300 px-1.5 py-0.5 whitespace-nowrap">
                                        🛡️ +{formatCompactKorean(activeUnit.shieldHp)}
                                    </span>
                                )}
                            </div>
                        </div>

                        <div className="bg3-rule" />

                        {/* HP / MP 게이지 + 퍼센트(%) 명시적 표기 */}
                        {(() => {
                            const hpPct = Math.round((activeUnit.hp / Math.max(1, activeUnit.maxHp)) * 100);
                            const mpPct = Math.round((activeUnit.mp / Math.max(1, activeUnit.maxMp)) * 100);
                            return (
                                <div className="space-y-1.5 text-[11px] font-mono">
                                    <div>
                                        <div className="flex justify-between text-emerald-300 font-bold mb-0.5">
                                            <span>HP {formatCompactKorean(activeUnit.hp)} / {formatCompactKorean(activeUnit.maxHp)}</span>
                                            <span>{hpPct}%</span>
                                        </div>
                                        <div className="bg3-groove">
                                            <div className="bg-gradient-to-b from-emerald-300 via-emerald-500 to-emerald-800 transition-all" style={{ width: `${Math.min(100, hpPct)}%` }} />
                                        </div>
                                    </div>
                                    {activeUnit.team === 'ally' && activeUnit.maxMp > 0 && (
                                        <div>
                                            <div className="flex justify-between text-sky-300 font-bold mb-0.5">
                                                <span>MP {formatCompactKorean(activeUnit.mp)} / {formatCompactKorean(activeUnit.maxMp)}</span>
                                                <span>{mpPct}%</span>
                                            </div>
                                            <div className="bg3-groove">
                                                <div className="bg-gradient-to-b from-sky-300 via-sky-500 to-blue-800 transition-all" style={{ width: `${Math.min(100, mpPct)}%` }} />
                                            </div>
                                        </div>
                                    )}
                                </div>
                            );
                        })()}

                        {/* 전체 능력치 + 파생 전투 스탯 그리드 (정규 calculateFinalStats + calculateDerivedStats 실시간 반영!) */}
                        {(() => {
                            const snap = getBg3UnitDetailedStats(activeUnit);
                            const fStats = snap?.finalStats;
                            const diffs = snap?.statDiffs;
                            const derived = snap?.derived;
                            const rows = [
                                { label: 'STR', val: fStats?.str ?? activeUnit.str, diff: diffs?.str ?? 0, color: 'text-rose-300' },
                                { label: 'INT', val: fStats?.int ?? activeUnit.int, diff: diffs?.int ?? 0, color: 'text-sky-300' },
                                { label: 'AGI', val: fStats?.agi ?? activeUnit.agi, diff: diffs?.agi ?? 0, color: 'text-emerald-300' },
                                { label: 'WIS', val: fStats?.wis ?? activeUnit.wis, diff: diffs?.wis ?? 0, color: 'text-indigo-300' },
                                { label: 'DEF', val: fStats?.def ?? activeUnit.def, diff: diffs?.def ?? 0, color: 'text-amber-300' },
                                { label: 'CTRL', val: fStats?.ctrl ?? activeUnit.ctrl, diff: diffs?.ctrl ?? 0, color: 'text-purple-300' }
                            ];
                            return (
                                <div className="space-y-1.5">
                                    <div className="grid grid-cols-3 gap-1.5 text-sm font-mono">
                                        {rows.map(r => (
                                            <div key={r.label} className="bg3-cell px-1.5 py-1 flex flex-col items-center">
                                                <span className="text-[10px] tracking-widest text-[#c9a868] font-bold">{r.label}</span>
                                                <span className={`font-black leading-tight ${r.diff > 0 ? 'text-amber-300' : r.diff < 0 ? 'text-rose-400' : r.color}`}>
                                                    {formatCompactKorean(Math.round(r.val))}
                                                    {r.diff !== 0 && (
                                                        <span className={`text-[8px] ml-0.5 ${r.diff > 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                                                            ({r.diff > 0 ? `+${formatCompactKorean(r.diff)}` : formatCompactKorean(r.diff)})
                                                        </span>
                                                    )}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                    {derived && (
                                        <div className="bg3-cell grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] tabular-nums px-2 py-1.5 [&>div]:flex [&>div]:justify-between">
                                            <div><span className="text-[#b8a27a]">물공</span> <span className="text-rose-200 font-bold">{formatCompactKorean(Math.round((derived as any).pAtk ?? (derived as any).physAtk ?? 0))}</span></div>
                                            <div><span className="text-[#b8a27a]">마공</span> <span className="text-sky-200 font-bold">{formatCompactKorean(Math.round((derived as any).mAtk ?? (derived as any).magAtk ?? 0))}</span></div>
                                            <div><span className="text-[#b8a27a]">물방</span> <span className="text-amber-200 font-bold">{formatCompactKorean(Math.round((derived as any).pDef ?? (derived as any).physDef ?? 0))}</span></div>
                                            <div><span className="text-[#b8a27a]">마방</span> <span className="text-indigo-200 font-bold">{formatCompactKorean(Math.round((derived as any).mDef ?? (derived as any).magDef ?? 0))}</span></div>
                                            <div><span className="text-[#b8a27a]">치명</span> <span className="text-yellow-300 font-bold">{Math.round(derived.critChance || 0)}%</span></div>
                                            <div><span className="text-[#b8a27a]">명중</span> <span className="text-emerald-300 font-bold">{Math.round(derived.accuracy || 0)}</span></div>
                                            <div><span className="text-[#b8a27a]">회피</span> <span className="text-cyan-300 font-bold">{Math.round(derived.evasion || 0)}</span></div>
                                        </div>
                                    )}
                                </div>
                            );
                        })()}

                        {/* 별도 버프 & 상태이상 영역 (CombatInterface 스타일 스킬 아이콘 + 마우스 호버 툴팁!) */}
                        <div className="pt-0.5">
                            <div className="text-[11px] font-bold text-[#d8bd84] mb-1 flex items-center justify-between">
                                <span>적용 중인 버프 / 상태이상</span>
                                {activeUnit.buffAtkMult > 1 && (
                                    <span className="text-amber-300 font-mono">공격 배율 ×{activeUnit.buffAtkMult.toFixed(2)}</span>
                                )}
                            </div>
                            {(activeUnit.activeBuffs || []).length === 0 && (activeUnit.activeStatuses || []).length === 0 ? (
                                <div className="bg3-cell text-[11px] text-slate-400 text-center py-1.5">적용 중인 버프 없음</div>
                            ) : (
                                <div className="flex items-center gap-1.5 flex-wrap">
                                    {(activeUnit.activeBuffs || []).map(b => {
                                        const regImg = getRegisteredSkillImage(b.name) || b.imageUrl;
                                        const IconComp = getSkillIconComponent(b.icon || 'Sparkles');
                                        return (
                                            <div key={b.name} className="relative group">
                                                <div
                                                    className="bg3-cell w-9 h-9 overflow-hidden flex items-center justify-center shadow-md cursor-help"
                                                    style={{ boxShadow: `0 0 8px ${b.color || '#fbbf24'}55` }}
                                                >
                                                    {regImg ? (
                                                        <img src={regImg} alt={b.name} className="w-full h-full object-cover" />
                                                    ) : (
                                                        <IconComp size={15} className="text-amber-300" />
                                                    )}
                                                    <span className="absolute -bottom-1 -right-1 px-1 rounded bg-[#070b16] border border-amber-400 text-[8px] font-black text-amber-300 leading-tight">
                                                        {b.turns}T
                                                    </span>
                                                </div>
                                                {/* 마우스 호버 상세 버프 효과 툴팁 */}
                                                <div className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute bottom-full left-0 mb-2 w-52 p-2 rounded-xl bg-[#070b16]/98 border border-amber-400/70 shadow-2xl z-50 text-[10px]">
                                                    <div className="flex items-center justify-between gap-1 font-black text-amber-300 mb-0.5">
                                                        <span className="truncate">{b.name}</span>
                                                        <span className="text-emerald-300 shrink-0">{b.turns}턴 남음</span>
                                                    </div>
                                                    <div className="text-slate-200 leading-snug">
                                                        {b.effectSummary || `공격 배율 ×${(b.atkMult || 1).toFixed(2)}`}
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                    {(activeUnit.activeStatuses || []).map(s => (
                                        <div key={s.name} className="relative group">
                                            <div className="bg3-cell w-9 h-9 flex items-center justify-center text-[10px] font-black text-rose-200 cursor-help">
                                                {s.name.slice(0, 2)}
                                                <span className="absolute -bottom-1 -right-1 px-1 rounded bg-[#070b16] border border-rose-400 text-[8px] font-black text-rose-300 leading-tight">
                                                    {s.turns}T
                                                </span>
                                            </div>
                                            <div className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute bottom-full left-0 mb-2 w-44 p-2 rounded-xl bg-[#070b16]/98 border border-rose-500/70 shadow-2xl z-50 text-[10px]">
                                                <div className="font-black text-rose-300">{s.name} ({s.turns}턴 남음)</div>
                                                <div className="text-slate-300">
                                                    {s.kind === 'dot' ? '매 라운드 지속 피해' : s.kind === 'cc' ? '행동 불가 (CC)' : '능력치 약화 디버프'}
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                        <button
                            type="button"
                            onClick={() => setStatsPanelOpen(false)}
                            className="bg3m w-full text-xs font-black text-amber-200"
                        >
                            ▼ 스탯 창 접기
                        </button>
                    </div>
                )}

                {/* 접이식 상세 전투 로그 드로어 (우측 슬라이드 / 모바일 하단 시트) */}
                {showLogDrawer && (
                    <div className="absolute top-[calc(var(--hud-top,0px)+4px)] right-2 bottom-[calc(var(--hud-bottom,0px)+4px)] w-72 sm:w-80 max-w-[90vw] z-30 rounded-2xl bg-[#070b16]/92 border border-indigo-500/50 backdrop-blur-md shadow-2xl flex flex-col overflow-hidden">
                        <div className="px-3 py-2 border-b border-white/10 flex items-center justify-between">
                            <span className="text-xs font-black text-indigo-300">📜 전술 전투 상세 로그</span>
                            <button
                                type="button"
                                onClick={() => setShowLogDrawer(false)}
                                className="text-slate-400 hover:text-white p-1"
                            >
                                <X size={14} />
                            </button>
                        </div>
                        <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5 text-[11px] leading-relaxed">
                            {combatLogs.map(log => (
                                <div
                                    key={log.id}
                                    className={`px-2 py-1 rounded-lg border ${
                                        log.tone === 'dmg'
                                            ? 'bg-rose-950/35 border-rose-800/50 text-rose-200'
                                            : log.tone === 'heal'
                                            ? 'bg-emerald-950/35 border-emerald-800/50 text-emerald-200'
                                            : log.tone === 'warn'
                                            ? 'bg-amber-950/35 border-amber-800/50 text-amber-200'
                                            : 'bg-[#0c1324]/70 border-white/10 text-slate-300'
                                    }`}
                                >
                                    <span className="text-[9px] font-mono text-slate-500 mr-1.5">[R{log.round}]</span>
                                    {log.text}
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* 광활한 전장 클릭 이동 미니맵 (우측 하단) */}
                <div
                    className="hidden sm:block absolute bottom-[calc(var(--hud-bottom,0px)+6px)] right-3 z-20 rounded-xl bg-[#070b16]/85 border border-amber-200/15 p-1.5 shadow-xl backdrop-blur-sm"
                    title="미니맵 클릭으로 카메라 즉시 이동"
                >
                    <div className="flex items-center justify-between text-[9px] text-slate-400 px-1 mb-0.5 font-mono">
                        <span>{resolvedArenaTier === 'war' ? '전쟁 전선' : resolvedArenaTier === 'skirmish' ? '전장' : '보스 결전장'}</span>
                        <span>{Math.round(arenaW / PX_PER_METER)}m×{Math.round(arenaH / PX_PER_METER)}m</span>
                    </div>
                    <div
                        className="relative bg-emerald-950/60 border border-amber-200/15 rounded-md overflow-hidden cursor-pointer"
                        style={{ width: 144, height: Math.round((144 * arenaH) / arenaW) }}
                        onClick={e => {
                            const rect = e.currentTarget.getBoundingClientRect();
                            const rx = (e.clientX - rect.left) / rect.width;
                            const ry = (e.clientY - rect.top) / rect.height;
                            setOverviewMode(false);
                            cameraTargetRef.current = {
                                x: Math.max(120, Math.min(arenaW - 120, rx * arenaW)),
                                y: Math.max(120, Math.min(arenaH - 120, ry * arenaH))
                            };
                        }}
                    >
                        {arena.obstacles.map(o => (
                            <div
                                key={o.id}
                                className={`absolute rounded-full ${
                                    o.kind === 'fort' || o.kind === 'altar'
                                        ? 'bg-amber-400/70'
                                        : o.blocksMovement
                                        ? 'bg-slate-400/60'
                                        : 'bg-emerald-500/40'
                                }`}
                                style={{
                                    left: `${(o.x / arenaW) * 100}%`,
                                    top: `${(o.y / arenaH) * 100}%`,
                                    width: 4,
                                    height: 4,
                                    transform: 'translate(-50%, -50%)'
                                }}
                            />
                        ))}
                        {units
                            .filter(u => u.hp > 0)
                            .map(u => (
                                <div
                                    key={u.id}
                                    className={`absolute rounded-full ${
                                        u.id === activeUnitId
                                            ? 'bg-yellow-300 ring-2 ring-yellow-200 z-10'
                                            : u.team === 'ally'
                                            ? 'bg-sky-400'
                                            : u.isBoss
                                            ? 'bg-rose-500 ring-1 ring-amber-300'
                                            : 'bg-red-400'
                                    }`}
                                    style={{
                                        left: `${(u.x / arenaW) * 100}%`,
                                        top: `${(u.y / arenaH) * 100}%`,
                                        width: u.isBoss || u.id === activeUnitId ? 7 : 5,
                                        height: u.isBoss || u.id === activeUnitId ? 7 : 5,
                                        transform: 'translate(-50%, -50%)'
                                    }}
                                />
                            ))}
                    </div>
                </div>
            </div>

            <div ref={bottomHudRef} className="absolute bottom-0 inset-x-0 z-20 pointer-events-none bg-gradient-to-t from-[#070b16]/95 via-[#070b16]/65 to-transparent pt-2">
            {/* SRPG 숏컷 바 (CombatInterface.tsx와 100% 동일한 CombatQuickSlots + 키보드 단축키!) */}
            {hudUnit && (
                <div className={`px-2 py-0.5 ${isPlayerTurn ? '[&>*]:pointer-events-auto' : 'opacity-50'}`}>
                    <CombatQuickSlots
                        compact
                        currentUnit={(hudUnit.sourceEntity as Character | Companion) || character}
                        player={character}
                        availableSkillList={hudUnit.skills}
                        shortcuts={activeShortcuts}
                        combatKeybinds={combatKeybinds}
                        isPlayerOrManualCompanionTurn={Boolean(isPlayerTurn && !isBusy)}
                        isPlayerUnit={Boolean(hudUnit.isPlayer)}
                        isAutoBattle={autoBattle}
                        isLoading={isBusy}
                        formatKeyDisplay={formatKeyDisplay}
                        onTriggerSlot={handleTriggerShortcutSlot}
                        onOpenKeybindModal={() => setShowKeybindModal(true)}
                    />
                </div>
            )}

            {/* 하단 BG3 액션 핫바 */}
            <div className="relative [&>*]:pointer-events-auto [text-shadow:0_1px_3px_#000] px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                {/* 좌측: 활성 유닛 & BG3 행동 경제 리소스 */}
                {hudUnit ? (
                    <div className="flex items-center gap-2.5 max-sm:flex-wrap max-sm:gap-1">
                        <div className="sm:min-h-[56px]">
                            <div className="flex items-center gap-1.5">
                                <span className="text-xs font-black text-white">{hudUnit.name}</span>
                                <span className="text-[10px] text-slate-400">{hudUnit.jobLabel}</span>
                            </div>
                            <div className="flex items-center gap-2 text-[10px] font-mono mt-0.5 whitespace-nowrap">
                                <span className="text-emerald-400">HP {formatCompactKorean(hudUnit.hp)}/{formatCompactKorean(hudUnit.maxHp)}</span>
                                <span className="text-sky-400">MP {formatCompactKorean(hudUnit.mp)}/{formatCompactKorean(hudUnit.maxMp)}</span>
                                {(hudUnit.shieldHp || 0) > 0 && (
                                    <span className="text-cyan-300 font-bold bg-cyan-950/70 px-1.5 py-0.2 rounded border border-cyan-500/50">
                                        🛡️ +{formatCompactKorean(hudUnit.shieldHp)}
                                    </span>
                                )}
                            </div>
                            {/* 적용 중인 버프 & 상태이상: 모바일에서도 한 줄 요약 + 클릭 펼치기/접기로 깔끔하게! */}
                            {((hudUnit.activeBuffs || []).length > 0 || (hudUnit.activeStatuses || []).length > 0) && (
                                <div className="mt-1">
                                    <div className="flex items-center gap-1 flex-wrap">
                                        <button
                                            type="button"
                                            onClick={() => setBottomBuffsOpen(v => !v)}
                                            className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-md bg-amber-950/85 hover:bg-amber-900/90 border border-amber-400/60 text-amber-200 transition-colors"
                                        >
                                            <span>✨ 버프 {(hudUnit.activeBuffs || []).length}</span>
                                            {(hudUnit.activeStatuses || []).length > 0 && (
                                                <span className="text-rose-300">· ⚠️{(hudUnit.activeStatuses || []).length}</span>
                                            )}
                                            <span className="text-[9px] text-amber-300/90">{bottomBuffsOpen ? '접기 ▲' : '보기 ▼'}</span>
                                        </button>
                                        {!bottomBuffsOpen && (hudUnit.activeBuffs || []).slice(0, 2).map(b => (
                                            <span
                                                key={b.name}
                                                className="hidden sm:inline-block text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-950/60 border border-amber-400/40 text-amber-200 truncate max-w-[140px]"
                                            >
                                                {b.name} ({b.turns}T)
                                            </span>
                                        ))}
                                    </div>
                                    {bottomBuffsOpen && (
                                        <div className="flex items-center gap-1 mt-1 flex-wrap max-h-24 overflow-y-auto pr-1">
                                            {(hudUnit.activeBuffs || []).map(b => (
                                                <span key={b.name} className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-950/75 border border-amber-400/50 text-amber-200">
                                                    ✨ {b.name} · {b.turns}T
                                                </span>
                                            ))}
                                            {(hudUnit.activeStatuses || []).map(s => (
                                                <span key={s.name} className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-rose-950/75 border border-rose-400/50 text-rose-200">
                                                    ⚠️ {s.name} · {s.turns}T
                                                </span>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                        <div className="flex items-center gap-1 text-[10px] font-bold flex-wrap shrink-0">
                            <span
                                className="px-1.5 py-0.5 rounded bg-sky-500/20 border border-sky-400/50 text-sky-300"
                                title={`AGI ${formatCompactKorean(hudUnit.agi)} 기반 1턴 이동 거리: 최대 ${hudUnit.moveMeters.toFixed(1)}m`}
                            >
                                🔵 {hudUnit.remainingMeters.toFixed(1)}m
                            </span>
                        </div>
                    </div>
                ) : (
                    <div className="text-xs text-slate-400">전투 진행 중...</div>
                )}

                {/* 중앙: BG3 핵심 전투 커맨드 (이동 · 전체 스킬창 · 방어 · 아이템) */}
                <div className="grid grid-cols-3 gap-1.5 w-full sm:w-auto sm:flex sm:items-center sm:flex-wrap [&>button]:justify-center [&>button]:whitespace-nowrap max-sm:[&>button]:px-1 max-sm:[&>button]:text-[11px]">
                    <button
                        type="button"
                        data-on={actionMode === 'move'}
                        disabled={!isPlayerTurn || isBusy}
                        onClick={() => {
                            setActionMode('move');
                            setSelectedSkill(null);
                        }}
                        className={`bg3m px-3 py-1.5 rounded-xl text-[13px] font-bold border flex items-center gap-1 ${
                            actionMode === 'move' ? 'bg-gradient-to-b from-amber-200 to-amber-400 text-slate-950 border-amber-100 shadow-[0_0_14px_rgba(251,191,36,.3)]' : 'bg-[#0f1830] border-amber-200/15 text-sky-200 hover:border-amber-300/50'
                        }`}
                    >
                        <Footprints size={15} /> 이동
                    </button>

                    {/* CombatInterface와 동일한 전체 스킬창 열기! */}
                    <button
                        type="button"
                        disabled={!isPlayerTurn || isBusy || !activeUnit?.hasAction}
                        data-on={actionMode === 'skill' || actionMode === 'attack'}
                        onClick={() => setShowSkillBook(true)}
                        className="bg3m px-3 py-1.5 rounded-xl text-[13px] font-black bg-gradient-to-b from-indigo-500 to-indigo-700 hover:from-indigo-400 hover:to-indigo-600 border border-amber-200/40 text-white shadow-[0_0_12px_rgba(99,102,241,.35)] flex items-center gap-1 disabled:opacity-40"
                    >
                        <BookOpen size={15} /> 스킬
                    </button>

                    {/* 방어 / 아이템 */}
                    <button
                        type="button"
                        disabled={!isPlayerTurn || isBusy || !activeUnit?.hasAction}
                        onClick={handleDefendStance}
                        className="bg3m px-2.5 py-1.5 rounded-xl text-[13px] font-bold bg-[#0f1830] border border-amber-200/15 text-cyan-300 hover:border-cyan-300/60 flex items-center gap-1 disabled:opacity-40"
                    >
                        <Shield size={15} /> 방어
                    </button>
                    <button
                        type="button"
                        disabled={!isPlayerTurn || isBusy || !activeUnit?.hasAction || !activeUnit?.hasBonusAction}
                        onClick={() => setShowItemModal(true)}
                        className="bg3m px-2.5 py-1.5 rounded-xl text-[13px] font-bold bg-[#0f1830] border border-amber-200/15 text-amber-200 hover:border-amber-300/60 flex items-center gap-1 disabled:opacity-40"
                    >
                        🎒 아이템
                    </button>
                    {canFlee && onRetreat && (() => {
                        const inEscapeZone = Boolean(activeUnit && activeUnit.y >= arenaH - 142);
                        const aliveEnemiesForFlee = units.filter(u => u.team === 'enemy' && u.hp > 0);
                        const avgEnemyAgi =
                            aliveEnemiesForFlee.length > 0
                                ? aliveEnemiesForFlee.reduce((s, e) => s + (e.agi || 20), 0) / aliveEnemiesForFlee.length
                                : 20;
                        const fleeChance = Math.round(
                            Math.max(15, Math.min(90, 50 + ((activeUnit?.agi || 20) - avgEnemyAgi) * 0.5))
                        );
                        return (
                            <button
                                type="button"
                                disabled={!isPlayerTurn || isBusy || !inEscapeZone || !activeUnit?.hasAction}
                                onClick={() => {
                                    if (!activeUnit || !inEscapeZone || !activeUnit.hasAction) return;
                                    const roll = Math.random() * 100;
                                    if (roll < fleeChance) {
                                        pushCombatLog(`🏃 ${activeUnit.name} 도주 성공! (성공률 ${fleeChance}%)`, 'heal', roundNum);
                                        handleLiveRetreat();
                                    } else {
                                        addFloatText(activeUnit.x, activeUnit.y - 30, `❌ 도주 실패! (${fleeChance}%)`, '#f43f5e', 1.15);
                                        const failMsg = `❌ ${activeUnit.name}이(가) 도주에 실패하여 주행동을 소모했습니다! (성공률 ${fleeChance}%)`;
                                        setBannerMsg(failMsg);
                                        pushCombatLog(failMsg, 'warn', roundNum);
                                        setUnits(prev =>
                                            prev.map(u => (u.id === activeUnit.id ? { ...u, hasAction: false, remainingMeters: 0 } : u))
                                        );
                                    }
                                }}
                                title={
                                    inEscapeZone
                                        ? `도망 구역에 도달했습니다! (AGI 기반 도주 성공률 ${fleeChance}%)`
                                        : '전장 하단의 초록색 [도망 구역] 안으로 이동하면 활성화됩니다.'
                                }
                                className={`bg3m px-2.5 py-1.5 rounded-lg text-[13px] font-black border flex items-center gap-1 transition-all disabled:opacity-50 disabled:cursor-not-allowed ${
                                    inEscapeZone
                                        ? 'bg-emerald-600 hover:bg-emerald-500 border-emerald-300 text-white shadow-lg shadow-emerald-900/50 animate-pulse'
                                        : 'bg-[#0c1324] border-amber-200/15 text-slate-500 opacity-50 cursor-not-allowed'
                                }`}
                            >
                                🏃 도망 {inEscapeZone ? `(${fleeChance}%)` : ''}
                            </button>
                        );
                    })()}
                    <button
                        type="button"
                        disabled={!isPlayerTurn || isBusy}
                        data-tone="red"
                        onClick={advanceTurn}
                        className="bg3m sm:hidden py-1.5 rounded-xl font-black bg-gradient-to-b from-rose-500 to-rose-700 text-white border border-rose-300/60 flex items-center gap-1 disabled:opacity-40"
                    >
                        <RotateCcw size={15} /> 턴 종료
                    </button>
                </div>

                {/* 우측: 턴 종료 */}
                <button
                    type="button"
                    disabled={!isPlayerTurn || isBusy}
                    data-tone="red"
                    onClick={advanceTurn}
                    className="bg3m max-sm:hidden px-4 py-1.5 rounded-xl text-[13px] font-black bg-gradient-to-b from-rose-500 to-rose-700 hover:from-rose-400 hover:to-rose-600 text-white border border-rose-300/60 shadow-[0_0_14px_rgba(225,29,72,.35)] flex items-center gap-1.5 disabled:opacity-40"
                >
                    <RotateCcw size={15} /> 턴 종료
                </button>
            </div>

            </div>

            {/* 전체 스킬창 모달 (CombatInterface.tsx의 SkillSelector 100% 연동) */}
            {showSkillBook && activeUnit && (
                <div className="game-overlay fixed inset-0 z-[320] flex items-center justify-center bg-black/75 backdrop-blur-sm p-3">
                    <div className="w-full max-w-3xl max-h-[85vh] overflow-y-auto rounded-2xl border border-indigo-500/60 bg-[#070b16] shadow-[0_0_50px_rgba(251,191,36,.12),0_30px_80px_rgba(0,0,0,.7)]">
                        <SkillSelector
                            skills={activeUnit.skills}
                            currentTier={character.classTier || ClassTier.FIRST}
                            player={character}
                            onSelect={(skill: Skill) => {
                                setSelectedSkill(skill);
                                setActionMode('skill');
                                setShowSkillBook(false);
                                setBannerMsg(`${skill.name}: 쓸 곳을 고르세요.`);
                            }}
                            onClose={() => setShowSkillBook(false)}
                        />
                    </div>
                </div>
            )}

            {/* 실제 인벤토리 소모품 사용 모달 (ItemSelectionModal 연동) */}
            {showItemModal && (
                <div className="game-overlay fixed inset-0 z-[325] flex items-center justify-center bg-black/75 backdrop-blur-sm p-3">
                    <ItemSelectionModal
                        items={(character.inventory || []).filter(it => it && (it.type === 'Consumable' || /포션|물약|영약|해독|부활|회복|포획|그물/.test(it.name || '')))}
                        onSelect={(item: any, quantity: number = 1) => {
                            const txt = `${item?.name || ''} ${item?.description || ''} ${item?.effect || ''}`.toLowerCase();
                            const isEnemyTarget = /포획|그물|폭탄|독병|수류탄|투척/.test(txt);
                            const isRevive = /부활|소생|불사/.test(txt);
                            const rangeMeters = isEnemyTarget ? 8.5 : 6.5;
                            setShowItemModal(false);
                            setPendingItemUse({ item, quantity, rangeMeters, isEnemyTarget, isRevive });
                            setActionMode('item');
                            setSelectedSkill(null);
                            setBannerMsg(
                                isEnemyTarget
                                    ? `🎒 [${item.name}] 사거리 ${rangeMeters}m 내의 적군을 클릭하세요!`
                                    : isRevive
                                        ? `🎒 [${item.name}] 사거리 ${rangeMeters}m 내의 전투불능 동료 무덤을 클릭하세요!`
                                        : `🎒 [${item.name}] 사거리 ${rangeMeters}m 내의 아군(또는 본인)을 클릭하세요!`
                            );
                        }}
                        onClose={() => setShowItemModal(false)}
                        partyMembers={units.filter(u => u.team === 'ally').map(u => ({ name: u.name, hp: u.hp, maxHp: u.maxHp }))}
                        enemies={units.filter(u => u.team === 'enemy' && u.hp > 0).map(u => ({ name: u.name, hp: u.hp, maxHp: u.maxHp }))}
                    />
                </div>
            )}

            {/* 단축키 설정 모달 */}
            <CombatShortcutKeybindModal
                isOpen={showKeybindModal}
                onClose={() => setShowKeybindModal(false)}
                currentKeybinds={combatKeybinds}
                onSaveKeybinds={next => setCombatKeybinds(next)}
                unitName={activeUnit?.name || character.name}
                shortcuts={activeShortcuts}
            />

        </div>
    );
};

export default Bg3ArenaCanvas;
