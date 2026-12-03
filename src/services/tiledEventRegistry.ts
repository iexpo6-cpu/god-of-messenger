/**
 * Tiled 맵 오브젝트의 eventId 속성과 연결되는 코드 이벤트 목록.
 * Tiled에는 위치·간단한 값만 두고, 조건 분기·보상·전투 같은 로직은 여기에 함수로 작성한다.
 *
 * 예) Tiled에서 npc 오브젝트에 eventId = "sample_shrine_blessing" 을 적으면
 *     그 NPC와 대화할 때 아래 함수가 실행된다.
 */
import { Character } from '../types';
import { TiledMapObject } from './tiledMapLoader';

export interface TiledEventContext {
    character: Character;
    mapId: string;
    object: TiledMapObject;
    /** 대사 창을 띄운다. 여러 줄은 배열로 */
    say: (lines: string | string[], speaker?: string) => void;
    /** 캐릭터 정보를 저장한다 (로그 메시지 필수) */
    updateCharacter: (next: Character, log: string) => void;
    /** 기존 게임 액션(onAction)으로 보낸다. 예: "[전투 돌입] ..." */
    sendAction?: (action: string) => void;
    /** 다른 Tiled 맵으로 이동 */
    warp: (mapId: string, spawn?: string) => void;
}

export type TiledEventHandler = (ctx: TiledEventContext) => void;

export const TILED_EVENTS: Record<string, TiledEventHandler> = {
    sample_shrine_blessing: ({ character, say, object }) => {
        const lines = [
            String(object.props.dialog || '바람의 신께서 그대를 지켜보고 계십니다.'),
            `${character.name}님, 이 신전은 Tiled로 그린 두 번째 맵입니다.`,
            '조건 분기나 보상이 필요한 이벤트는 이렇게 코드(tiledEventRegistry.ts)에 작성합니다.'
        ];
        say(lines, object.name || '신관');
    }
};

export const runTiledEvent = (eventId: string, ctx: TiledEventContext): boolean => {
    const handler = TILED_EVENTS[eventId];
    if (!handler) {
        console.warn(`[Tiled] 등록되지 않은 eventId: ${eventId} (src/services/tiledEventRegistry.ts에 추가하세요)`);
        return false;
    }
    handler(ctx);
    return true;
};
