/**
 * 마계의 신계 정벌: 정벌할 성전(또는 신의 거처)을 풍경 그림으로 보고 고른 뒤,
 * 선포 장면을 거쳐 전투로 들어간다.
 */
import React, { useState } from 'react';
import { Character, Enemy, CombatState } from '../types';
import { X } from 'lucide-react';
import { generateDivineWarEnemies } from '../divineWarSystem';
import { WORLD_GEOGRAPHY, TEMPLE_MESSENGER_MAP } from '../constants';
import { getCityBackgroundUrl } from '../services/cityBackgroundManifest';
import DivineWarScene from './stage/DivineWarScene';

interface Props {
    character: Character;
    onClose: () => void;
    onUpdateCharacter: (newChar: Character, logMsg: string) => void;
    onBattle: (enemy: Enemy | Enemy[], type: CombatState['type'], source: string, city?: string, nation?: string) => void;
}

const GOD_PLACE = '신의 거처';
const TARGETS = [GOD_PLACE, ...Object.keys(TEMPLE_MESSENGER_MAP)];
const picture = (name: string) => getCityBackgroundUrl('신계', '', name);
/** 고르는 칸에는 작은 그림을 쓴다 (원본은 한 장에 1MB 가까이 된다) */
const thumbnail = (name: string) => picture(name).replace(/([^/]+)\.jpg$/, 'thumbs/$1.webp');

const MagyeHeavenWarModal: React.FC<Props> = ({ character, onClose, onUpdateCharacter, onBattle }) => {
    const [selected, setSelected] = useState<string>(GOD_PLACE);
    /** 선포 장면이 도는 동안의 적군. 장면이 끝나야 악명과 전투가 반영된다 */
    const [war, setWar] = useState<{ place: string; nation: string; enemies: Enemy[] } | null>(null);

    const allMembers = [character, ...character.companions, ...(character.inactiveCompanions || [])];
    const isGodDefeated = character.isGodDefeated || false;
    const isAlly = (name: string) => name !== GOD_PLACE && allMembers.some(m => m.job === TEMPLE_MESSENGER_MAP[name]);

    const isGod = selected === GOD_PLACE;
    const blocked = isGod && isGodDefeated ? '이미 정복한 곳입니다' : isAlly(selected) ? '동맹이라 공격할 수 없습니다' : '';
    const infamy = isGod ? 10000 : 1000;

    const declare = () => {
        if (blocked || war) return;
        let nation = '신계';
        for (const r in WORLD_GEOGRAPHY) {
            for (const n in WORLD_GEOGRAPHY[r]) {
                if (WORLD_GEOGRAPHY[r][n].cities.includes(selected)) {
                    nation = n;
                    break;
                }
            }
        }
        setWar({ place: selected, nation, enemies: generateDivineWarEnemies(isGod ? 'GOD' : 'TEMPLE', nation, selected, character.level) });
    };

    const startBattle = () => {
        if (!war) return;
        const god = war.place === GOD_PLACE;
        const newChar = { ...character, infamy: (character.infamy || 0) + (god ? 10000 : 1000) };
        onUpdateCharacter(newChar, `[제국 선전포고] ${war.place}을(를) 향한 대규모 침공군을 발령했습니다!`);
        onBattle(war.enemies, god ? 'magye_god_slaying' : 'magye_temple_invasion', war.place, war.place, war.nation);
        onClose();
    };

    if (war) {
        return <DivineWarScene character={character} place={war.place} isGod={war.place === GOD_PLACE} side="magye" enemies={war.enemies} onDone={startBattle} />;
    }

    return (
        <div className="game-overlay fixed inset-0 z-[200] flex items-center justify-center bg-black/90 p-2 sm:p-4">
            <div className="w-full max-w-5xl max-h-[96vh] flex flex-col overflow-hidden rounded-lg border border-[#8a3a2c] bg-[#1b1714]">
                <div className="relative w-full aspect-[4/3] sm:aspect-video min-h-[180px] shrink overflow-hidden bg-[#2a2430]">
                    <img key={selected} src={picture(selected)} alt={selected} draggable={false} className="absolute inset-0 w-full h-full object-cover animate-in fade-in duration-300" />
                    <div className="absolute inset-x-0 top-0 pt-3 pb-8 px-12 text-center bg-gradient-to-b from-black/75 to-transparent">
                        <div className="text-xl sm:text-3xl font-black text-white leading-tight">신계 정벌</div>
                    </div>
                    <div className="absolute inset-x-0 bottom-0 pt-14 pb-3 sm:pb-4 px-4 sm:px-6 bg-gradient-to-t from-black/90 to-transparent">
                        <div className="text-2xl sm:text-4xl font-black text-white">{selected}</div>
                        <p className="mt-1 text-sm sm:text-base text-[#e9dcc0]">
                            {isGod
                                ? isGodDefeated
                                    ? '절대신 엘라는 이미 쓰러졌습니다. 이제 이곳은 당신의 땅입니다.'
                                    : '절대신 엘라가 머무는 곳. 정벌의 마지막 싸움터입니다.'
                                : isAlly(selected)
                                    ? '이 성전의 사자가 당신의 동료입니다.'
                                    : '사자와 수호수, 성역 정예병이 지키고 있습니다. 이기면 성전을 점령합니다.'}
                        </p>
                    </div>
                    <button type="button" onClick={onClose} aria-label="닫기" className="absolute top-2 right-2 p-2 rounded-md bg-black/50 hover:bg-black/80 text-white">
                        <X size={22} />
                    </button>
                </div>

                <div className="p-3 sm:p-4 space-y-3 overflow-y-auto shrink-0 max-h-[56vh] sm:max-h-[50vh]">
                    <div className="grid grid-cols-3 sm:grid-cols-7 gap-1.5 sm:gap-2">
                        {TARGETS.map(name => {
                            const on = name === selected;
                            const mark = name === GOD_PLACE && isGodDefeated ? '정복' : isAlly(name) ? '동맹' : '';
                            return (
                                <button
                                    key={name}
                                    type="button"
                                    onClick={() => setSelected(name)}
                                    className={`relative aspect-video rounded-md overflow-hidden border-2 ${on ? 'border-[#ffcf5a]' : 'border-transparent hover:border-[#8a7650]'}`}
                                >
                                    <img src={thumbnail(name)} alt="" draggable={false} className={`absolute inset-0 w-full h-full object-cover ${mark ? 'grayscale' : ''}`} />
                                    <span className="absolute inset-x-0 bottom-0 px-1 pt-3 pb-0.5 bg-gradient-to-t from-black/90 to-transparent text-xs font-bold text-white leading-tight">
                                        {name.replace(/의 사자의 .*$/, '')}
                                    </span>
                                    {mark && <span className="absolute top-1 right-1 px-1.5 rounded-sm bg-[#2f4a2a] text-xs font-bold text-white">{mark}</span>}
                                </button>
                            );
                        })}
                    </div>
                    <button
                        type="button"
                        onClick={declare}
                        disabled={!!blocked}
                        className="w-full py-3 rounded-md bg-[#b23a2b] hover:bg-[#c94636] disabled:bg-[#332c26] disabled:text-[#8d8069] text-white text-base sm:text-lg font-black"
                    >
                        {blocked || (isGod ? '신 토벌 선포' : '침공 선포')}
                        {!blocked && <span className="ml-2 text-sm font-bold text-[#ffd9d2]">악명 +{infamy.toLocaleString()}</span>}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default MagyeHeavenWarModal;
