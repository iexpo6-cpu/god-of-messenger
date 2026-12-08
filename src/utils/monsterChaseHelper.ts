/**
 * 야외 사냥터 및 도보 탐험 필드 몬스터의 플레이어 감지/추격 공용 유틸
 */
export const MONSTER_DETECT_RADIUS = 48 * 3.8;

/**
 * 플레이어를 발견하고 추격 중인 몬스터 머리 위에 느낌표(!) 표시를 그립니다.
 */
export function drawMonsterAlertMark(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    now: number
): void {
    const bounce = Math.abs(Math.sin(now * 0.012)) * 4;
    const cy = y - bounce;

    ctx.save();
    // 붉은 경고 배지 원
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(x, cy, 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 느낌표 텍스트
    ctx.font = '900 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef08a';
    ctx.fillText('!', x, cy + 0.5);
    ctx.restore();
}
