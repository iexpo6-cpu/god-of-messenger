/**
 * 지도에 서 있다가 영입되는 인물의 외형.
 * 지도(DistrictRpgCanvas)와 영입 창이 같은 값을 써야 영입 뒤에도 모습이 바뀌지 않는다.
 * 여기서 나온 key를 동료의 rpgSpriteKey에 넣는다.
 */
import { resolveNpcRpgSprite } from './rpgSpriteManifest';

type Gender = 'male' | 'female';
const toGender = (g?: string): Gender => (g === '여성' || g === 'female' ? 'female' : 'male');

export const getWandererLook = (name: string, gender: string, classType: string, nation: string) =>
    resolveNpcRpgSprite(
        { id: 'in_inn_wanderer', name, gender: toGender(gender), role: `방랑 ${classType}`, appearance: '' },
        undefined,
        nation
    );

/** 접선 인물의 성별은 소문마다 정해져 있다 (누를 때마다 바뀌면 지도 모습과 어긋난다) */
export const getContactGender = (rumorId: string): '남성' | '여성' =>
    Array.from(rumorId).reduce((acc, ch) => acc + ch.charCodeAt(0), 0) % 2 === 0 ? '남성' : '여성';

export const getContactLook = (rumorId: string, region: string | undefined, nation: string) =>
    resolveNpcRpgSprite(
        { id: `in_ba_contact_${rumorId}`, name: '접선 인물', gender: toGender(getContactGender(rumorId)), role: '뒷골목 접선 인물', appearance: '' },
        region,
        nation
    );

export const getCriminalLook = (criminal: { id: string; name: string; gender?: string; nation?: string }) =>
    resolveNpcRpgSprite(
        { id: `in_ba_crim_${criminal.id}`, name: criminal.name, gender: toGender(criminal.gender), role: '현상수배범', appearance: '' },
        undefined,
        criminal.nation
    );
