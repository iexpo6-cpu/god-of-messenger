/**
 * 설정창의 '캔버스 터치/클릭 이동' 활성화 여부를 반환합니다.
 * 기본값은 true이며, 'shinryoku_touch_move'가 'false'일 때만 비활성화됩니다.
 */
export function isCanvasTouchMoveEnabled(): boolean {
    try {
        return localStorage.getItem('shinryoku_touch_move') !== 'false';
    } catch {
        return true;
    }
}
