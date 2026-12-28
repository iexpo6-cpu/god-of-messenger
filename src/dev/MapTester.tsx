/**
 * 도시 테스터에 없는 맵 캔버스를 바로 띄운다 (개발 서버 전용)
 * ?tester=map&view=dungeon | interior | strategic | atlas | tiled&map=<맵 id>
 */
import React, { useState } from 'react';
import ExamDungeonRun from '../components/school/ExamDungeonRun';
import TempleInteriorCanvas from '../components/TempleInteriorCanvas';
import TiledMapCanvas from '../components/TiledMapCanvas';
import { StrategicMapCanvas, type StrategicNode } from '../components/map/StrategicMapCanvas';
import { WorldAtlasCanvas, type AtlasNode } from '../components/map/WorldAtlasCanvas';
import { TEMPLE_INTERIORS } from '../data/templeInteriors';
import { INITIAL_CHARACTER } from '../constants';
import type { Character } from '../types';

const PLACES = [['대한민국', 78, 40], ['프랑스', 47, 34], ['이집트', 55, 50], ['브라질', 33, 66]] as const;

const MapTester: React.FC = () => {
    const q = new URLSearchParams(window.location.search);
    const [character, setCharacter] = useState({ ...(INITIAL_CHARACTER as any), id: 'map_tester', name: '테스터' } as Character);
    const [picked, setPicked] = useState('');
    const [pan, setPan] = useState({ x: 0, y: 0 });
    const [zoom, setZoom] = useState(1);
    const place = { region: '아시아', nation: '대한민국', city: '서울' };
    const names = { priest: '사제', steward: '집사', envoy: '사절', smith: '대장장이', researcher: '연구원', acolyte: '수련생' };
    const view = q.get('view');
    return (
        <div className="fixed inset-0 bg-[#070b16] flex flex-col" data-picked={picked}>
            {view === 'interior' ? (
                <TempleInteriorCanvas def={Object.values(TEMPLE_INTERIORS)[0]} character={character} region={place.region} nation={place.nation} attendantNames={names} getLockReason={() => null} paused={false} onOpenAction={() => {}} onClose={() => {}} />
            ) : view === 'strategic' ? (
                <StrategicMapCanvas nodes={PLACES.map(([name, x, y], i): StrategicNode => ({ id: name, name, region: '아시아', x, y, status: (['origin', 'alliance', 'hostile', 'neutral'] as const)[i] }))} selectedNodeId={picked || null} onSelectNode={n => setPicked(n.name)} />
            ) : view === 'atlas' ? (
                <WorldAtlasCanvas nodes={PLACES.map(([name, x, y]): AtlasNode => ({ name, x, y, type: 'nation' }))} realm="mortal" viewLevel="world" zoom={zoom} pan={pan} onPanChange={setPan} onZoomChange={setZoom} onSelectNode={n => setPicked(n.name)} />
            ) : view === 'tiled' ? (
                <TiledMapCanvas character={character} {...place} mapId={q.get('map') || ''} onReturn={() => {}} onUpdateCharacter={c => setCharacter(c)} />
            ) : (
                <ExamDungeonRun character={character} party={[]} onFinish={() => {}} />
            )}
        </div>
    );
};

export default MapTester;
