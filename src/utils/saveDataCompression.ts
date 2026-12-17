/**
 * 세이브 데이터 압축·해제와 저장용 정리.
 * utils.ts에서 그대로 옮긴 코드다. 기존 import 경로(utils)는 utils.ts가 다시 내보내서 그대로 쓸 수 있다.
 */
import LZString from 'lz-string';
import { elixirRealtimeService } from '../services/elixirRealtimeService';

/**
 * [NEW] 데이터 초고압축 함수 (LZ-String Base64 활용) - 초경량 동기 압축
 */
export const compressDataSync = (data: any): string => {
    try {
        const json = typeof data === 'string' ? data : JSON.stringify(data);
        const compressed = LZString.compressToBase64(json);
        return "LZ:" + compressed;
    } catch (e) {
        console.error("compressDataSync failed, falling back to base64", e);
        return btoa(unescape(encodeURIComponent(typeof data === 'string' ? data : JSON.stringify(data))));
    }
};

/**
 * [NEW] 데이터 복원 함수 (LZ-String, Deflate v3, Gzip v2, Base64, JSON 등 모든 포맷 동기 복원)
 */
export const decompressDataSync = (code: string): any => {
    if (!code || typeof code !== 'string') {
        throw new Error("유효하지 않은 데이터 코드입니다.");
    }
    const trimmed = code.trim();

    // 1. LZ: 접두사 포맷
    if (trimmed.startsWith('LZ:')) {
        const payload = trimmed.substring(3);
        const decompressed = LZString.decompressFromBase64(payload);
        if (decompressed) {
            return JSON.parse(decompressed);
        }
    }

    // 2. 접두사 없는 순수 LZ-String Base64 시도
    try {
        const decompressed = LZString.decompressFromBase64(trimmed);
        if (decompressed && (decompressed.startsWith('{') || decompressed.startsWith('['))) {
            return JSON.parse(decompressed);
        }
    } catch (e) {
        // 계속 진행
    }

    // 3. 평문 JSON인 경우
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
        try {
            return JSON.parse(trimmed);
        } catch (e) {
            // 계속 진행
        }
    }

    // 4. 구형 URI-encoded Base64 형식
    try {
        const decoded = decodeURIComponent(escape(atob(trimmed)));
        if (decoded && (decoded.startsWith('{') || decoded.startsWith('['))) {
            return JSON.parse(decoded);
        }
    } catch (e) {
        // 계속 진행
    }

    // 5. 일반 atob Base64 형식
    try {
        const decoded = atob(trimmed);
        if (decoded && (decoded.startsWith('{') || decoded.startsWith('['))) {
            return JSON.parse(decoded);
        }
    } catch (e) {
        // 계속 진행
    }

    throw new Error("코드 데이터를 복원할 수 없습니다. 올바른 형식인지 확인해주세요.");
};

/**
 * [NEW] 비동기 데이터 초고속 압축 함수 (Web Streams API CompressionStream 'deflate' v3 포맷)
 * 네이티브 브라우저 C++ 가속을 통해 대용량 세이브도 0.01초 이내로 즉시 압축
 */
export const compressData = async (data: any): Promise<string> => {
    try {
        const json = typeof data === 'string' ? data : JSON.stringify(data);
        if (typeof CompressionStream !== 'undefined') {
            const encoder = new TextEncoder();
            const bytes = encoder.encode(json);
            const stream = new Blob([bytes]).stream();
            const compressedStream = stream.pipeThrough(new CompressionStream('deflate'));
            const response = new Response(compressedStream);
            const buffer = await response.arrayBuffer();
            const uint8 = new Uint8Array(buffer);
            
            let binary = '';
            const chunkSize = 8192;
            for (let i = 0; i < uint8.length; i += chunkSize) {
                binary += String.fromCharCode.apply(null, uint8.subarray(i, i + chunkSize) as any);
            }
            return "v3:" + btoa(binary);
        }
    } catch (e) {
        console.warn("Native CompressionStream failed, falling back to LZ-String", e);
    }
    return compressDataSync(data);
};

/**
 * [NEW] 비동기 데이터 해제 함수 (DecompressionStream v3/v2 및 LZString/Base64 전체 호환)
 */
export const decompressData = async (code: string): Promise<any> => {
    const trimmed = code.trim();
    if (trimmed.startsWith('v3:')) {
        try {
            const base64 = trimmed.substring(3);
            const binaryString = atob(base64);
            const bytes = new Uint8Array(binaryString.length);
            for (let i = 0; i < binaryString.length; i++) {
                bytes[i] = binaryString.charCodeAt(i);
            }
            const stream = new Blob([bytes]).stream();
            const decompressedStream = stream.pipeThrough(new DecompressionStream('deflate'));
            const response = new Response(decompressedStream);
            const json = await response.text();
            return JSON.parse(json);
        } catch (e) {
            console.error("v3 deflate decompression failed, trying sync", e);
        }
    } else if (trimmed.startsWith('v2:')) {
        try {
            const base64 = trimmed.substring(3);
            const binaryString = atob(base64);
            const bytes = new Uint8Array(binaryString.length);
            for (let i = 0; i < binaryString.length; i++) {
                bytes[i] = binaryString.charCodeAt(i);
            }
            const stream = new Blob([bytes]).stream();
            const decompressedStream = stream.pipeThrough(new DecompressionStream('gzip'));
            const response = new Response(decompressedStream);
            const json = await response.text();
            return JSON.parse(json);
        } catch (e) {
            console.error("v2 gzip decompression failed, trying sync", e);
        }
    }
    return decompressDataSync(code);
};

/**
 * [NEW] 세이브 데이터 정제 및 최적화 함수
 * - 기본값(preserveMedia: true): 스킬 영상, 썸네일, 일러스트 등 모든 커스텀 미디어를 100% 온전히 보존
 * - 수천 개 이상 비대해진 AI 대화 내역과 연표 로그만 최신 100개로 정리하여 데이터 용량을 최적화
 * - 내보내기 시 사용자가 미디어 제외를 선택한 경우(preserveMedia: false)에만 미디어를 걸러냄
 */
export const optimizeSaveData = (rawData: any, options: { preserveMedia?: boolean } = { preserveMedia: true }): any => {
    if (!rawData) return null;
    
    const preserveMedia = options?.preserveMedia !== false;

    // [최적화] 기본 자동저장(preserveMedia: true) 시 대용량 JSON 직렬화/역직렬화(JSON.parse)를 건너뛰고 얕은 복사로 초고속 처리
    // 미디어 제외 모드(preserveMedia: false)일 때만 하위 미디어 필터링을 위해 structuredClone/깊은 복사 수행
    let data: any;
    if (!preserveMedia) {
        try {
            data = typeof structuredClone === 'function' ? structuredClone(rawData) : JSON.parse(JSON.stringify(rawData));
        } catch (e) {
            data = { ...rawData };
        }
    } else {
        data = {
            ...rawData,
            character: rawData.character ? { ...rawData.character } : undefined,
            messages: Array.isArray(rawData.messages) ? [...rawData.messages] : rawData.messages,
        };
    }

    // 1. 중첩된 saveCode 제거 (최상위, 캐릭터, 동료)
    if (data.saveCode) delete data.saveCode;
    if (data.character?.saveCode) delete data.character.saveCode;

    // 2. 메시지 내역(AI 채팅 기록) 최신 100개 보존 (수천 개 누적으로 인한 수십 MB 비대화 방지)
    if (Array.isArray(data.messages) && data.messages.length > 100) {
        data.messages = data.messages.slice(-100);
    }

    // 3. 캐릭터 로그 & 세계사 기록 최신 100개 보존 및 실시간 비약 지속시간 동기화
    if (data.character) {
        try {
            data.character = elixirRealtimeService.syncToCharacter(data.character);
        } catch (_) {}
        if (Array.isArray(data.character.logs) && data.character.logs.length > 100) {
            data.character.logs = data.character.logs.slice(-100);
        }
        if (Array.isArray(data.character.worldHistory) && data.character.worldHistory.length > 100) {
            data.character.worldHistory = data.character.worldHistory.slice(-100);
        }
        if (data.character.schoolData?.history && Array.isArray(data.character.schoolData.history) && data.character.schoolData.history.length > 50) {
            data.character.schoolData = {
                ...data.character.schoolData,
                history: data.character.schoolData.history.slice(-50)
            };
        }

        // 4. 미디어 처리: preserveMedia가 false일 때만 미디어를 제외 (초경량 텍스트 모드)
        const sanitizeMediaUrl = (url?: string): string | undefined => {
            if (!url) return url;
            if (!preserveMedia) {
                // 초경량 모드: 텍스트에 포함된 인라인 Data URL 제외
                if (typeof url === 'string' && url.startsWith('data:')) {
                    return '';
                }
            }
            return url;
        };

        if (data.character.visualUrl) data.character.visualUrl = sanitizeMediaUrl(data.character.visualUrl);
        if (data.character.bgmUrl) data.character.bgmUrl = sanitizeMediaUrl(data.character.bgmUrl);

        // 스킬 미디어 보존 검사
        if (Array.isArray(data.character.skills)) {
            data.character.skills = data.character.skills.map((s: any) => s ? ({
                ...s,
                ...(s.videoUrl ? { videoUrl: sanitizeMediaUrl(s.videoUrl) } : {}),
                ...(s.illustrationUrl ? { illustrationUrl: sanitizeMediaUrl(s.illustrationUrl) } : {}),
                ...(s.imageUrl ? { imageUrl: sanitizeMediaUrl(s.imageUrl) } : {})
            }) : s);
        }
        if (Array.isArray(data.character.bondSkills)) {
            data.character.bondSkills = data.character.bondSkills.map((s: any) => s ? ({
                ...s,
                ...(s.videoUrl ? { videoUrl: sanitizeMediaUrl(s.videoUrl) } : {}),
                ...(s.illustrationUrl ? { illustrationUrl: sanitizeMediaUrl(s.illustrationUrl) } : {}),
                ...(s.imageUrl ? { imageUrl: sanitizeMediaUrl(s.imageUrl) } : {})
            }) : s);
        }

        // 동료들의 로그 및 미디어 보존 검사
        const cleanCompanion = (c: any) => {
            if (!c) return c;
            const nextComp = { ...c };
            if (nextComp.saveCode) delete nextComp.saveCode;
            if (Array.isArray(nextComp.logs) && nextComp.logs.length > 50) {
                nextComp.logs = nextComp.logs.slice(-50);
            }
            if (nextComp.visualUrl) nextComp.visualUrl = sanitizeMediaUrl(nextComp.visualUrl);
            if (Array.isArray(nextComp.skills)) {
                nextComp.skills = nextComp.skills.map((s: any) => s ? ({
                    ...s,
                    ...(s.videoUrl ? { videoUrl: sanitizeMediaUrl(s.videoUrl) } : {}),
                    ...(s.illustrationUrl ? { illustrationUrl: sanitizeMediaUrl(s.illustrationUrl) } : {}),
                    ...(s.imageUrl ? { imageUrl: sanitizeMediaUrl(s.imageUrl) } : {})
                }) : s);
            }
            return nextComp;
        };

        if (Array.isArray(data.character.companions)) {
            data.character.companions = data.character.companions.map(cleanCompanion);
        }
        if (Array.isArray(data.character.inactiveCompanions)) {
            data.character.inactiveCompanions = data.character.inactiveCompanions.map(cleanCompanion);
        }
    }

    return data;
};
