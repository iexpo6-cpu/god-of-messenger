/**
 * 장면을 먼저 한 번 틀고, 끝나면 안쪽 화면(결과 창)을 보여 준다.
 * ActionResultModal을 쓰지 않는 자체 결과 창에 장면을 붙일 때 쓴다.
 */
import React, { useRef, useState } from 'react';
import { useCharacterContext } from '../../context/GameContext';
import { TheaterRequest, buildTheater } from '../../services/theaterScripts';
import TheaterScene, { type TheaterScript } from './TheaterScene';

interface Props {
    request?: TheaterRequest | null;
    onDone?: () => void;
    children?: React.ReactNode;
}

const TheaterFirst: React.FC<Props> = ({ request, onDone, children }) => {
    const { character } = useCharacterContext();
    const [played, setPlayed] = useState<TheaterRequest | null>(null);
    const made = useRef<{ req: TheaterRequest; script: TheaterScript } | null>(null);
    if (!request || !character || played === request) return <>{children}</>;
    if (made.current?.req !== request) made.current = { req: request, script: buildTheater(character, request) };
    return (
        <TheaterScene
            script={made.current.script}
            onDone={() => {
                setPlayed(request);
                onDone?.();
            }}
        />
    );
};

export default TheaterFirst;
