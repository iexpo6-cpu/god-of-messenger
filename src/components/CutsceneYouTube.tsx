import React from 'react';
import { BOSS_ENTRANCE_VIDEOS, MESSENGER_VIDEOS } from '../messengerVideoData';

/** 정사각형 영상 (나머지 게임 내 영상은 2:3 세로) */
const SQUARE = new Set([
    '2MCH-lp9Ejs',
    'SENym6AXWXw',
    'Tlwj2Lz4w7o',
    'sOdRybXH2R0',
    'NGhq3lm-qrU',
    'Ac5D4FELxNo',
    'SmeJgkvWdu4',
    'qI8m7Xg4YvY',
    'qtvIuA8JRPA',
    'U5K4DU13tvQ',
    'A7V-tInl5LI',
    'vD26dp4xFXw',
    'XBLXOEmNBd0',
    'XfN7fSSiqhQ',
]);
const BUILT_IN = new Set(
    [...Object.values(BOSS_ENTRANCE_VIDEOS), ...Object.values(MESSENGER_VIDEOS).flatMap((v: any) => [{ url: v.male }, { url: v.female }])]
        .map((v: any) => videoId(v.url))
);
/** 제목·채널·로고가 놓이는 위아래 높이 */
const CHROME_PX = 70;

function videoId(url = '') {
    return url.match(/(?:embed\/|shorts\/|youtu\.be\/|watch\/|[?&]v=)([\w-]{11})/)?.[1] || '';
}

/**
 * 컷신용 유튜브 재생기. 플레이어의 제목 표시는 설정으로 끌 수 없어서,
 * 영상 비율에 맞춘 틀보다 플레이어를 위아래로 크게 만들고 넘치는 부분(검은 여백 + 제목·로고)을 잘라낸다.
 * 영상은 가로 폭에 맞춰지므로 그림은 잘리지 않는다. 마우스를 올려도 조작 표시가 뜨지 않게 입력은 막는다.
 */
const CutsceneYouTube: React.FC<{ url: string }> = ({ url }) => {
    const id = videoId(url);
    const ratio = !BUILT_IN.has(id) && !url.includes('/shorts/') ? 16 / 9 : SQUARE.has(id) ? 1 : 2 / 3;
    return (
        <div className="relative h-full max-w-full mx-auto overflow-hidden" style={{ aspectRatio: String(ratio) }}>
            <iframe
                src={`https://www.youtube.com/embed/${id}?autoplay=1&rel=0&controls=0&disablekb=1&fs=0&iv_load_policy=3&playsinline=1`}
                className="absolute left-0 w-full border-0 pointer-events-none"
                style={{ top: -CHROME_PX, height: `calc(100% + ${CHROME_PX * 2}px)` }}
                allow="autoplay; encrypted-media"
                title="컷신 영상"
            />
        </div>
    );
};

export default CutsceneYouTube;
