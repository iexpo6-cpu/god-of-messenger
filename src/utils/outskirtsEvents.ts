/**
 * 도보 탐험 필드 등 도시 밖에서 "야외 사냥터 입장"을 요청할 때 쓰는 이벤트.
 * 메인 화면의 CityMapBoard가 받아서 야외 사냥터 캔버스(OutskirtsRpgCanvas)를 바로 연다.
 */
export const OPEN_OUTSKIRTS_CANVAS_EVENT = 'shinryoku:open-outskirts-canvas';

export const requestOpenOutskirtsCanvas = () => {
    window.dispatchEvent(new CustomEvent(OPEN_OUTSKIRTS_CANVAS_EVENT));
};

/** 도보 탐험 필드에서 야외 사냥터 입구가 있는 칸 (현재 도시 포탈 왼쪽 아래) */
export const OVERLAND_HUNTING_SITE_TILE = { tx: 12.5, ty: 12.8 };

/** 야외 사냥터는 도시 밖이므로, 나가면 도보 탐험 필드로 간다 (신계는 필드를 쓰지 않음) */
export const outskirtsExitsToField = (region?: string) => (region || '아시아') !== '신계';

/**
 * 야외 사냥터에서 나갈 때: 도보 탐험 필드가 사냥터 입구 바로 아래에서 시작하도록 이어하기 정보를 남긴다.
 * (OverlandExploreCanvas·MapModal이 이 정보를 한 번 읽고 지운다)
 */
export const prepareOverlandReturnFromOutskirts = (
    charId: string,
    loc: { region: string; nation: string; city: string },
    tileSize = 40
) => {
    try {
        sessionStorage.setItem(
            'shinryoku_overland_resume',
            JSON.stringify({
                charId,
                savedLocationKey: `${loc.nation}|${loc.city}`,
                activeRegion: loc.region,
                activeNation: loc.nation,
                hopIndex: 0,
                targetDestination: null,
                playerX: OVERLAND_HUNTING_SITE_TILE.tx * tileSize + tileSize * 0.5,
                playerY: (OVERLAND_HUNTING_SITE_TILE.ty + 2.0) * tileSize,
                playerDir: 'down'
            })
        );
    } catch {}
};

/**
 * 사냥터에서 패배했을 때: 다음에 캔버스가 열리면 싸우던 구역이 아니라 사냥터 입구(안전 지대)에서 시작한다.
 * 구역에 그대로 두면 몬스터가 다시 배치되면서 곧바로 같은 전투가 열린다.
 */
export const retreatToOutskirtsHub = () => {
    try {
        const raw = sessionStorage.getItem('shinryoku_outskirts_resume');
        if (!raw) return;
        sessionStorage.setItem('shinryoku_outskirts_resume', JSON.stringify({ ...JSON.parse(raw), zoneId: null }));
    } catch {}
};

/** 새 게임·타이틀 복귀: 앞 캐릭터가 서 있던 화면(사냥터·학교·월드맵)을 이어받지 않게 지운다 */
export const clearSceneResume = () => {
    try {
        ['shinryoku_outskirts_resume', 'shinryoku_school_resume', 'shinryoku_school_campus_state', 'shinryoku_overland_resume', 'shinryoku_return_city_gate']
            .forEach(key => sessionStorage.removeItem(key));
    } catch {}
};
