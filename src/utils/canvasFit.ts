/**
 * 화면 꽉 채우기 배율 (CityRpgCanvas 방식).
 * 맵이 화면보다 작으면 가로·세로 중 큰 쪽에 맞춰 키워서 빈 테두리가 생기지 않게 하고,
 * 맵이 화면보다 크면 사용자 줌(기본 1)을 그대로 쓴다.
 */
export const coverZoom = (viewW: number, viewH: number, worldW: number, worldH: number, userZoom = 1): number =>
    Math.max(userZoom, viewW / Math.max(1, worldW), viewH / Math.max(1, worldH));

/** 카메라 왼쪽 위 (월드 좌표): 플레이어를 가운데 두되 맵 밖은 보이지 않게 한다 */
export const followCamera = (
    playerX: number,
    playerY: number,
    viewW: number,
    viewH: number,
    worldW: number,
    worldH: number,
    zoom: number
): { x: number; y: number; visW: number; visH: number } => {
    const visW = viewW / zoom;
    const visH = viewH / zoom;
    return {
        x: Math.round(Math.max(0, Math.min(worldW - visW, playerX - visW / 2))),
        y: Math.round(Math.max(0, Math.min(worldH - visH, playerY - visH / 2))),
        visW,
        visH
    };
};
