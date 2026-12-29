"""그림 작업 목록. 사용: python jobs.py <repo> <작업 폴더>  →  jobs.json, ref/*.png"""
import json, os, sys
from PIL import Image
R, W = sys.argv[1] + '/public/maps/city', sys.argv[2]
os.makedirs(W + '/ref', exist_ok=True); os.makedirs(W + '/paint', exist_ok=True)

# 문화권: (지붕 모양, 이름, 그 문화의 건축 특징)
C = {
    'japan': ('hanok', '일본', '검은 기와와 흰 회벽, 짙은 목조, 초롱, 벚나무와 소나무'),
    'korea': ('hanok', '한국', '짙은 회남색 기와, 크림색 벽과 나무 기둥, 단청, 청사초롱'),
    'china': ('hanok', '중국', '황·청 유리기와, 붉은 기둥, 홍등'),
    'southeast_asia': ('hanok', '동남아시아', '가파른 금빛·주황 지붕, 조각 장식, 야자와 연못'),
    'europe': ('gable', '유럽', '붉은 점토 기와 박공지붕, 반목조 벽, 돌 포장'),
    'northern_europe': ('gable', '북유럽', '눈 덮인 가파른 널지붕, 통나무 벽, 침엽수'),
    'eastern_europe': ('gable', '동유럽', '양파 모양 장식, 채색 목조, 자작나무'),
    'southern_europe': ('gable', '남유럽', '테라코타 기와, 흰 회벽, 올리브와 사이프러스'),
    'north_america': ('gable', '북아메리카', '개척지 목조 주택, 널판 지붕, 단풍나무'),
    'south_america': ('gable', '남아메리카', '채색 식민지풍 벽, 주황 기와, 열대 식물'),
    'oceania': ('gable', '오세아니아', '밝은 목조와 초가, 바닷가 식물, 산호색 장식'),
    'sylvanar': ('gable', '엘프 왕국', '살아 있는 나무와 어우러진 잎사귀 지붕, 흰 목조, 은빛 장식, 푸른 등불'),
    'feraldia': ('gable', '수인 왕국', '거친 통나무와 가죽·짚 지붕, 토템, 따뜻한 화롯불'),
    'abyssalon': ('gable', '심연의 도시', '검보라 지붕, 검은 석재, 보랏빛 마력 등불'),
    'middle_east': ('flat', '중동', '사암 벽, 평지붕과 청록 돔, 아치, 야자수, 무늬 타일'),
    'north_africa': ('flat', '북아프리카', '흙벽돌 평지붕, 파란 문과 타일, 야자수, 차양'),
    'central_asia': ('flat', '중앙아시아', '청색 타일 돔, 흙벽, 카펫 차양, 유르트 천막'),
    'south_asia': ('flat', '남아시아', '분홍·크림색 석재, 돔과 차트리, 화려한 천'),
    'west_africa': ('flat', '서아프리카', '붉은 흙벽과 나무 들보, 짚 지붕, 바오밥'),
    'south_africa': ('flat', '남아프리카', '기하 무늬를 칠한 흙집, 짚 지붕, 아카시아'),
}
SHINGYE = ('flat', '신계(천상의 도시)', '흰 대리석과 금장식, 빛나는 돔, 구름과 맑은 물, 흰 꽃나무')
MAGYE = ('gable', '마계(악마의 도시)', '검은 석재와 뾰족지붕, 용암·피처럼 붉은 빛, 가시와 마른 나무, 보랏빛 수정')

def prompt(name, style, piece, ratio, extra=''):
    return f"""첨부 그림 두 장을 사용해 게임 배경 그림 한 장을 만들어 주세요.
첫 번째 그림은 3D로 만든 '배치 뼈대'로, {piece}입니다. 두 번째 그림은 따라야 할 '{name} 화풍 견본'입니다.
할 일: 첫 번째 그림을 밑그림으로 삼아, 두 번째 그림과 똑같은 화풍·색감·건축 양식({style})으로 색과 세부 묘사를 입힙니다.{extra}
가장 중요한 규칙:
- 첫 번째 그림의 구도와 모든 물체의 위치·크기·윤곽을 그대로 유지합니다. 옮기거나 더하거나 빼지 않습니다. 확대하거나 자르지 않습니다. 가장자리에서 잘린 물체도 잘린 그대로 둡니다.
- 두 번째 그림의 배치는 따라 하지 않습니다. 화풍·색·건축 장식만 가져옵니다.
- 뼈대의 지붕 덩어리는 그 양식의 지붕으로, 둥근 나무 덩어리는 그 지역의 나무로, 천막은 시장 좌판으로, 돌담·난간·가로등은 그 양식의 것으로 그립니다. 해당 물체가 없으면 그리지 않습니다.
- 바닥의 길과 광장은 그 양식의 포장 무늬로, 빈 땅에는 잔돌·풀포기 같은 질감을 넣습니다.
- 부드러운 그림자. 밝기는 두 번째 그림과 같게 합니다. 사람·동물·글자·테두리·워터마크는 넣지 않습니다.
첫 번째 그림과 같은 {ratio} 비율 이미지 한 장으로 만들어 주세요."""

# 건축 양식이 같은 문화권은 그리지 않고 남의 그림을 쓴다 (services/illustratedCityMaps.ts 의 BLEND_SHARED 와 같아야 함)
SHARE = {'southern_europe': 'europe', 'south_america': 'europe'}
# 신계·마계는 도시마다 주제가 다르다. 키: sacred 그림 파일 이름
THEME = {
    'shingye_abyss': '심연의 신전: 검보라 대리석, 땅의 균열, 보랏빛 수정',
    'shingye_earth': '대지의 신전: 황토색 암석 건물, 바위 기둥, 거대한 뿌리',
    'shingye_flame': '불꽃의 신전: 붉은 벽돌과 청동, 타오르는 화로, 용암 수로',
    'shingye_flora': '꽃의 신전: 덩굴 덮인 흰 건물, 분홍 꽃나무와 화단',
    'shingye_ice': '얼음의 신전: 얼음 지붕, 눈 덮인 바닥, 푸른 얼음 수정',
    'shingye_light': '빛의 신전: 순백 대리석, 빛기둥, 은빛 장식',
    'shingye_moon': '달의 신전: 은청색 석재, 초승달 장식, 푸른 달빛 등불',
    'shingye_ocean': '바다의 신전: 청록 지붕, 조개와 산호 장식, 물길과 분수',
    'shingye_steel': '강철의 신전: 회색 철판 지붕, 톱니와 대장간, 금속 기둥',
    'shingye_sun': '태양의 신전: 황금 돔, 태양 문양 바닥, 주황 깃발',
    'shingye_thunder': '번개의 신전: 남색 첨탑, 피뢰침, 번개 문양과 푸른 전광',
    'shingye_void': '공허의 신전: 색이 빠진 흰 회색 석재, 떠 있는 돌 조각, 검은 원형 문양',
    'shingye_wind': '바람의 신전: 옥색 지붕, 펄럭이는 긴 깃발, 바람개비',
    'magye_bloodmoon': '핏빛 달의 도시: 진홍 지붕, 붉은 단풍, 달 문양',
    'magye_carnage': '살육의 도시: 낡은 철과 뼈 장식, 창 울타리, 잿빛 흙',
    'magye_chronopol': '시간의 도시: 시계탑 문양, 황동 톱니, 해시계 바닥',
    'magye_delirium': '광기의 도시: 기울어진 보라 지붕, 뒤틀린 버섯과 눈 문양',
    'magye_endrasil': '고사한 세계수의 도시: 거대한 마른 뿌리, 붉은 잎, 나무로 지은 건물',
    'magye_infernos': '용암의 도시: 검은 현무암, 흐르는 용암 틈, 불꽃 화로',
    'magye_necropolis': '망자의 도시: 묘비와 납골당, 청록 혼불, 마른 풀',
    'magye_noctia': '밤의 도시: 남청색 지붕, 푸른 마력 가로등, 별 문양',
    'magye_nulbarion': '균열의 도시: 적갈색 바위, 갈라진 땅의 주황 빛, 쇠사슬',
    'magye_seraphiel': '타락 천사의 폐허: 금 간 흰 석재, 부러진 날개 석상, 잿빛 재',
    'magye_venomgarden': '맹독의 정원: 녹색 독초와 거대한 꽃, 보라 늪, 덩굴 지붕',
}
jobs = []
def add(key, tier, fam, ref, name, style, extra=''):
    lay = json.load(open(f'{W}/layout_{tier}.json'))['tiles']
    rp = f'{W}/ref/{key}_{tier}.png'
    if not os.path.exists(rp):
        im = Image.open(ref).convert('RGB'); im.thumbnail((1200, 1200)); im.save(rp)
    many = len(lay['xs']) * len(lay['ys']) > 1
    piece = f'큰 {name} 도시 그림의 일부를 잘라 낸 조각(이웃 조각과 이어 붙일 그림)' if many else f'{name} 마을 전체 그림'
    for j in range(len(lay['ys'])):
        for i in range(len(lay['xs'])):
            jobs.append(dict(id=f'{key}_{tier}_{i}{j}', clay=f'{W}/{fam}_{tier}/clay_{i}{j}.png', ref=rp,
                             out=f'{W}/paint/{key}_{tier}_{i}{j}.png', prompt=prompt(name, style, piece, '가로 3:2', extra), ratio=1.5))

for tier in ('town', 'city', 'capital'):
    for c, (fam, name, style) in C.items():
        if c in SHARE: continue
        add(c, tier, fam, f'{R}/{c}_{tier}.webp', name, style)
for f in sorted(os.listdir(R + '/sacred')):
    if not f.endswith('.webp'): continue
    key = f[:-5]
    fam, name, style = MAGYE if key.startswith('magye') else SHINGYE
    theme = f' 이 도시의 주제는 「{THEME[key]}」 입니다. 지붕·바닥·나무·장식에 주제가 한눈에 보이게 그립니다.' if key in THEME else ''
    add('sacred_' + key, 'city', fam, f'{R}/sacred/{f}', name, style, ' 두 번째 그림의 주제 색과 상징을 뚜렷하게 살립니다.' + theme)
json.dump(jobs, open(W + '/jobs.json', 'w', encoding='utf-8'), ensure_ascii=False)
print('paintings', len(jobs), 'sets', len({j['id'].rsplit('_', 1)[0] for j in jobs}))
