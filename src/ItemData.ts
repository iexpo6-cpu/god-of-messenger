import { Item, ItemRarity, CityTier, WeaponType, BlackMarketItem } from './types';
import { getAllBossDetailedLoots } from './services/bossLootService';
import { getRegisteredItemImage, isFallbackVisualUrl } from './services/visualRegistry';

// [NEW] 아이템 종류별 이미지 매핑 테이블
export const ITEM_IMAGE_MAP: Record<string, string> = {
    // 국가별 특산품 (생성 그림)
    "도깨비 방망이": "https://i.ibb.co/NAT0101/generated.png",
    "할리우드 스턴트 재킷": "https://i.ibb.co/NAT0102/generated.png",
    "셜록의 추리 파이프": "https://i.ibb.co/NAT0103/generated.png",
    "사무라이 대태도": "https://i.ibb.co/NAT0104/generated.png",
    "태극 수련 장갑": "https://i.ibb.co/NAT0105/generated.png",
    "혁명가의 삼색 깃발 창": "https://i.ibb.co/NAT0106/generated.png",
    "증기 기관 건틀릿": "https://i.ibb.co/NAT0107/generated.png",
    "시베리아 늑대 모피 망토": "https://i.ibb.co/NAT0108/generated.png",
    "오시리스의 저울 반지": "https://i.ibb.co/NAT0109/generated.png",
    "황제 직속 전령의 장화": "https://i.ibb.co/NAT0110/generated.png",
    "망령 등불": "https://i.ibb.co/NAT0111/generated.png",
    "달빛 샘물 포션": "https://i.ibb.co/NAT0112/generated.png",
    "검투 승리자의 월계관": "https://i.ibb.co/NAT0113/generated.png",
    "향신료 용기 폭탄": "https://i.ibb.co/NAT0114/generated.png",
    "코끼리 신 가네샤의 조각상": "https://i.ibb.co/NAT0115/generated.png",
    "코끼리 몰이꾼의 갈고리": "https://i.ibb.co/NAT0116/generated.png",
    "황금 사원 수호 사자 갑옷": "https://i.ibb.co/NAT0117/generated.png",
    "아오자이 은신 의복": "https://i.ibb.co/NAT0118/generated.png",
    "호치민 루트 유격 활": "https://i.ibb.co/NAT0119/generated.png",
    "열도 해적 단도": "https://i.ibb.co/NAT0120/generated.png",
    "화산섬 수호 검": "https://i.ibb.co/NAT0121/generated.png",
    "바틱 마력 두건": "https://i.ibb.co/NAT0122/generated.png",
    "코모도 용 가죽 갑옷": "https://i.ibb.co/NAT0123/generated.png",
    "정글 약초 해독제": "https://i.ibb.co/NAT0124/generated.png",
    "술탄의 보석 홀": "https://i.ibb.co/NAT0125/generated.png",
    "도시 국가 방호 방패": "https://i.ibb.co/NAT0126/generated.png",
    "머라이언의 물대포": "https://i.ibb.co/NAT0127/generated.png",
    "사막 낙타 상단 부적": "https://i.ibb.co/NAT0128/generated.png",
    "오일 왕의 황금 갑옷": "https://i.ibb.co/NAT0129/generated.png",
    "초고층 도시 에너지 소총": "https://i.ibb.co/NAT0130/generated.png",
    "사막 신기루 망토": "https://i.ibb.co/NAT0131/generated.png",
    "방벽 수호자의 방패": "https://i.ibb.co/NAT0132/generated.png",
    "솔로몬의 반지": "https://i.ibb.co/NAT0133/generated.png",
    "페르시안 마법 양탄자 장화": "https://i.ibb.co/NAT0134/generated.png",
    "불의 사원 대사제의 지팡이": "https://i.ibb.co/NAT0135/generated.png",
    "피자 장인의 불꽃 화덕 장갑": "https://i.ibb.co/NAT0136/generated.png",
    "콜로세움의 챔피언 검": "https://i.ibb.co/NAT0137/generated.png",
    "플라멩코 무희의 부채": "https://i.ibb.co/NAT0138/generated.png",
    "대항해 황금 갑주": "https://i.ibb.co/NAT0139/generated.png",
    "파두 가수의 기타": "https://i.ibb.co/NAT0140/generated.png",
    "범선 선장의 해도 반지": "https://i.ibb.co/NAT0141/generated.png",
    "운하 수문 방패": "https://i.ibb.co/NAT0142/generated.png",
    "튤립 마녀의 지팡이": "https://i.ibb.co/NAT0143/generated.png",
    "초콜릿 마력 간식": "https://i.ibb.co/NAT0144/generated.png",
    "유럽 연합 외교관의 홀": "https://i.ibb.co/NAT0145/generated.png",
    "오로라 사냥꾼의 투창": "https://i.ibb.co/NAT0146/generated.png",
    "바이킹 왕의 용선 방패": "https://i.ibb.co/NAT0147/generated.png",
    "피오르드 어부의 작살": "https://i.ibb.co/NAT0148/generated.png",
    "오딘의 갈까마귀 투구": "https://i.ibb.co/NAT0149/generated.png",
    "인어 공주의 은빛 목걸이": "https://i.ibb.co/NAT0150/generated.png",
    "바이킹 해적단 도끼": "https://i.ibb.co/NAT0151/generated.png",
    "사우나 돌 투척구": "https://i.ibb.co/NAT0152/generated.png",
    "무민 숲 요정의 외투": "https://i.ibb.co/NAT0153/generated.png",
    "날개 기병 투구": "https://i.ibb.co/NAT0154/generated.png",
    "코페르니쿠스의 천구": "https://i.ibb.co/NAT0155/generated.png",
    "흑토 대지 곡괭이": "https://i.ibb.co/NAT0156/generated.png",
    "코사크 전사의 장검": "https://i.ibb.co/NAT0157/generated.png",
    "알프스 등산 장화": "https://i.ibb.co/NAT0158/generated.png",
    "금융 대금고의 열쇠 부적": "https://i.ibb.co/NAT0159/generated.png",
    "모차르트의 악보 마도서": "https://i.ibb.co/NAT0160/generated.png",
    "합스부르크 황실 예복": "https://i.ibb.co/NAT0161/generated.png",
    "아테네 지혜의 올빼미 부적": "https://i.ibb.co/NAT0162/generated.png",
    "헤라클레스의 사자 가죽 갑옷": "https://i.ibb.co/NAT0163/generated.png",
    "켈트 룬 하프": "https://i.ibb.co/NAT0164/generated.png",
    "금가락지 요정 왕의 검": "https://i.ibb.co/NAT0165/generated.png",
    "타탄 전사의 도끼": "https://i.ibb.co/NAT0166/generated.png",
    "네스호 괴수의 눈물": "https://i.ibb.co/NAT0167/generated.png",
    "마자르 기병의 투구": "https://i.ibb.co/NAT0168/generated.png",
    "다뉴브 인어의 활": "https://i.ibb.co/NAT0169/generated.png",
    "보헤미안 유리 구슬": "https://i.ibb.co/NAT0170/generated.png",
    "프라하의 골렘 심장": "https://i.ibb.co/NAT0171/generated.png",
    "트란실바니아 늑대 사냥 활": "https://i.ibb.co/NAT0172/generated.png",
    "흡혈귀 군주의 반지": "https://i.ibb.co/NAT0173/generated.png",
    "카파도키아 도자 투구": "https://i.ibb.co/NAT0174/generated.png",
    "술탄의 황금 곡도": "https://i.ibb.co/NAT0175/generated.png",
    "얼음 호수 하키 스틱": "https://i.ibb.co/NAT0176/generated.png",
    "오로라 사냥꾼의 모피 갑옷": "https://i.ibb.co/NAT0177/generated.png",
    "마야 달력 부적": "https://i.ibb.co/NAT0178/generated.png",
    "깃털 뱀신의 창": "https://i.ibb.co/NAT0179/generated.png",
    "삼바 무희의 깃털 부채": "https://i.ibb.co/NAT0180/generated.png",
    "아마존 정글 왕의 창": "https://i.ibb.co/NAT0181/generated.png",
    "탱고 마스터의 지팡이": "https://i.ibb.co/NAT0182/generated.png",
    "팜파스 초원 기마 갑옷": "https://i.ibb.co/NAT0183/generated.png",
    "캥거루 권투 글러브": "https://i.ibb.co/NAT0184/generated.png",
    "드림타임 정령 지팡이": "https://i.ibb.co/NAT0185/generated.png",
    "하카 전사의 문신 가면": "https://i.ibb.co/NAT0186/generated.png",
    "호빗 마을의 푸른 외투": "https://i.ibb.co/NAT0187/generated.png",
    "사파리 기마 화살통": "https://i.ibb.co/NAT0188/generated.png",
    "금광 왕의 황금 곡괭이": "https://i.ibb.co/NAT0189/generated.png",
    "전통 북 전령의 북채": "https://i.ibb.co/NAT0190/generated.png",
    "황금 해안 왕의 가면": "https://i.ibb.co/NAT0191/generated.png",
    "마라 강 도하 부츠": "https://i.ibb.co/NAT0192/generated.png",
    "킬리만자로 정상의 눈 반지": "https://i.ibb.co/NAT0193/generated.png",
    "마라케시 향신료 폭탄": "https://i.ibb.co/NAT0194/generated.png",
    "사하라 낙타 대상의 황금 터번": "https://i.ibb.co/NAT0195/generated.png",
    // 국가별 특산품 (생성 그림)
    "시타르 지팡이": "https://i.ibb.co/NAT0001/generated.png",
    "마하라자의 터번": "https://i.ibb.co/NAT0002/generated.png",
    "무에타이 정권 글러브": "https://i.ibb.co/NAT0003/generated.png",
    "황금 사원 수호 부적": "https://i.ibb.co/NAT0004/generated.png",
    "정글 매복 석궁": "https://i.ibb.co/NAT0005/generated.png",
    "대나무 갑주": "https://i.ibb.co/NAT0006/generated.png",
    "발리송 단검": "https://i.ibb.co/NAT0007/generated.png",
    "진주 해상 목걸이": "https://i.ibb.co/NAT0008/generated.png",
    "크리스 파동검": "https://i.ibb.co/NAT0009/generated.png",
    "화산 용암 갑옷": "https://i.ibb.co/NAT0010/generated.png",
    "술탄의 곡도": "https://i.ibb.co/NAT0011/generated.png",
    "열대 우림 약초 주머니": "https://i.ibb.co/NAT0012/generated.png",
    "정밀 공학 권총": "https://i.ibb.co/NAT0013/generated.png",
    "금융가의 수호 시계": "https://i.ibb.co/NAT0014/generated.png",
    "오일 불꽃 단검": "https://i.ibb.co/NAT0015/generated.png",
    "사막 왕의 황금 도끼": "https://i.ibb.co/NAT0016/generated.png",
    "사막 도시 마법 양탄자 부츠": "https://i.ibb.co/NAT0017/generated.png",
    "초고층 첨탑 지팡이": "https://i.ibb.co/NAT0018/generated.png",
    "다윗의 투석구": "https://i.ibb.co/NAT0019/generated.png",
    "첨단 방호 조끼": "https://i.ibb.co/NAT0020/generated.png",
    "페르시안 환도": "https://i.ibb.co/NAT0021/generated.png",
    "불의 사원 성화 반지": "https://i.ibb.co/NAT0022/generated.png",
    "검투사의 단창": "https://i.ibb.co/NAT0023/generated.png",
    "르네상스 거장의 외투": "https://i.ibb.co/NAT0024/generated.png",
    "투우사의 망토 검": "https://i.ibb.co/NAT0025/generated.png",
    "무적함대의 선장 모자": "https://i.ibb.co/NAT0026/generated.png",
    "대항해 나침반 부적": "https://i.ibb.co/NAT0027/generated.png",
    "범선의 해풍 석궁": "https://i.ibb.co/NAT0028/generated.png",
    "풍차 날개 도끼": "https://i.ibb.co/NAT0029/generated.png",
    "튤립 상인의 반지": "https://i.ibb.co/NAT0030/generated.png",
    "수도원 맥주 영약": "https://i.ibb.co/NAT0031/generated.png",
    "다이아몬드 세공 목걸이": "https://i.ibb.co/NAT0032/generated.png",
    "바이킹의 장도끼": "https://i.ibb.co/NAT0033/generated.png",
    "오로라 직조 망토": "https://i.ibb.co/NAT0034/generated.png",
    "피오르드 수호 방패": "https://i.ibb.co/NAT0035/generated.png",
    "룬 문자 전투 망치": "https://i.ibb.co/NAT0036/generated.png",
    "인어의 진주 지팡이": "https://i.ibb.co/NAT0037/generated.png",
    "동화 작가의 마도서": "https://i.ibb.co/NAT0038/generated.png",
    "사우나 정령의 부적": "https://i.ibb.co/NAT0039/generated.png",
    "오로라 얼음 활": "https://i.ibb.co/NAT0040/generated.png",
    "윙드 후사르의 날개 창": "https://i.ibb.co/NAT0041/generated.png",
    "기사단의 사슬 갑옷": "https://i.ibb.co/NAT0042/generated.png",
    "대초원 기병 활": "https://i.ibb.co/NAT0043/generated.png",
    "해바라기 수호 방패": "https://i.ibb.co/NAT0044/generated.png",
    "알프스 정밀 시계검": "https://i.ibb.co/NAT0045/generated.png",
    "중립의 철벽 금고 방패": "https://i.ibb.co/NAT0046/generated.png",
    "왈츠 지휘봉": "https://i.ibb.co/NAT0047/generated.png",
    "궁정 악장의 외투": "https://i.ibb.co/NAT0048/generated.png",
    "올림포스 청동 투구": "https://i.ibb.co/NAT0049/generated.png",
    "제우스의 번개 창": "https://i.ibb.co/NAT0050/generated.png",
    "요정의 클로버 부적": "https://i.ibb.co/NAT0051/generated.png",
    "레프러콘의 황금 장화": "https://i.ibb.co/NAT0052/generated.png",
    "하이랜드 대검": "https://i.ibb.co/NAT0053/generated.png",
    "네스호의 비늘 방패": "https://i.ibb.co/NAT0054/generated.png",
    "기마 궁수의 복합궁": "https://i.ibb.co/NAT0055/generated.png",
    "도나우 강의 수호 목걸이": "https://i.ibb.co/NAT0056/generated.png",
    "프라하 연금술 지팡이": "https://i.ibb.co/NAT0057/generated.png",
    "골렘 제작자의 장갑": "https://i.ibb.co/NAT0058/generated.png",
    "흡혈귀 사냥꾼의 은 쐐기": "https://i.ibb.co/NAT0059/generated.png",
    "드라큘라 백작의 붉은 망토": "https://i.ibb.co/NAT0060/generated.png",
    "오스만 예니체리 곡도": "https://i.ibb.co/NAT0061/generated.png",
    "술탄의 보석 단검": "https://i.ibb.co/NAT0062/generated.png",
    "메이플 시럽 회복약": "https://i.ibb.co/NAT0063/generated.png",
    "로키 산맥 곰 발톱 장갑": "https://i.ibb.co/NAT0064/generated.png",
    "아즈텍 흑요석 검": "https://i.ibb.co/NAT0065/generated.png",
    "태양신의 황금 가면": "https://i.ibb.co/NAT0066/generated.png",
    "아마존 독화살 취관": "https://i.ibb.co/NAT0067/generated.png",
    "카니발 깃털 의상": "https://i.ibb.co/NAT0068/generated.png",
    "가우초의 볼라": "https://i.ibb.co/NAT0069/generated.png",
    "탱고 무희의 구두": "https://i.ibb.co/NAT0070/generated.png",
    "부메랑 블레이드": "https://i.ibb.co/NAT0071/generated.png",
    "아웃백 사냥꾼의 가죽 외투": "https://i.ibb.co/NAT0072/generated.png",
    "마오리 전투 곤봉": "https://i.ibb.co/NAT0073/generated.png",
    "요정 숲의 반딧불 지팡이": "https://i.ibb.co/NAT0074/generated.png",
    "다이아몬드 광산 곡괭이": "https://i.ibb.co/NAT0075/generated.png",
    "사파리 레인저의 라이플": "https://i.ibb.co/NAT0076/generated.png",
    "전사의 가죽 방패": "https://i.ibb.co/NAT0077/generated.png",
    "황금 해안 상인의 팔찌": "https://i.ibb.co/NAT0078/generated.png",
    "마사이 전사의 창": "https://i.ibb.co/NAT0079/generated.png",
    "사바나 사자 갈기 어깨보호대": "https://i.ibb.co/NAT0080/generated.png",
    "사막 상인의 곡도": "https://i.ibb.co/NAT0081/generated.png",
    "마라케시 마법 램프": "https://i.ibb.co/NAT0082/generated.png",
    // 상점 추가 상품 (생성 그림)
    "구운 감자": "https://i.ibb.co/SHP0001/generated.png",
    "약초 차": "https://i.ibb.co/SHP0002/generated.png",
    "연습용 석궁": "https://i.ibb.co/SHP0003/generated.png",
    "나무 구슬 팔찌": "https://i.ibb.co/SHP0004/generated.png",
    "상처 치료 연고": "https://i.ibb.co/SHP0005/generated.png",
    "마력 허브": "https://i.ibb.co/SHP0006/generated.png",
    "민첩의 물약": "https://i.ibb.co/SHP0007/generated.png",
    "철 모자": "https://i.ibb.co/SHP0008/generated.png",
    "철판 부츠": "https://i.ibb.co/SHP0009/generated.png",
    "철 손목보호대": "https://i.ibb.co/SHP0010/generated.png",
    "견습 기사 갑옷": "https://i.ibb.co/SHP0011/generated.png",
    "구리 반지": "https://i.ibb.co/SHP0012/generated.png",
    "가죽 허리띠": "https://i.ibb.co/SHP0013/generated.png",
    "수정 목걸이": "https://i.ibb.co/SHP0014/generated.png",
    "정신 집중 약": "https://i.ibb.co/SHP0015/generated.png",
    "철벽의 물약": "https://i.ibb.co/SHP0016/generated.png",
    "휴대용 소형 대포": "https://i.ibb.co/SHP0017/generated.png",
    "초기형 에너지 블레이드": "https://i.ibb.co/SHP0018/generated.png",
    "강철 판금 흉갑": "https://i.ibb.co/SHP0019/generated.png",
    "정령의 로브": "https://i.ibb.co/SHP0020/generated.png",
    "철벽 방패": "https://i.ibb.co/SHP0021/generated.png",
    "도적의 두건": "https://i.ibb.co/SHP0022/generated.png",
    "탐험가의 장화": "https://i.ibb.co/SHP0023/generated.png",
    "은 반지": "https://i.ibb.co/SHP0024/generated.png",
    "마력 수정 귀걸이": "https://i.ibb.co/SHP0025/generated.png",
    "초특급 HP 포션": "https://i.ibb.co/SHP0026/generated.png",
    "초특급 MP 포션": "https://i.ibb.co/SHP0027/generated.png",
    "거인의 비약": "https://i.ibb.co/SHP0028/generated.png",
    "대현자의 비약": "https://i.ibb.co/SHP0029/generated.png",
    "투사의 가죽 갑옷": "https://i.ibb.co/SHP0030/generated.png",
    "미스릴 장갑": "https://i.ibb.co/SHP0031/generated.png",
    "미스릴 부츠": "https://i.ibb.co/SHP0032/generated.png",
    "미스릴 반지": "https://i.ibb.co/SHP0033/generated.png",
    "현자의 목걸이": "https://i.ibb.co/SHP0034/generated.png",
    "미스릴 쌍단검": "https://i.ibb.co/SHP0035/generated.png",
    "공성 투석포": "https://i.ibb.co/SHP0036/generated.png",
    "에테르 블레이드": "https://i.ibb.co/SHP0037/generated.png",
    "성은의 사제복": "https://i.ibb.co/SHP0038/generated.png",
    "미스릴 풀 플레이트": "https://i.ibb.co/SHP0039/generated.png",
    "폭풍의 투구": "https://i.ibb.co/SHP0040/generated.png",
    "뇌신의 장갑": "https://i.ibb.co/SHP0041/generated.png",
    "수호룡의 목걸이": "https://i.ibb.co/SHP0042/generated.png",
    "마나 샘의 반지": "https://i.ibb.co/SHP0043/generated.png",
    // 소모품
    "최하급 HP 포션": "https://i.ibb.co/7dckmsMV/1.png",
    "하급 HP 포션": "https://i.ibb.co/GEM0005/generated.png",
    "중급 HP 포션": "https://i.ibb.co/p6x1061S/2.png",
    "상급 HP 포션": "https://i.ibb.co/FLhVqT71/3.png",
    "최상급 HP 포션": "https://i.ibb.co/d0RXmrDH/4.png",
    "최하급 MP 포션": "https://i.ibb.co/C5hhmbWb/1.png",
    "하급 MP 포션": "https://i.ibb.co/GEM0011/generated.png",
    "중급 MP 포션": "https://i.ibb.co/7tbS30zM/2.png",
    "상급 MP 포션": "https://i.ibb.co/chRFk45B/3.png",
    "최상급 MP 포션": "https://i.ibb.co/GEM0013/generated.png",
    "엘릭서": "https://i.ibb.co/GEM0018/generated.png",
    "피로회복제": "https://i.ibb.co/GEM0036/generated.png",
    "강력한 피로회복제": "https://i.ibb.co/cSZMwD69/5.png",
    "최하급 피로회복제": "https://i.ibb.co/GEM0004/generated.png",
    "하급 피로회복제": "https://i.ibb.co/GEM0006/generated.png",
    "중급 피로회복제": "https://i.ibb.co/GEM0007/generated.png",
    "상급 피로회복제": "https://i.ibb.co/GEM0008/generated.png",
    "특급 피로회복제": "https://i.ibb.co/GEM0010/generated.png",
    "궁극의 피로회복제": "https://i.ibb.co/GEM0014/generated.png",
    "신화급 피로회복제": "https://i.ibb.co/GEM0017/generated.png",
    "활력의 물약":"https://i.ibb.co/GEM0038/generated.png",
    "해독제":"https://i.ibb.co/GEM0051/generated.png",
    "힘의 비약":"https://i.ibb.co/GEM0052/generated.png",
    "마나의 비약": "https://i.ibb.co/wrjpC0sv/4.png",
    "만병통치약":"https://i.ibb.co/GEM0034/generated.png",
    "만병통치약 (소)":"https://i.ibb.co/s9YvPHYk/Gemini-Generated-Image-f0flpmf0flpmf0fl.png",
    "화염 속성 저항 포션": "https://i.ibb.co/GEM0037/generated.png",
    "빙결 속성 저항 포션": "https://i.ibb.co/zW0b6Dvf/Gemini-Generated-Image-rljcuqrljcuqrljc.png",
    "전격 속성 저항 포션": "https://i.ibb.co/fYsnxhBn/Gemini-Generated-Image-3n24vt3n24vt3n24.png",
    "대지 속성 저항 포션": "https://i.ibb.co/1J7XGLRp/Gemini-Generated-Image-29rrw029rrw029rr.png",
    "모든 속성 저항 영약": "https://i.ibb.co/GEM0016/generated.png",
    "물리 방어 주문서": "https://i.ibb.co/GEM0045/generated.png",
    "마법 방어 주문서": "https://i.ibb.co/GEM0043/generated.png",
    "모든 속성 수호 주문서": "https://i.ibb.co/GEM0044/generated.png",
    "최하급 포획 그물":"https://i.ibb.co/My5r1njR/Gemini-Generated-Image-lfhpjllfhpjllfhp.png",
    "하급 포획 그물":"https://i.ibb.co/PZ2nn4Gp/Gemini-Generated-Image-shn15bshn15bshn1.png",
    "중급 포획 그물":"https://i.ibb.co/tpbhkwLW/Gemini-Generated-Image-vsjruyvsjruyvsjr.png",
    "상급 포획 그물":"https://i.ibb.co/SwhGkwMS/Gemini-Generated-Image-22cot722cot722co.png",
    "최상급 포획 그물":"https://i.ibb.co/GEM0053/generated.png",
    "신화급 포획 그물":"https://i.ibb.co/FPjZgNK/Gemini-Generated-Image-av5eb8av5eb8av5e.png",
    
    
    // 무기 (검류)
    "수련용 목검": "https://i.ibb.co/GEM0028/generated.png",
    "철검": "https://i.ibb.co/GEM0032/generated.png",
    "강철 검": "https://i.ibb.co/qGb8FPt/7.png",
    "아다만티움 소드": "https://i.ibb.co/GEM0029/generated.png",
    "카타나": "https://i.ibb.co/RpSgfZ4s/6.png",
    "레이피어": "https://i.ibb.co/hFCtVz9n/5.png",
    "환웅의 검 (레플리카)": "https://i.ibb.co/VcRb927S/4.png",
    "각궁": "https://i.ibb.co/0jm72MhS/2.png",
    "두정갑": "https://i.ibb.co/cSM290NW/3.png",
    "엑스칼리버 (모조품)":"https://i.ibb.co/ns3rJgr5/1.png",
    "츠바 이핸더":"https://i.ibb.co/cKXCJH1x/11.png",
    "듀란달 (파편)":"https://i.ibb.co/yFYxPXQw/10.png",
    "코페쉬":"https://i.ibb.co/1f9Xhhpq/9.png",
    "마왕의 검":"https://i.ibb.co/RGBMBbwg/8.png",
    "마왕의 검 (레플리카)":"https://i.ibb.co/RGBMBbwg/8.png",
    "쿠사나기의 검":"https://i.ibb.co/M5BJ10tx/7.png",


    
    // 무기 (둔기/도끼)
    "나무 몽둥이": "https://i.ibb.co/GEM0057/generated.png",
    "철퇴 (Mace)": "https://i.ibb.co/GEM0059/generated.png",
    "워해머": "https://i.ibb.co/GEM0058/generated.png",
    "골든 해머": "https://i.ibb.co/GEM0056/generated.png",
    "나무 도끼": "https://i.ibb.co/GEM0062/generated.png",
    "철도끼": "https://i.ibb.co/GEM0065/generated.png",
    "배틀 액스": "https://i.ibb.co/GEM0064/generated.png",
    "드래곤 슬레이어 (Axe)":"https://i.ibb.co/GEM0063/generated.png",
    "전투용 아이스 도끼":"https://i.ibb.co/bMZC0v4g/Kakao-Talk-20251224-125511292-02.png",
    //무기 (근접)
    "철제 너클": "https://i.ibb.co/GEM0070/generated.png",
    "기본 격투 장갑":"https://i.ibb.co/GEM0066/generated.png",
    "스파이크 너클":"https://i.ibb.co/GEM0068/generated.png",
    "다이아몬드 너클":"https://i.ibb.co/GEM0067/generated.png",
    "타이탄의 건틀릿":"https://i.ibb.co/GEM0071/generated.png",
    // 무기 (창/원거리)
    "나무 창": "https://i.ibb.co/GEM0072/generated.png",
    "철창": "https://i.ibb.co/GEM0076/generated.png",
    "강철 창": "https://i.ibb.co/mdrgyVz/8.png",
    "미스릴 스피어": "https://i.ibb.co/GEM0073/generated.png",
    "청룡언월도":"https://i.ibb.co/7dPnS6Kd/Kakao-Talk-20251224-125511292-03.png",
    "나무 활": "https://i.ibb.co/GEM0077/generated.png",
    "철활": "https://i.ibb.co/GEM0081/generated.png",
    "강철 활": "https://i.ibb.co/d0q4HSQ5/3.png",
    "롱보우":"https://i.ibb.co/GEM0078/generated.png",
    "엘프의 명궁": "https://i.ibb.co/GEM0079/generated.png",
    "플린트락 권총": "https://i.ibb.co/1tQhtqkk/2.png",
    "머스킷 소총": "https://i.ibb.co/pBt0cgwh/5.png",
    "철제 석궁":"https://i.ibb.co/GEM0085/generated.png",
    "헤비 크로스보우":"https://i.ibb.co/GEM0086/generated.png",
    "연발 석궁":"https://i.ibb.co/GEM0083/generated.png",
    "저격용 레일건 (프로토타입)":"https://i.ibb.co/mx11nPw/target-10-prototype-railgun.jpg",
    "프로토타입 레일건":"https://i.ibb.co/GEM0088/generated.png",
    "철 수리검":"https://i.ibb.co/GEM0091/generated.png",
    "폭발 표창":"https://i.ibb.co/GEM0092/generated.png",
    "강철 표창":"https://i.ibb.co/cSsfXy5N/3.png",
    "피스메이커":"https://i.ibb.co/LDt6vW0W/Kakao-Talk-20251224-125511292-01.png",
    "프로토타입 레일걸":"https://i.ibb.co/GEM0089/generated.png",
    "정밀 공학 라이플":"https://i.ibb.co/GEM0094/generated.png",
    // 무기 (마법/기타)
    "낡은 나무 지팡이": "https://i.ibb.co/PzmWXLdG/4.png",
    "떡갈나무 지팡이": "https://i.ibb.co/GEM0097/generated.png",
    "마법사의 지팡이": "https://i.ibb.co/GEM0098/generated.png",
    "대현자의 지팡이": "https://i.ibb.co/GEM0096/generated.png",
    "입문용 마법서": "https://i.ibb.co/GEM0049/generated.png",
    "견습 마법서": "https://i.ibb.co/35tcVwdj/3.png",
    "원소 마법서": "https://i.ibb.co/GEM0048/generated.png",
    "금단의 마도서": "https://i.ibb.co/GEM0042/generated.png",
    
    //보조무기
    "패링 대거": "https://i.ibb.co/GEM0103/generated.png",
    "마나석":"https://i.ibb.co/8LwZ59H1/1.png",
    "녹슨 단도":"https://i.ibb.co/C3wYMdWH/2.png",
    "대거 (보조)":"https://i.ibb.co/GEM0100/generated.png",
    "마력의 구슬":"https://i.ibb.co/GEM0104/generated.png",
    "앙크 부적": "https://i.ibb.co/GEM0105/generated.png",
    // 방어구
    "천 옷": "https://i.ibb.co/GEM0111/generated.png",
    "가죽 갑옷": "https://i.ibb.co/dRJr9BC/1.png",
    "사슬 갑옷": "https://i.ibb.co/GEM0107/generated.png",
    "판금 갑옷 (Plate)": "https://i.ibb.co/GEM0112/generated.png",
    "나무 방패": "https://i.ibb.co/GEM0114/generated.png",
    "라운드 실드": "https://i.ibb.co/GEM0115/generated.png",
    "카이트 실드": "https://i.ibb.co/GEM0116/generated.png",
    "타워 실드":"https://i.ibb.co/GEM0117/generated.png",
    "천 모자": "https://i.ibb.co/GEM0122/generated.png",
    "가죽 투구": "https://i.ibb.co/Xfnsyh5J/1.png",
    "강철 투구": "https://i.ibb.co/GEM0118/generated.png",
    "미스릴 투구":"https://i.ibb.co/GEM0119/generated.png",
    "마법사의 로브": "https://i.ibb.co/GEM0124/generated.png",
     "아크메이지 로브": "https://i.ibb.co/GEM0125/generated.png",
    "천 신발": "https://i.ibb.co/GEM0132/generated.png",
    "가죽 부츠": "https://i.ibb.co/fz7SNcmz/2.png",
    "강철 부츠": "https://i.ibb.co/GEM0127/generated.png",
    "겨울 코트": "https://i.ibb.co/vMYtrLQ/Gemini-Generated-Image-pv9678pv9678pv96.png",
    "윙 부츠": "https://i.ibb.co/GEM0131/generated.png",
    "가죽 장갑": "https://i.ibb.co/Xx9gCGHh/Gemini-Generated-Image-1a1d6z1a1d6z1a1d.png",
    "무녀복":"https://i.ibb.co/MywPs9W4/Gemini-Generated-Image-bgf8e9bgf8e9bgf8.png",
    "보안관 뱃지":"https://i.ibb.co/CKB82QLc/Gemini-Generated-Image-ryuu5lryuu5lryuu.png",
    "오우거 건틀릿": "https://i.ibb.co/5xssZdpH/Gemini-Generated-Image-lm750tlm750tlm75.png",
    "천 장갑":"https://i.ibb.co/v6tW0qgM/Gemini-Generated-Image-txfgd2txfgd2txfg.png",
    "강철 건틀릿":"https://i.ibb.co/JFQk0L3r/Gemini-Generated-Image-w9xvniw9xvniw9xv.png",
    "현자의 돌 (파편)":"https://i.ibb.co/GEM0136/generated.png",
    "암살자의 단도":"https://i.ibb.co/LGXFKQ9/Gemini-Generated-Image-12gsng12gsng12gs-1.png",
    "돌 부적":"https://i.ibb.co/HZQsTzH/Gemini-Generated-Image-j5bijcj5bijcj5bi.png",
    "돌멩이 주머니":"https://i.ibb.co/Vpt87K2C/Gemini-Generated-Image-etir5vetir5vetir.png",
    "여행용 육포":"https://i.ibb.co/VWynqyyT/Gemini-Generated-Image-s405yls405yls405.png",
    "마른 빵":"https://i.ibb.co/bjnP4hb4/Gemini-Generated-Image-iwx3isiwx3isiwx3.png",
    "보급형 붕대":"https://i.ibb.co/0RSnpQR6/Gemini-Generated-Image-ggej75ggej75ggej.png",
    //추가
    "천사의 날개 신발":"https://i.ibb.co/8DBbN4hs/Gemini-Generated-Image-ble476ble476ble4.png",
    "천국의 활":"https://i.ibb.co/8Dhk1YvR/Kakao-Talk-20251224-165533407-05.png",
    "아다만티움 갑옷":"https://i.ibb.co/GEM0109/generated.png",
    "이지스의 방패":"https://i.ibb.co/GEM0137/generated.png",
    "절대 반지의 파편":"https://i.ibb.co/GEM0041/generated.png",
    
    // 심야 암시장 고대 보물함 전용 장비 이미지 매핑
    "[전설] 고대 암흑의 마법도": "https://i.ibb.co/LXTw2Bmk/Kakao-Talk-20260105-221438797-01.png",
    "[전설] 그림자 사신의 흉갑": "https://i.ibb.co/1BzsCst/Kakao-Talk-20260105-221438797-04.png",
    "[전설] 흑요석 용의 가호 목걸이": "https://i.ibb.co/GEM0027/generated.png",
    "[에픽] 심연 기사의 중갑": "https://i.ibb.co/RGqxb6kx/Gemini-Generated-Image-n56nd8n56nd8n56n.png",
    "[에픽] 어둠의 추적자 단검": "https://i.ibb.co/8gc7BCs8/Gemini-Generated-Image-t0mu6tt0mu6tt0mu.png",
    "[에픽] 황천의 마력 반지": "https://i.ibb.co/GEM0026/generated.png",
    "[유니크] 고대 지하도시 장검": "https://i.ibb.co/ZpTVjmQZ/Gemini-Generated-Image-7k1m5e7k1m5e7k1m.png",
    "[유니크] 어둠 서린 가죽 튜닉": "https://i.ibb.co/pr6MWmK2/target-08-shadow-leather_tunic.jpg",
    "어둠 서린 가죽 튜닉": "https://i.ibb.co/pr6MWmK2/target-08-shadow-leather_tunic.jpg",
    "[유니크] 밀수꾼의 행운 나침반": "https://i.ibb.co/1GCj1Rx4/Gemini-Generated-Image-zexal1zexal1zexa.png",
    "[레어] 심연 암석 망치": "https://i.ibb.co/8DXCnWkm/Gemini-Generated-Image-5ec4um5ec4um5ec4.png",
    "[레어] 그림자 보행자 경갑": "https://i.ibb.co/8LNt6rRV/target-09-shadow-walker_greaves.jpg",
    "그림자 보행자 경갑": "https://i.ibb.co/8LNt6rRV/target-09-shadow-walker_greaves.jpg",
    "[레어] 어둠의 호신 부적": "https://i.ibb.co/GEM0025/generated.png",
    
    // 몬스터 및 전리품 이미지 맵
    "산삼 뿌리": "https://i.ibb.co/TMvKnYfM/Gemini-Generated-Image-th72oith72oith72.png",
    "작은 뼛조각": "https://i.ibb.co/bM0MTqn6/Gemini-Generated-Image-k1mtjuk1mtjuk1mt.png",
    "환도": "https://i.ibb.co/k2Hsg3YZ/Gemini-Generated-Image-1k8zi91k8zi91k8z.png",
    "해태의 앞발톱": "https://i.ibb.co/vrXzgj4/Gemini-Generated-Image-3ezryc3ezryc3ezr.png",
    "벽조목 조각": "https://i.ibb.co/4nL2mBqs/Gemini-Generated-Image-ablvnwablvnwablv.png",
    "도깨비 방망이 조각": "https://i.ibb.co/GvYpZYSN/Gemini-Generated-Image-4vg2vw4vg2vw4vg2.png",
    "오색 비단": "https://i.ibb.co/Z6BkFRLS/Gemini-Generated-Image-7xebn37xebn37xeb.png",
    "여우 구슬": "https://i.ibb.co/hF4wpZNH/Gemini-Generated-Image-hjk2xhjk2xhjk2xh.png",
    "불가사리의 쇠조각": "https://i.ibb.co/xt3qLyNS/Gemini-Generated-Image-wz7ms7wz7ms7wz7m.png",
    "두정갑 파편": "https://i.ibb.co/Z1c64DsH/Gemini-Generated-Image-7yb6dk7yb6dk7yb6.png",
    "청룡의 역린검": "https://i.ibb.co/ksR236f9/Gemini-Generated-Image-rub865rub865rub8.png",
    "백호의 발톱 너클": "https://i.ibb.co/wrFMHBqn/Gemini-Generated-Image-89jws089jws089jw.png",
    "해태의 수호 방패": "https://i.ibb.co/DgV77n9G/Gemini-Generated-Image-wy5go9wy5go9wy5g.png",
    "사인검": "https://i.ibb.co/hRPdwHMP/Gemini-Generated-Image-1lu7sk1lu7sk1lu7.png",
    "화룡의 창": "https://i.ibb.co/CKN8472S/Gemini-Generated-Image-hzi6bbhzi6bbhzi6.png",
    "부서진 갓": "https://i.ibb.co/s9RqfwJp/Gemini-Generated-Image-u31nbvu31nbvu31n.png",
    "어둑시니의 눈물": "https://i.ibb.co/Fbp6Hd3T/Gemini-Generated-Image-tw2z9wtw2z9wtw2z.png",
    "귀면와 조각": "https://i.ibb.co/bM84k7r2/Gemini-Generated-Image-xnv46axnv46axnv4.png",
    "주작의 활": "https://i.ibb.co/r262qSyJ/Gemini-Generated-Image-9uyi5s9uyi5s9uyi.png",
    "영롱한 노리개": "https://i.ibb.co/k6r00nKh/Gemini-Generated-Image-139nop139nop139n.png",
    "화랑의 부러진 활": "https://i.ibb.co/hnS1dqb/Gemini-Generated-Image-9lqn0z9lqn0z9lqn.png",
    "사령의 부적": "https://i.ibb.co/9kddgYft/Gemini-Generated-Image-99nbg199nbg199nb.png",
    "무령왕릉 금제 관장식": "https://i.ibb.co/27pCNtct/Gemini-Generated-Image-v5xzokv5xzokv5xz.png",
    "거상 김만덕의 장부": "https://i.ibb.co/qYDd5mft/Gemini-Generated-Image-5ia2575ia2575ia2.png",
    "각시탈": "https://i.ibb.co/whQn4WSN/Gemini-Generated-Image-f34kl4f34kl4f34k.png",
    "불고기 도시락": "https://i.ibb.co/TBPPcMQv/Gemini-Generated-Image-e6gy3be6gy3be6gy.png",
    "강철이의 비늘": "https://i.ibb.co/pB2Rsn5x/Gemini-Generated-Image-fohwaffohwaffohw.png",
    "천년 묵은 산삼": "https://i.ibb.co/pvJ9Y5BW/Gemini-Generated-Image-8h7rzw8h7rzw8h7r.png",
    "마력석": "https://i.ibb.co/LzN2nMJx/Gemini-Generated-Image-ot9wlfot9wlfot9w.png",
    "희귀한 보석": "https://i.ibb.co/kN3MjSm/Gemini-Generated-Image-cmj8pmcmj8pmcmj8.png",
    "상급 포션 세트": "https://i.ibb.co/Lhnm5v1R/Gemini-Generated-Image-73pxa73pxa73pxa7.png",
    "용사의 증표": "https://i.ibb.co/PZdTg3K3/Gemini-Generated-Image-meuc59meuc59meuc.png",
    "보스 영혼석": "https://i.ibb.co/84zHFCyt/Gemini-Generated-Image-nbsdr6nbsdr6nbsd.png",
    "고대 문서": "https://i.ibb.co/XxVPH4F3/Gemini-Generated-Image-8hr48v8hr48v8hr4.png",
    "드래곤의 비늘": "https://i.ibb.co/5hqNrm16/Gemini-Generated-Image-j5fc6lj5fc6lj5fc.png",
    "가죽 조각": "https://i.ibb.co/CpVkKTB9/Gemini-Generated-Image-ozfn11ozfn11ozfn.png",
    "작은 돌": "https://i.ibb.co/mF5Lcp0j/Gemini-Generated-Image-loawr9loawr9loaw.png",
    "짐승의 가죽": "https://i.ibb.co/zTpv2tS4/Gemini-Generated-Image-hyb4kbhyb4kbhyb4.png",
    "날카로운 이빨": "https://i.ibb.co/NgRk4hgq/Gemini-Generated-Image-8adowo8adowo8ado.png",
    "고기": "https://i.ibb.co/SwJfJ5XV/Gemini-Generated-Image-fz4p7ufz4p7ufz4p.png",
    "야수의 발톱": "https://i.ibb.co/RG0D0X9q/Gemini-Generated-Image-6fs6ct6fs6ct6fs6.png",
    "부러진 뼈": "https://i.ibb.co/RTwjMSx9/Gemini-Generated-Image-l8j9iml8j9iml8j9.png",
    "저주받은 천": "https://i.ibb.co/pv69W1jn/Gemini-Generated-Image-pp0s7mpp0s7mpp0s.png",
    "해골 반지": "https://i.ibb.co/xVjCbw7/Gemini-Generated-Image-na3aj9na3aj9na3a.png",
    "어둠의 정수": "https://i.ibb.co/MxYj9Y4f/Gemini-Generated-Image-1qcd0q1qcd0q1qcd.png",
    "슬라임 젤리": "https://i.ibb.co/353hrGXj/Gemini-Generated-Image-svpa3dsvpa3dsvpa.png",
    "끈적한 액체": "https://i.ibb.co/93109NKs/Gemini-Generated-Image-pc7kjwpc7kjwpc7k.png",

    // [확장 신규 아이템 이미지 매핑]
    "은장도": "https://i.ibb.co/GEM0031/generated.png",
    "바람의 단궁": "https://i.ibb.co/GEM0055/generated.png",
    "경량 가죽 너클": "https://i.ibb.co/JWXCq217/5.png",
    "훈련용 목봉": "https://i.ibb.co/GEM0061/generated.png",
    "수련용 단창": "https://i.ibb.co/GEM0074/generated.png",
    "초급 마법 지팡이": "https://i.ibb.co/GEM0099/generated.png",
    "가죽 방패": "https://i.ibb.co/7xdmfNt2/9.png",
    "견습 마법사 의복": "https://i.ibb.co/xRg13p6/Gemini-Generated-Image-pphuljpphuljpphu.png",
    
    "바람의 레이피어": "https://i.ibb.co/GEM0054/generated.png",
    "가시 철퇴": "https://i.ibb.co/QFwcSGBC/6.png",
    "쌍날 전도끼": "https://i.ibb.co/b5KLzxFN/6.png",
    "정밀 석궁": "https://i.ibb.co/GEM0084/generated.png",
    "화염 너클": "https://i.ibb.co/4wVHS2rq/3.png",
    "화염의 지팡이": "https://i.ibb.co/zVWhhY9z/5.png",
    "빙결의 지팡이": "https://i.ibb.co/4nQznZKv/4.png",
    "독 수리검": "https://i.ibb.co/GEM0090/generated.png",
    "리볼버 피스톨": "https://i.ibb.co/43MWds6/7.png",
    "화염 수정구": "https://i.ibb.co/zVYMFS6z/2.png",
    "독에 젖은 단검": "https://i.ibb.co/GEM0101/generated.png",
    "철제 환영 투구": "https://i.ibb.co/GEM0123/generated.png",
    "바람의 가죽 부츠": "https://i.ibb.co/GEM0129/generated.png",
    "정밀한 사냥꾼 장갑": "https://i.ibb.co/GEM0133/generated.png",
    "룬 문양 반지": "https://i.ibb.co/35yMc1WV/Kakao-Talk-20251224-165703403.png",

    "용혈검": "https://i.ibb.co/GEM0030/generated.png",
    "적염의 창": "https://i.ibb.co/GEM0075/generated.png",
    "파쇄의 해머": "https://i.ibb.co/GEM0060/generated.png",
    "질풍의 건틀릿": "https://i.ibb.co/GEM0069/generated.png",
    "정령의 활": "https://i.ibb.co/GEM0080/generated.png",
    "흑철 연발 석궁": "https://i.ibb.co/GEM0087/generated.png",
    "환영 표창": "https://i.ibb.co/GEM0093/generated.png",
    "장전식 쇼트건": "https://i.ibb.co/GEM0082/generated.png",
    "뇌전의 지팡이": "https://i.ibb.co/GEM0095/generated.png",
    "플라즈마 커터": "https://i.ibb.co/1DgJ8cm/6.png",
    "암흑의 마도서": "https://i.ibb.co/GEM0047/generated.png",
    "기사단의 철방패": "https://i.ibb.co/GEM0113/generated.png",
    "은빛 패링 대거": "https://i.ibb.co/GEM0102/generated.png",
    "은빛 사슬 갑옷": "https://i.ibb.co/GEM0110/generated.png",
    "지혜의 서클릿": "https://i.ibb.co/GEM0121/generated.png",
    "신속의 깃털 부츠": "https://i.ibb.co/GEM0130/generated.png",
    "마력 증폭 장갑": "https://i.ibb.co/GEM0134/generated.png",
    "수호의 아뮬렛": "https://i.ibb.co/GEM0050/generated.png",
    "광명의 펜던트": "https://i.ibb.co/MydZ27sy/Gemini-Generated-Image-e26aeme26aeme26a.png",
    "특급 HP 포션": "https://i.ibb.co/GEM0009/generated.png",
    "특급 MP 포션": "https://i.ibb.co/GEM0012/generated.png",
    "공격력 강화 주문서": "https://i.ibb.co/8gmGQGzD/Gemini-Generated-Image-9tfrwj9tfrwj9tfr.png",
    "방어력 강화 주문서": "https://i.ibb.co/RTWm7gY7/Gemini-Generated-Image-ubpe0lubpe0lubpe.png",
    "신속의 도핑약": "https://i.ibb.co/FThpY9q/Gemini-Generated-Image-8o5ck98o5ck98o5c.png",

    "서리한": "https://i.ibb.co/MyNxL1N1/2.png",
    "빛의 성검": "https://i.ibb.co/N5bSDBt/3.png",
    "신뇌의 창": "https://i.ibb.co/7xLfV3xX/1.png",
    "대지의 울림 해머": "https://i.ibb.co/gLTWSHL2/4.png",
    "광전사의 도끼": "https://i.ibb.co/G4Zt9Gnb/4.png",
    "신마의 권갑": "https://i.ibb.co/dsyvRKDP/5.png",
    "태양의 각궁": "https://i.ibb.co/hJXxvXPQ/6.png",
    "신성한 발리스타": "https://i.ibb.co/v6Tt1NkN/4.png",
    "마공 라이플": "https://i.ibb.co/S4zRD0Nv/Kakao-Talk-20251224-170321153.png",
    "흑철 대포": "https://i.ibb.co/GEM0138/generated.png",
    "마도 파동포": "https://i.ibb.co/qMsY1wtL/7.png",
    "성스러운 지팡이": "https://i.ibb.co/cS8MZnY2/11.png",
    "소환사의 전서": "https://i.ibb.co/GEM0046/generated.png",
    "천상 지식의 서": "https://i.ibb.co/jkkHZGjQ/8.png",
    "용비늘 방패": "https://i.ibb.co/L3124bg/9.png",
    "심연의 마정구": "https://i.ibb.co/DHjq0KQ8/10.png",
    "불멸의 이지스": "https://i.ibb.co/mCWSXPpC/Kakao-Talk-20251224-165703403-01.png",
    "칠흑의 암살자 의복": "https://i.ibb.co/GEM0126/generated.png",
    "드래곤 비늘 갑옷": "https://i.ibb.co/GEM0106/generated.png",
    "성기사의 흉갑": "https://i.ibb.co/GEM0108/generated.png",
    "용의 뿔 왕관": "https://i.ibb.co/GEM0120/generated.png",
    "거인의 강철 부츠": "https://i.ibb.co/GEM0128/generated.png",
    "용인 건틀릿": "https://i.ibb.co/GEM0135/generated.png",
    "심연의 목걸이": "https://i.ibb.co/GEM0039/generated.png",
    "전설의 행운 반지": "https://i.ibb.co/GEM0040/generated.png",
    "용의 심장 보석": "https://i.ibb.co/KpL5k28P/Gemini-Generated-Image-iki55giki55giki5.png",
    "용의 피": "https://i.ibb.co/GEM0035/generated.png",
    "마력 회복 영약": "https://i.ibb.co/GEM0015/generated.png",

    // 국가 특산 확장
    "백두산의 기운이 담긴 도검": "https://i.ibb.co/1B6g474/1.png",
    "삼국시대 장수의 구각갑": "https://i.ibb.co/sdVM8mBh/15-7.png",
    "특수부대 전투 조끼": "https://i.ibb.co/WWgWnXcS/15-6.png",
    "전술 스나이퍼 건": "https://i.ibb.co/svzTGcBX/15-4.png",
    "왕실 근위대의 장검": "https://i.ibb.co/MkmTnfQb/16.png",
    "원탁의 기사 세이버": "https://i.ibb.co/0yCqWLsf/15-5.png",
    "요도 무라마사": "https://i.ibb.co/qYT539pp/15-2.png",
    "닌자 닌구 조끼": "https://i.ibb.co/f5fdrCR/15.png",
    "여포의 방천화극": "https://i.ibb.co/49vfGqZ/18.png",
    "비단 무협 도포": "https://i.ibb.co/B2kvFQL4/17.png",
    "왕실 펜싱검": "https://i.ibb.co/39gYLD3s/15-3.png",
    "태양왕의 비단 의복": "https://i.ibb.co/Q7GMBtcQ/15.png",
    "라인하르트의 전신 갑옷": "https://i.ibb.co/cRz3yBr/14.png",
    "철혈 정밀 대포": "https://i.ibb.co/r2DfgQh1/13.png",
    "혹한의 체인메일": "https://i.ibb.co/k2pmLR8h/12.png",
    "시베리아 모피 모자": "https://i.ibb.co/qMNhxyZ5/11.png",
    "파라오의 골든 핑거링": "https://i.ibb.co/DDLNQm11/10.png",
    "스핑크스의 부적": "https://i.ibb.co/PZJ4yvtc/9.png",
    "제국 근위대 제복": "https://i.ibb.co/k6SSFLJC/7.png",
    "마황의 왕관": "https://i.ibb.co/wZSnWy46/2.png",
    "영혼 흡수 단검": "https://i.ibb.co/LD9jMWt1/8.png",
    "사망의 유골 왕관": "https://i.ibb.co/zW9sgwJt/1.png",
    "세계수의 가지 지팡이": "https://i.ibb.co/B5KGxZ8K/4.png",
    "요정왕의 서클릿": "https://i.ibb.co/S74cNBfG/3.png",
    "야수왕의 가죽 벨트": "https://i.ibb.co/HTmmrrxG/5.png",
    "투기장 챔피언 너클": "https://i.ibb.co/k2TF5s7r/6.png",
    "연미복 (무투복)": `${(((import.meta as any).env?.BASE_URL as string) || '/').replace(/\/?$/, '/')}assets/visuals/items/item_martial_suit.png`,
    "세계수의 이슬": `${(((import.meta as any).env?.BASE_URL as string) || '/').replace(/\/?$/, '/')}assets/visuals/items/item_world_tree_dew.png`,
    "엘프의 은총": `${(((import.meta as any).env?.BASE_URL as string) || '/').replace(/\/?$/, '/')}assets/visuals/items/item_elf_grace.png`,
    "투사의 훈장": `${(((import.meta as any).env?.BASE_URL as string) || '/').replace(/\/?$/, '/')}assets/visuals/items/item_champion_medal.png`,
    "야수의 심장": `${(((import.meta as any).env?.BASE_URL as string) || '/').replace(/\/?$/, '/')}assets/visuals/items/item_beast_heart.png`,
    "암시장 유통 마정석 묶음": `${(((import.meta as any).env?.BASE_URL as string) || '/').replace(/\/?$/, '/')}assets/visuals/items/item_bm_crystal_bundle.png`,
    "농축 마석 보따리": `${(((import.meta as any).env?.BASE_URL as string) || '/').replace(/\/?$/, '/')}assets/visuals/items/item_bm_stone_pouch.png`,
    "희귀 신력꽃 포장 상자": `${(((import.meta as any).env?.BASE_URL as string) || '/').replace(/\/?$/, '/')}assets/visuals/items/item_bm_flower_box.png`,
    "희귀 심연 광석 묶음": `${(((import.meta as any).env?.BASE_URL as string) || '/').replace(/\/?$/, '/')}assets/visuals/items/item_bm_ore_bundle.png`
};

export const getFallbackImage = (type: string, weaponType?: string) => {
    if (type === 'Weapon' || type.includes('Weapon')) {
        if (weaponType === 'Sword') return "https://i.ibb.co/qGb8FPt/7.png";
        if (weaponType === 'Bow') return "https://i.ibb.co/0jm72MhS/2.png";
        if (weaponType === 'Axe') return "https://i.ibb.co/G4Zt9Gnb/4.png";
        if (weaponType === 'Blunt') return "https://i.ibb.co/QFwcSGBC/6.png";
        // 종류를 모르는 무기는 기본 검 그림 (예전 교차 무기 로고는 너무 밋밋했다)
        return "https://i.ibb.co/qGb8FPt/7.png";
    }
    if (type === 'SubWeapon') return "https://i.ibb.co/mCWSXPpC/Kakao-Talk-20251224-165703403-01.png";
    if (type === 'Body' || type.includes('Armor')) return "https://i.ibb.co/dRJr9BC/1.png";
    if (type === 'Head') return "https://i.ibb.co/cSM290NW/3.png";
    if (type === 'Feet') return "https://i.ibb.co/8DBbN4hs/Gemini-Generated-Image-ble476ble476ble4.png";
    if (type === 'Hand') return "https://i.ibb.co/sv9KMmM6/Gemini-Generated-Image-wwlb0uwwlb0uwwlb.png";
    if (type === 'Accessory') return "https://i.ibb.co/35yMc1WV/Kakao-Talk-20251224-165703403.png";
    if (type.includes('Consumable')) return "https://i.ibb.co/7dckmsMV/1.png";
    return "https://i.ibb.co/6RsrXBZW/image.png";
};

export const getItemDisplayImageUrl = (item?: Partial<Item> | string | null): string => {
    if (!item) return "https://i.ibb.co/6RsrXBZW/image.png";
    if (typeof item === 'string') {
        const registered = getRegisteredItemImage(item);
        if (registered) return registered;
        return ITEM_IMAGE_MAP[item] || "https://i.ibb.co/6RsrXBZW/image.png";
    }
    if (item.name) {
        const registered = getRegisteredItemImage(item.name);
        if (registered) return registered;
        if (ITEM_IMAGE_MAP[item.name]) return ITEM_IMAGE_MAP[item.name];
    }
    if (item.visualUrl && !isFallbackVisualUrl(item.visualUrl)) return item.visualUrl.trim();
    if (item.imageUrl && !isFallbackVisualUrl(item.imageUrl)) return item.imageUrl.trim();
    return getFallbackImage(item.type || '', item.weaponType);
};

// Items Generation Helper
const createShopItem = (name: string, type: Item['type'], rarity: ItemRarity, cost: number, desc: string, stats?: any, options?: string[], stock?: number, weaponType?: WeaponType, elementalType?: string, reputationReq?: any, reputationPriceMod?: any): Item => {
    const item: Item = {
        name, type, rarity, description: desc, stats, secondaryOptions: options, enhancement: 0, stock: stock, weaponType, elementalType, price: cost, reputationReq, reputationPriceMod
    };
    item.imageUrl = getRegisteredItemImage(name) || ITEM_IMAGE_MAP[name] || getFallbackImage(type, weaponType);
    return item;
};

// --- BASE ITEM SETS (Cumulative Logic) ---

const TIER_1_GENERAL = [
    createShopItem("최하급 HP 포션", "Consumable", ItemRarity.NORMAL, 300, "HP 50 회복", undefined, ["HP 50 회복"], 999),
    createShopItem("최하급 MP 포션", "Consumable", ItemRarity.NORMAL, 300, "MP 30 회복", undefined, ["MP 30 회복"], 999),
    createShopItem("피로회복제", "Consumable", ItemRarity.NORMAL, 80000, "복용 시 피로도를 30 회복(감소)시키는 활력 물약", undefined, ["피로도 30 감소"], 999),
    createShopItem("보급형 붕대", "Consumable", ItemRarity.NORMAL, 200, "출혈 상태이상 제거", undefined, ["상태이상 해제(출혈)"], 999),
    createShopItem("마른 빵", "Consumable", ItemRarity.NORMAL, 50, "HP 10 회복", undefined, ["HP 10 회복"], 999),
    createShopItem("최하급 포획 그물", "Consumable", ItemRarity.NORMAL, 5000, "레벨 30까지의 몬스터를 포획 가능하다.(몬스터 사육소 있어야 가능)", undefined, ["몬스터 포획(30)"], 999),
    createShopItem("하급 포획 그물", "Consumable", ItemRarity.MAGIC, 50000, "레벨 70까지의 몬스터를 포획 가능하다.(몬스터 사육소 있어야 가능)", undefined, ["몬스터 포획(70)"], 999),
    createShopItem("중급 포획 그물", "Consumable", ItemRarity.RARE, 100000, "레벨 120까지의 몬스터를 포획 가능하다.(몬스터 사육소 있어야 가능)", undefined, ["몬스터 포획(120)"], 999),
    createShopItem("상급 포획 그물", "Consumable", ItemRarity.UNIQUE, 500000, "레벨 200까지의 몬스터를 포획 가능하다.(몬스터 사육소 있어야 가능)", undefined, ["몬스터 포획(200)"], 999),
    createShopItem("최상급 포획 그물", "Consumable", ItemRarity.LEGENDARY, 1000000, "레벨 300까지의 몬스터를 포획 가능하다.(몬스터 사육소 있어야 가능)", undefined, ["몬스터 포획(300)"], 999),
];

const TIER_1_WEAPONS = [
    createShopItem("수련용 목검", "Weapon", ItemRarity.NORMAL, 500, "나무로 깎은 검", { str: 2 }, ["물리 공격력 +1"], 999, 'Sword'),
    createShopItem("나무 창", "Weapon", ItemRarity.NORMAL, 550, "끝을 뾰족하게 깎은 나무 창", { str: 2 }, ["agi +2"], 999, 'Spear'),
    createShopItem("나무 몽둥이", "Weapon", ItemRarity.NORMAL, 400, "단단한 나무 몽둥이", { str: 3 }, ["물리 공격력 +2"], 999, 'Blunt'),
    createShopItem("나무 도끼", "Weapon", ItemRarity.NORMAL, 600, "나무를 벨 때 쓰는 도끼", { str: 3 }, ["치명타 확률 +1%"], 999, 'Axe'),
    createShopItem("나무 활", "Weapon", ItemRarity.NORMAL, 700, "탄력이 적은 나무 활", { agi: 2 }, ["물리 명중률 +1%"], 999, 'Bow'),
    createShopItem("돌멩이 주머니", "Weapon", ItemRarity.NORMAL, 200, "던기기 좋은 돌멩이들", { agi: 1 }, ["물리 공격력 +1"], 999, 'Thrown'),
    createShopItem("낡은 나무 지팡이", "Weapon", ItemRarity.NORMAL, 600, "마력이 아주 조금 느껴지는 나뭇가지", { int: 2 }, ["마법 공격력 +1"], 999, 'Staff'),
    createShopItem("기본 격투 장갑", "Weapon", ItemRarity.NORMAL, 400, "손을 보호하는 천 장갑", { str: 1, agi: 1 }, ["AGI +1"], 999, 'Knuckle'),
        createShopItem("돌 부적", "SubWeapon", ItemRarity.NORMAL, 500, "행운을 비는 돌", { wis: 1 }, ["마법 방어력 +1"], 999, 'Orb'),
    createShopItem("녹슨 단도", "SubWeapon", ItemRarity.NORMAL, 450, "보조용 단도", { str: 1 }, ["agi +1"], 999, 'SubSword'),
    createShopItem("입문용 마법서", "Weapon", ItemRarity.NORMAL, 800, "기초 마법 이론이 적힌 책", { int: 2, wis: 1 }, ["MP +1%"], 999, 'Grimoire'),
];

const TIER_1_ARMOR = [
    createShopItem("천 옷", "Body", ItemRarity.NORMAL, 500, "거친 천으로 만든 옷", { def: 1 }, ["물리 방어력 +1"], 999),
    createShopItem("천 모자", "Head", ItemRarity.NORMAL, 300, "햇빛을 가리는 모자", { def: 1 }, [], 999),
    createShopItem("천 신발", "Feet", ItemRarity.NORMAL, 300, "발을 감싸는 천", { agi: 1 }, [], 999),
    createShopItem("천 장갑", "Hand", ItemRarity.NORMAL, 200, "얇은 장갑", { def: 1 }, [], 999),
    createShopItem("나무 방패", "SubWeapon", ItemRarity.NORMAL, 400, "나무 판자를 덧댄 방패", { def: 2 }, ["물리 방어력 +1"], 999, 'Shield'),
];

const TIER_2_GENERAL = [
    createShopItem("하급 HP 포션", "Consumable", ItemRarity.NORMAL, 1000, "HP 200 회복", undefined, ["HP 200 회복"], 200),
    createShopItem("하급 MP 포션", "Consumable", ItemRarity.NORMAL, 1200, "MP 100 회복", undefined, ["MP 100 회복"], 200),
    createShopItem("강력한 피로회복제", "Consumable", ItemRarity.MAGIC, 250000, "복용 시 피로도를 50 회복(감소)시키는 농축 활력 영약", undefined, ["피로도 50 감소"], 200),
    createShopItem("해독제", "Consumable", ItemRarity.NORMAL, 1500, "중독 상태이상 제거", undefined, ["상태이상 해제(중독)"], 100),
    createShopItem("여행용 육포", "Consumable", ItemRarity.NORMAL, 500, "HP 50 회복", undefined, ["HP 50 회복"], 200),
];

const TIER_2_WEAPONS = [
    createShopItem("철검", "Weapon", ItemRarity.NORMAL, 5000, "표준적인 철검", { str: 10 }, ["물리 공격력 +5"], 100, 'Sword'),
    createShopItem("철창", "Weapon", ItemRarity.NORMAL, 5500, "날카로운 철제 창", { str: 11 }, ["물리 명중률 +1%"], 100, 'Spear'),
    createShopItem("철퇴 (Mace)", "Weapon", ItemRarity.NORMAL, 5200, "묵직한 철퇴", { str: 12 }, ["치명타율 +2%"], 100, 'Blunt'),
    createShopItem("철도끼", "Weapon", ItemRarity.NORMAL, 6000, "무거운 철제 도끼", { str: 14 }, ["치명타율 +1%"], 100, 'Axe'),
    createShopItem("철제 너클", "Weapon", ItemRarity.NORMAL, 4500, "주먹을 강화하는 너클", { str: 8, agi: 5 }, ["AGI +5"], 100, 'Knuckle'),
    createShopItem("철활", "Weapon", ItemRarity.NORMAL, 6000, "탄성이 좋은 철제 활", { agi: 12 }, ["AGI +2"], 100, 'Bow'),
    createShopItem("철제 석궁", "Weapon", ItemRarity.NORMAL, 7000, "강력한 위력의 석궁", { str: 5, agi: 10 }, ["물리 명중률 +5%"], 50, 'Crossbow'),
    createShopItem("철 수리검", "Weapon", ItemRarity.NORMAL, 3000, "날카로운 수리검", { agi: 8 }, ["물리 명중률 +5%"], 200, 'Thrown'),
    createShopItem("떡갈나무 지팡이", "Weapon", ItemRarity.NORMAL, 6000, "마력 전도율이 좋은 지팡이", { int: 10 }, ["마법 공격력 +5"], 100, 'Staff'),
    createShopItem("견습 마법서", "Weapon", ItemRarity.NORMAL, 5500, "중급 마법이 적힌 책", { int: 8, wis: 5 }, ["최대 MP +3%"], 100, 'Grimoire'),
    createShopItem("플린트락 권총", "Weapon", ItemRarity.NORMAL, 12000, "구식 화약 권총", { agi: 15 }, ["물리 명중률 +5%"], 30, 'Firearm'),
        createShopItem("마력의 구슬", "SubWeapon", ItemRarity.NORMAL, 5000, "마력을 머금은 구슬", { int: 5 }, ["마법 공격력 +2"], 100, 'Orb'),
    createShopItem("대거 (보조)", "SubWeapon", ItemRarity.NORMAL, 3500, "호신용 대거", { agi: 5 }, ["치명타 확률 +2%"], 100, 'SubSword'),
];

const TIER_2_ARMOR = [
    createShopItem("가죽 갑옷", "Body", ItemRarity.NORMAL, 4000, "질긴 가죽 갑옷", { def: 5 }, ["물리 방어력 +3"], 100),
    createShopItem("가죽 투구", "Head", ItemRarity.NORMAL, 2500, "가죽으로 만든 투구", { def: 3 }, [], 100),
    createShopItem("가죽 부츠", "Feet", ItemRarity.NORMAL, 2500, "편안한 가죽 부츠", { agi: 3, def: 2 }, ["AGI +5"], 100),
    createShopItem("가죽 장갑", "Hand", ItemRarity.NORMAL, 2000, "손을 보호하는 가죽 장갑", { def: 2 }, [], 100),
    createShopItem("라운드 실드", "SubWeapon", ItemRarity.NORMAL, 4000, "원형 철제 방패", { def: 8 }, ["물리 방어력 +5"], 100, 'Shield'),
];

const TIER_3_GENERAL = [
    createShopItem("중급 HP 포션", "Consumable", ItemRarity.MAGIC, 5000, "HP 800 회복", undefined, ["HP 800 회복"], 100),
    createShopItem("중급 MP 포션", "Consumable", ItemRarity.MAGIC, 6000, "MP 400 회복", undefined, ["MP 400 회복"], 100),
    createShopItem("만병통치약 (소)", "Consumable", ItemRarity.MAGIC, 10000, "대부분의 상태이상 해제", undefined, ["상태이상 해제(화상,빙결,중독)"], 50),
    createShopItem("활력의 물약", "Consumable", ItemRarity.MAGIC, 15000, "일시적으로 공격력 증가", undefined, ["STR +5%"], 20),
];

const TIER_3_WEAPONS = [
    createShopItem("강철 검", "Weapon", ItemRarity.MAGIC, 25000, "잘 제련된 강철 검", { str: 25 }, ["물리 공격력 +10%"], 50, 'Sword'),
    createShopItem("강철 창", "Weapon", ItemRarity.MAGIC, 27000, "견고한 강철 창", { str: 26 }, ["치명타 확률 +5%"], 50, 'Spear'),
    createShopItem("워해머", "Weapon", ItemRarity.MAGIC, 30000, "갑옷을 부수는 강철 망치", { str: 35 }, ["물리 공격력 +10%"], 50, 'Blunt'),
    createShopItem("배틀 액스", "Weapon", ItemRarity.MAGIC, 32000, "전투용 강철 도끼", { str: 38 }, ["치명타 피해량 +15%"], 50, 'Axe'),
    createShopItem("스파이크 너클", "Weapon", ItemRarity.MAGIC, 22000, "가시가 달린 너클", { str: 20, agi: 10 }, [], 50, 'Knuckle'),
    createShopItem("강철 활", "Weapon", ItemRarity.MAGIC, 28000, "장력이 강한 강철 활", { agi: 25 }, ["AGI +1%"], 50, 'Bow'),
    createShopItem("헤비 크로스보우", "Weapon", ItemRarity.MAGIC, 35000, "중형 석궁", { str: 15, agi: 15 }, ["STR +1%"], 30, 'Crossbow'),
    createShopItem("강철 표창", "Weapon", ItemRarity.MAGIC, 15000, "정교한 강철 표창", { agi: 20 }, [], 100, 'Thrown'),
    createShopItem("마법사의 지팡이", "Weapon", ItemRarity.MAGIC, 30000, "마력석이 박힌 지팡이", { int: 25, wis: 10 }, ["MP +2%"], 50, 'Staff'),
    createShopItem("원소 마법서", "Weapon", ItemRarity.MAGIC, 28000, "원소의 힘이 담긴 책", { int: 20, ctrl: 10 }, ["ctrl +5%"], 50, 'Grimoire'),
    createShopItem("머스킷 소총", "Weapon", ItemRarity.MAGIC, 50000, "정밀한 강선의 소총", { agi: 40 }, ["치명타 확률 +15%"], 20, 'Firearm'),
        createShopItem("마나석", "SubWeapon", ItemRarity.MAGIC, 30000, "순도 높은 마나석", { int: 15 }, ["MP +2%"], 50, 'Orb'),
    createShopItem("패링 대거", "SubWeapon", ItemRarity.MAGIC, 22000, "방어용 단검", { agi: 15 }, ["str +2"], 50, 'SubSword'),
];

const TIER_3_ARMOR = [
    createShopItem("사슬 갑옷", "Body", ItemRarity.MAGIC, 40000, "튼튼한 사슬 갑옷", { def: 15 }, ["물리 방어력 +10%"], 50),
    createShopItem("강철 투구", "Head", ItemRarity.MAGIC, 20000, "머리를 완벽히 보호하는 투구", { def: 8 }, ["wis +5"], 50),
    createShopItem("강철 부츠", "Feet", ItemRarity.MAGIC, 20000, "무겁지만 튼튼한 부츠", { def: 8 }, ["def +5"], 50),
    createShopItem("강철 건틀릿", "Hand", ItemRarity.MAGIC, 18000, "손목까지 보호하는 건틀릿", { def: 6 }, [], 50),
    createShopItem("카이트 실드", "SubWeapon", ItemRarity.MAGIC, 25000, "기병용 방패", { def: 15 }, [], 50, 'Shield'),

    createShopItem("마법사의 로브", "Body", ItemRarity.MAGIC, 35000, "마력이 깃든 로브", { def: 5, wis: 20 }, ["마법 방어력 +15%"], 50),
];

const TIER_4_GENERAL = [
    createShopItem("상급 HP 포션", "Consumable", ItemRarity.RARE, 6000, "HP 2000 회복", undefined, ["HP 2000 회복"], 50),
    createShopItem("상급 MP 포션", "Consumable", ItemRarity.RARE, 8000, "MP 1000 회복", undefined, ["MP 1000 회복"], 50),
    createShopItem("만병통치약", "Consumable", ItemRarity.RARE, 30000, "모든 상태이상 해제", undefined, ["모든 상태이상 해제"], 20),
    createShopItem("힘의 비약", "Consumable", ItemRarity.RARE, 50000, "일시적으로 힘 대폭 증가 (10턴)", undefined, ["STR +15% (10턴)"], 10),
    createShopItem("마나의 비약", "Consumable", ItemRarity.RARE, 50000, "일시적으로 지력 대폭 증가 (10턴)", undefined, ["INT +15% (10턴)"], 10),
];

const TIER_4_WEAPONS = [
    createShopItem("아다만티움 소드", "Weapon", ItemRarity.RARE, 500000, "절대 부러지지 않는 검", { str: 50, def: 10 }, ["물리 공격력 +20%"], 10, 'Sword'),
    createShopItem("미스릴 스피어", "Weapon", ItemRarity.RARE, 520000, "가볍고 치명적인 창", { str: 45, agi: 20 }, ["AGI +10%"], 10, 'Spear'),
    createShopItem("골든 해머", "Weapon", ItemRarity.RARE, 550000, "황금으로 장식된 파괴적인 망치", { str: 70 }, ["DEF +5%"], 10, 'Blunt'),
    createShopItem("드래곤 슬레이어 (Axe)", "Weapon", ItemRarity.RARE, 600000, "용의 비늘을 가르는 도끼", { str: 80 }, ["STR +5%"], 5, 'Axe'),
    createShopItem("다이아몬드 너클", "Weapon", ItemRarity.RARE, 480000, "가장 단단한 물질로 만든 너클", { str: 40, def: 20 }, ["AGI +5%"], 10, 'Knuckle'),
    createShopItem("엘프의 명궁", "Weapon", ItemRarity.RARE, 580000, "엘프 장인이 만든 활", { agi: 60, wis: 20 }, ["AGI +5%", "치명타율 +20%"], 10, 'Bow'),
    createShopItem("연발 석궁", "Weapon", ItemRarity.RARE, 620000, "빠르게 발사되는 석궁", { agi: 50 }, ["AGI +10%"], 10, 'Crossbow'),
    createShopItem("폭발 표창", "Weapon", ItemRarity.RARE, 400000, "폭발하는 표창", { agi: 40, int: 20 }, ["STR +10%"], 20, 'Thrown'),
    createShopItem("대현자의 지팡이", "Weapon", ItemRarity.RARE, 650000, "고대 현자의 지혜가 담긴 지팡이", { int: 60, wis: 40 }, ["마법 공격력 +25%"], 10, 'Staff'),
        createShopItem("현자의 돌 (파편)", "SubWeapon", ItemRarity.RARE, 700000, "무한한 마력을 가진 돌조각", { int: 40, wis: 40 }, ["MP +10%"], 5, 'Orb'),
    createShopItem("암살자의 단도", "SubWeapon", ItemRarity.RARE, 500000, "치명적인 독이 발린 보조무기", { agi: 30 }, ["치명타율 +30%"], 10, 'SubSword'),
    createShopItem("금단의 마도서", "Weapon", ItemRarity.RARE, 700000, "강력한 흑마법이 적힌 책", { int: 80, hp: -100 }, ["마법 공격력 +20%","모든 속성 피해 +20%"], 5, 'Grimoire'),
    createShopItem("저격용 레일건 (프로토타입)", "Weapon", ItemRarity.RARE, 1000000, "마법 공학의 정수", { agi: 55, int: 20 }, ["AGI +10%", "STR +10%"], 3, 'Energy'),
];

const TIER_4_ARMOR = [
    createShopItem("판금 갑옷 (Plate)", "Body", ItemRarity.RARE, 800000, "전신을 감싸는 판금 갑옷", { def: 60 }, ["물리 방어력 +25%", "최대 HP +1000"], 10),
    createShopItem("미스릴 투구", "Head", ItemRarity.RARE, 400000, "가볍고 단단한 투구", { def: 30, wis: 10 }, ["상태이상 저항 +10%"], 10),
    createShopItem("윙 부츠", "Feet", ItemRarity.RARE, 450000, "바람의 정령이 깃든 신발", { agi: 30 }, ["회피율 +10%", "AGI +5%"], 10),
    createShopItem("오우거 건틀릿", "Hand", ItemRarity.RARE, 350000, "오우거의 힘을 주는 장갑", { str: 20, def: 20 }, ["물리 공격력 +5%"], 10),
    createShopItem("타워 실드", "SubWeapon", ItemRarity.RARE, 600000, "거대한 방패", { def: 80, agi: -10 }, ["물리방어력 +10%"], 10, 'Shield'),
   createShopItem("아크메이지 로브", "Body", ItemRarity.RARE, 750000, "대마법사의 로브", { def: 20, int: 30, wis: 35 }, ["마법 공격력 +20%", "최대 MP +1000", "모든 속성 저항 +5%"], 10),
];

const TIER_5_GENERAL = [
    createShopItem("최상급 HP 포션", "Consumable", ItemRarity.EPIC, 40000, "HP 65% 회복", undefined, ["HP 65% 회복"], 20),
    createShopItem("최상급 MP 포션", "Consumable", ItemRarity.EPIC, 40000, "MP 65% 회복", undefined, ["MP 65% 회복"], 20),
    createShopItem("엘릭서", "Consumable", ItemRarity.UNIQUE, 100000, "HP/MP 100% 회복", undefined, ["HP 100% 회복", "MP 100% 회복"], 5),
];

export const getCityScroll = (nation: string, city: string): Item => {
    return {
        name: `[${city}] 차원이동 주문서`,
        type: 'Consumable',
        rarity: ItemRarity.MAGIC,
        description: `사용 시 ${nation}의 ${city}(으)로 즉시 이동합니다. (시간 소모 없음)`,
        price: 30000,
        imageUrl: "https://i.ibb.co/Zp1VCkcQ/Gemini-Generated-Image-o35is9o35is9o35i.png", // Generic scroll image
        secondaryOptions: [`['${nation}', '${city}' 으로 차원이동 주문서]`],
        stock: 10
    };
};



// ==========================================
// [EXTENDED ITEM DATA SETS - NEW ADDITIONS]
// ==========================================

const EXTENDED_TIER_1_GENERAL = [
    createShopItem("가죽 방패", "SubWeapon", ItemRarity.NORMAL, 600, "기본적인 가죽 방패", { def: 3 }, ["물리 방어력 +2"], 999, 'Shield'),
];

const EXTENDED_TIER_1_WEAPONS = [
    createShopItem("은장도", "Weapon", ItemRarity.NORMAL, 800, "은으로 만든 정교한 호신용 단검", { str: 3, agi: 2 }, ["AGI +1"], 999, 'Sword'),
    createShopItem("바람의 단궁", "Weapon", ItemRarity.NORMAL, 750, "가볍게 쏠 수 있는 미니 활", { agi: 4 }, ["물리 명중률 +2%"], 999, 'Bow'),
    createShopItem("경량 가죽 너클", "Weapon", ItemRarity.NORMAL, 600, "가벼운 가죽 권갑", { agi: 3 }, ["AGI +2"], 999, 'Knuckle'),
    createShopItem("훈련용 목봉", "Weapon", ItemRarity.NORMAL, 500, "단단하게 잘 마른 목봉", { str: 3 }, ["물리 공격력 +1"], 999, 'Blunt'),
    createShopItem("수련용 단창", "Weapon", ItemRarity.NORMAL, 650, "초보 무관용 찌르기 창", { str: 2, agi: 2 }, ["물리 명중률 +1%"], 999, 'Spear'),
    createShopItem("초급 마법 지팡이", "Weapon", ItemRarity.NORMAL, 850, "원소 마력을 다루는 입문 지팡이", { int: 3, wis: 2 }, ["마법 공격력 +2"], 999, 'Staff'),
];

const EXTENDED_TIER_1_ARMOR = [
    createShopItem("견습 마법사 의복", "Body", ItemRarity.NORMAL, 600, "마법 수련용의 얇은 로브", { def: 2, wis: 5 }, ["마법 방어력 +2"], 999),
];

const EXTENDED_TIER_2_GENERAL = [
    createShopItem("룬 문양 반지", "Accessory", ItemRarity.MAGIC, 25000, "희미한 마력 룬이 새겨진 반지", { int: 8, wis: 8 }, ["최대 MP +5%"], 100),
];

const EXTENDED_TIER_2_WEAPONS = [
    createShopItem("바람의 레이피어", "Weapon", ItemRarity.MAGIC, 15000, "바람처럼 빠른 찌르기 검", { agi: 15 }, ["치명타 확률 +5%", "AGI +5"], 100, 'Sword'),
    createShopItem("가시 철퇴", "Weapon", ItemRarity.MAGIC, 12000, "가시 돋친 쇠구슬 둔기", { str: 18 }, ["치명타 피해량 +10%"], 100, 'Blunt'),
    createShopItem("쌍날 전도끼", "Weapon", ItemRarity.MAGIC, 16000, "양쪽에 날이 선 중형 도끼", { str: 22 }, ["STR +3%"], 100, 'Axe'),
    createShopItem("정밀 석궁", "Weapon", ItemRarity.MAGIC, 18000, "조준경이 달린 정밀 조준 석궁", { agi: 18, str: 5 }, ["물리 명중률 +10%"], 80, 'Crossbow'),
    createShopItem("화염 너클", "Weapon", ItemRarity.MAGIC, 14000, "불꽃을 품은 타격 권갑", { str: 12, agi: 10 }, ["화염계 속성 부여"], 100, 'Knuckle', '화염계'),
    createShopItem("화염의 지팡이", "Weapon", ItemRarity.MAGIC, 17000, "불길을 불어넣는 마법 지팡이", { int: 18, wis: 8 }, ["화염계 속성 피해 +10%"], 100, 'Staff', '화염계'),
    createShopItem("빙결의 지팡이", "Weapon", ItemRarity.MAGIC, 17000, "냉기를 발산하는 정령 지팡이", { int: 18, wis: 8 }, ["빙결계 속성 피해 +10%"], 100, 'Staff', '빙결계'),
    createShopItem("독 수리검", "Weapon", ItemRarity.MAGIC, 8000, "독약에 적신 암살용 수리검", { agi: 14 }, ["상태이상 부여(중독)"], 150, 'Thrown'),
    createShopItem("리볼버 피스톨", "Weapon", ItemRarity.MAGIC, 25000, "6발 연사가 가능한 피스톨", { agi: 20 }, ["치명타율 +8%"], 50, 'Firearm'),
    createShopItem("화염 수정구", "SubWeapon", ItemRarity.MAGIC, 20000, "화염 마력을 축적하는 구슬", { int: 12 }, ["마법 공격력 +5%"], 80, 'Orb', '화염계'),
    createShopItem("독에 젖은 단검", "SubWeapon", ItemRarity.MAGIC, 18000, "기습용 치명적 보조 단검", { agi: 12, str: 5 }, ["치명타 피해량 +10%"], 80, 'SubSword'),
];

const EXTENDED_TIER_2_ARMOR = [
    createShopItem("철제 환영 투구", "Head", ItemRarity.MAGIC, 15000, "환영 효과로 공격을 교란하는 투구", { def: 6, agi: 4 }, ["회피율 +3%"], 100),
    createShopItem("바람의 가죽 부츠", "Feet", ItemRarity.MAGIC, 12000, "발걸음을 가볍게 만들어주는 부츠", { agi: 8, def: 3 }, ["AGI +3"], 100),
    createShopItem("정밀한 사냥꾼 장갑", "Hand", ItemRarity.MAGIC, 10000, "손가락 마디가 트인 활잡이 장갑", { agi: 6, str: 4 }, ["물리 명중률 +5%"], 100),
];

const EXTENDED_TIER_3_GENERAL = [
    createShopItem("수호의 아뮬렛", "Accessory", ItemRarity.RARE, 120000, "방어의 가호가 서린 아뮬렛", { def: 15, wis: 15 }, ["모든 속성 저항 +5%"], 50),
    createShopItem("광명의 펜던트", "Accessory", ItemRarity.RARE, 150000, "정신력을 드높이는 빛의 목걸이", { wis: 25 }, ["MP +10%"], 50),
    createShopItem("특급 HP 포션", "Consumable", ItemRarity.RARE, 15000, "HP 3500 회복", undefined, ["HP 3500 회복"], 50),
    createShopItem("특급 MP 포션", "Consumable", ItemRarity.RARE, 15000, "MP 1800 회복", undefined, ["MP 1800 회복"], 50),
    createShopItem("특급 피로회복제", "Consumable", ItemRarity.RARE, 1000000, "복용 시 피로도를 80 회복(감소)시키는 최고급 활력 비약", undefined, ["피로도 80 감소"], 50),
    createShopItem("궁극의 피로회복제", "Consumable", ItemRarity.UNIQUE, 2000000, "복용 시 피로도를 100 완전 회복(0으로 감소)시키는 전설의 영약", undefined, ["피로도 100 감소"], 20),
    createShopItem("공격력 강화 주문서", "Consumable", ItemRarity.RARE, 20000, "1회 전투 동안 공격력을 끌어올립니다", undefined, ["물리 공격력 +15%", "마법 공격력 +15%"], 30),
    createShopItem("방어력 강화 주문서", "Consumable", ItemRarity.RARE, 20000, "1회 전투 동안 방어력을 끌어올립니다", undefined, ["물리 방어력 +15%", "마법 방어력 +15%"], 30),
    createShopItem("신속의 도핑약", "Consumable", ItemRarity.RARE, 25000, "폭발적인 민첩성을 부여하는 약물", undefined, ["AGI +20%"], 20),
    createShopItem("화염 속성 저항 포션", "Consumable", ItemRarity.RARE, 25000, "1회 전투 동안 화염 속성 저항을 증가시킵니다", undefined, ["화염 속성 저항 +30%"], 50),
    createShopItem("빙결 속성 저항 포션", "Consumable", ItemRarity.RARE, 25000, "1회 전투 동안 빙결 속성 저항을 증가시킵니다", undefined, ["빙결 속성 저항 +30%"], 50),
    createShopItem("전격 속성 저항 포션", "Consumable", ItemRarity.RARE, 25000, "1회 전투 동안 전격 속성 저항을 증가시킵니다", undefined, ["전격 속성 저항 +30%"], 50),
    createShopItem("대지 속성 저항 포션", "Consumable", ItemRarity.RARE, 25000, "1회 전투 동안 대지 속성 저항을 증가시킵니다", undefined, ["대지 속성 저항 +30%"], 50),
    createShopItem("모든 속성 저항 영약", "Consumable", ItemRarity.EPIC, 80000, "1회 전투 동안 모든 속성 저항을 대폭 증가시킵니다", undefined, ["모든 속성 저항 +25%"], 30),
    createShopItem("물리 방어 주문서", "Consumable", ItemRarity.RARE, 30000, "1회 전투 동안 물리 방어력을 크게 증가시킵니다", undefined, ["물리 방어력 +25%"], 40),
    createShopItem("마법 방어 주문서", "Consumable", ItemRarity.RARE, 30000, "1회 전투 동안 마법 방어력을 크게 증가시킵니다", undefined, ["마법 방어력 +25%"], 40),
    createShopItem("모든 속성 수호 주문서", "Consumable", ItemRarity.EPIC, 100000, "1회 전투 동안 모든 속성 저항과 방어력을 극대화합니다", undefined, ["모든 속성 저항 +30%", "물리 방어력 +20%", "마법 방어력 +20%"], 20),
];

const EXTENDED_TIER_3_WEAPONS = [
    createShopItem("용혈검", "Weapon", ItemRarity.RARE, 180000, "드래곤의 피가 스민 붉은 대검", { str: 45, int: 15 }, ["화염계 속성 부여", "STR +10%"], 20, 'Sword', '화염계'),
    createShopItem("적염의 창", "Weapon", ItemRarity.RARE, 190000, "불꽃을 뿜어내는 장창", { str: 48 }, ["화염계 속성 피해 +15%"], 20, 'Spear', '화염계'),
    createShopItem("파쇄의 해머", "Weapon", ItemRarity.RARE, 210000, "방어구를 부수는 거대 충격 망치", { str: 60 }, ["물리 공격력 +15%"], 20, 'Blunt'),
    createShopItem("질풍의 건틀릿", "Weapon", ItemRarity.RARE, 170000, "바람처럼 빠른 연타용 권갑", { str: 30, agi: 30 }, ["AGI +15%", "질풍계 속성 부여"], 20, 'Knuckle', '질풍계'),
    createShopItem("정령의 활", "Weapon", ItemRarity.RARE, 220000, "바람의 정령의 은총이 담긴 활", { agi: 55 }, ["질풍계 속성 피해 +20%"], 20, 'Bow', '질풍계'),
    createShopItem("흑철 연발 석궁", "Weapon", ItemRarity.RARE, 240000, "연속 사격이 가능한 묵직한 석궁", { agi: 45, str: 20 }, ["치명타율 +15%"], 20, 'Crossbow'),
    createShopItem("환영 표창", "Weapon", ItemRarity.RARE, 150000, "잔상을 남기는 신비한 암기", { agi: 40 }, ["회피율 +10%"], 30, 'Thrown'),
    createShopItem("장전식 쇼트건", "Weapon", ItemRarity.RARE, 300000, "근접에서 가공할 파괴력을 내는 화기", { str: 30, agi: 35 }, ["치명타 피해량 +25%"], 15, 'Firearm'),
    createShopItem("뇌전의 지팡이", "Weapon", ItemRarity.RARE, 250000, "번개의 에너지를 응축한 지팡이", { int: 45, wis: 25 }, ["전격계 속성 부여", "마법 공격력 +15%"], 20, 'Staff', '전격계'),
    createShopItem("플라즈마 커터", "Weapon", ItemRarity.RARE, 350000, "고온의 에너지 칼날을 형성하는 무기", { int: 35, agi: 35 }, ["전격계 속성 피해 +20%"], 15, 'Energy', '전격계'),
    createShopItem("암흑의 마도서", "Weapon", ItemRarity.RARE, 280000, "심연의 흑마법이 기록된 마도서", { int: 50, wis: 20 }, ["암흑계 속성 부여"], 20, 'Grimoire', '암흑계'),
    createShopItem("기사단의 철방패", "SubWeapon", ItemRarity.RARE, 150000, "정예 기사단의 방패", { def: 25 }, ["물리 방어력 +15%"], 20, 'Shield'),
    createShopItem("은빛 패링 대거", "SubWeapon", ItemRarity.RARE, 140000, "적의 공격을 받아치는 고급 패링검", { agi: 20, def: 10 }, ["반격률 +10%"], 20, 'SubSword'),
];

const EXTENDED_TIER_3_ARMOR = [
    createShopItem("은빛 사슬 갑옷", "Body", ItemRarity.RARE, 250000, "은으로 코팅되어 경량이면서 견고한 사슬 갑옷", { def: 35, wis: 15 }, ["물리 방어력 +15%"], 30),
    createShopItem("지혜의 서클릿", "Head", ItemRarity.RARE, 180000, "집중력을 극대화하는 성스러운 서클릿", { int: 20, wis: 15 }, ["INT +10%"], 30),
    createShopItem("신속의 깃털 부츠", "Feet", ItemRarity.RARE, 200000, "정령의 깃털이 부착된 날렵한 부츠", { agi: 25 }, ["AGI +10%"], 30),
    createShopItem("마력 증폭 장갑", "Hand", ItemRarity.RARE, 160000, "주문 시전 속도를 높여주는 장갑", { int: 18 }, ["마법 공격력 +10%"], 30),
];

const EXTENDED_TIER_4_GENERAL = [
    createShopItem("심연의 목걸이", "Accessory", ItemRarity.EPIC, 2000000, "심연의 기운이 맴도는 묵직한 목걸이", { int: 40, str: 20 }, ["모든 속성 피해 +10%"], 10),
    createShopItem("전설의 행운 반지", "Accessory", ItemRarity.UNIQUE, 7500000, "운명을 바꾸는 희대의 반지", { str: 25, agi: 25, int: 25, wis: 25 }, ["모든 스탯 +10%", "치명타율 +10%"], 5),
    createShopItem("용의 심장 보석", "Accessory", ItemRarity.LEGENDARY, 25000000, "고대 드래곤의 심장이 결정화된 보석", { hp: 1500, mp: 800, str: 40, int: 40 }, ["최종 능력치 +15%"], 2),
    createShopItem("용의 피", "Consumable", ItemRarity.LEGENDARY, 1000000, "전설 속 드래곤의 수액 같은 혈액", undefined, ["HP 80% 회복", "MP 80% 회복", "모든 스탯 +15%"], 5),
    createShopItem("마력 회복 영약", "Consumable", ItemRarity.UNIQUE, 480000, "지혜의 신이 선사한 완벽한 엘릭서", undefined, ["MP 100% 회복", "마법 공격력 +30%"], 3),
];

const EXTENDED_TIER_4_WEAPONS = [
    createShopItem("서리한", "Weapon", ItemRarity.LEGENDARY, 45000000, "대지를 동결시키는 절멸의 서리 대검", { str: 180, int: 100 }, ["빙결계 속성 부여", "빙결계 속성 피해 +50%", "물리 공격력 +80%"], 1, 'Sword', '빙결계'),
    createShopItem("빛의 성검", "Weapon", ItemRarity.UNIQUE, 12000000, "광휘의 성기가 깃든 신성한 장검", { str: 130, wis: 60 }, ["광휘계 속성 부여", "광휘계 속성 피해 +30%"], 3, 'Sword', '광휘계'),
    createShopItem("신뇌의 창", "Weapon", ItemRarity.UNIQUE, 11000000, "하늘의 벼락을 끌어내리는 강창", { str: 125, agi: 50 }, ["전격계 속성 부여", "AGI +20%"], 3, 'Spear', '전격계'),
    createShopItem("대지의 울림 해머", "Weapon", ItemRarity.EPIC, 4500000, "지진을 일으키는 거대 대지 망치", { str: 100, def: 40 }, ["대지계 속성 부여", "DEF +15%"], 5, 'Blunt', '대지계'),
    createShopItem("광전사의 도끼", "Weapon", ItemRarity.EPIC, 4800000, "피를 갈구하는 분노의 대형 배틀액스", { str: 110 }, ["치명타 피해량 +40%"], 5, 'Axe'),
    createShopItem("신마의 권갑", "Weapon", ItemRarity.UNIQUE, 9500000, "신과 마의 기운이 조화된 신격의 너클", { str: 90, agi: 70 }, ["STR +20%", "AGI +20%"], 3, 'Knuckle'),
    createShopItem("태양의 각궁", "Weapon", ItemRarity.UNIQUE, 10500000, "태양의 빛살을 화살로 발사하는 장궁", { agi: 120, wis: 40 }, ["광휘계 속성 피해 +35%"], 3, 'Bow', '광휘계'),
    createShopItem("신성한 발리스타", "Weapon", ItemRarity.EPIC, 5200000, "신성 거대 화살을 기계로 연사하는 중석궁", { str: 60, agi: 80 }, ["물리 공격력 +30%"], 5, 'Crossbow'),
    createShopItem("마공 라이플", "Weapon", ItemRarity.EPIC, 6000000, "마력 코어가 탑재된 정밀 타격 마공 총기", { agi: 90, int: 40 }, ["치명타율 +25%"], 5, 'Firearm'),
    createShopItem("흑철 대포", "Weapon", ItemRarity.RARE, 800000, "중갑을 일격에 파쇄하는 공성 중화기", { str: 70 }, ["물리 공격력 +25%"], 10, 'Heavy'),
    createShopItem("마도 파동포", "Weapon", ItemRarity.UNIQUE, 15000000, "광범위 마력 입자선을 뿜는 초병기", { str: 100, int: 100 }, ["마법 공격력 +50%"], 2, 'Heavy'),
    createShopItem("성스러운 지팡이", "Weapon", ItemRarity.EPIC, 5000000, "여신의 가호로 치유와 성광을 부르는 지팡이", { int: 90, wis: 60 }, ["광휘계 속성 피해 +30%"], 5, 'Staff', '광휘계'),
    createShopItem("소환사의 전서", "Weapon", ItemRarity.EPIC, 4200000, "상급 고대 정령 계약이 기록된 책", { int: 85, wis: 40 }, ["최대 MP +20%"], 5, 'Grimoire'),
    createShopItem("천상 지식의 서", "Weapon", ItemRarity.UNIQUE, 13000000, "세상의 모든 마법 법칙이 해명된 비서", { int: 130, wis: 80 }, ["INT +30%"], 2, 'Grimoire'),
    createShopItem("용비늘 방패", "SubWeapon", ItemRarity.EPIC, 3200000, "화염 가호가 담긴 강철 용비늘 방패", { def: 70, hp: 500 }, ["화염계 속성 저항 +30%"], 5, 'Shield'),
    createShopItem("심연의 마정구", "SubWeapon", ItemRarity.EPIC, 3800000, "어둠의 심연을 응축한 수정구", { int: 70, wis: 30 }, ["암흑계 속성 피해 +25%"], 5, 'Orb', '암흑계'),
    createShopItem("불멸의 이지스", "SubWeapon", ItemRarity.LEGENDARY, 30000000, "어떠한 신성도 뚫지 못하는 가호의 절대 방패", { def: 180, hp: 2000, wis: 100 }, ["모든 속성 저항 +30%", "물리 방어력 +40%"], 1, 'Shield'),
];

const EXTENDED_TIER_4_ARMOR = [
    createShopItem("칠흑의 암살자 의복", "Body", ItemRarity.EPIC, 2800000, "어둠 속에서 움직임을 은폐해주는 특수 슈트", { def: 30, agi: 50 }, ["치명타 확률 +15%", "AGI +15%"], 5),
    createShopItem("드래곤 비늘 갑옷", "Body", ItemRarity.UNIQUE, 8500000, "고대 드래곤의 가죽으로 엮은 신화적 방어구", { def: 100, wis: 50, hp: 1000 }, ["물리 방어력 +30%", "상태이상 저항 +20%"], 3),
    createShopItem("성기사의 흉갑", "Body", ItemRarity.EPIC, 3500000, "성기로 빛나는 중갑 플레이트", { def: 80, wis: 30 }, ["광휘계 속성 저항 +30%"], 5),
    createShopItem("용의 뿔 왕관", "Head", ItemRarity.UNIQUE, 6000000, "용의 위엄과 절대 마력을 자극하는 왕관", { str: 30, int: 30, def: 40 }, ["모든 스탯 +10%"], 3),
    createShopItem("거인의 강철 부츠", "Feet", ItemRarity.EPIC, 2200000, "거인의 중량을 버텨내는 단단한 신발", { def: 45, str: 20 }, ["STR +10%"], 5),
    createShopItem("용인 건틀릿", "Hand", ItemRarity.EPIC, 2500000, "용의 악력을 구현하는 무거운 건틀릿", { str: 35, def: 25 }, ["물리 공격력 +15%"], 5),
];


// ==========================================
// [SHOP SUPPLEMENT] 등급 사이 빈 구간을 메우는 상점 추가 상품
// 가격 기준: 같은 단계 기존 상품의 능력치 대비 가격 비율을 따른다.
// ==========================================
const SUPP_TIER_1_GENERAL = [
    createShopItem("구운 감자", "Consumable", ItemRarity.NORMAL, 120, "HP 20 회복", undefined, ["HP 20 회복"], 999),
    createShopItem("약초 차", "Consumable", ItemRarity.NORMAL, 150, "MP 10 회복", undefined, ["MP 10 회복"], 999),
];
const SUPP_TIER_1_WEAPONS = [
    createShopItem("연습용 석궁", "Weapon", ItemRarity.NORMAL, 750, "화살 대신 볼트를 쏘는 연습용 석궁", { agi: 2, str: 1 }, ["물리 명중률 +1%"], 999, 'Crossbow'),
];
const SUPP_TIER_1_ARMOR = [
    createShopItem("나무 구슬 팔찌", "Accessory", ItemRarity.NORMAL, 600, "소박한 나무 구슬을 꿴 팔찌", { wis: 1 }, ["MP +1%"], 999),
];

const SUPP_TIER_2_GENERAL = [
    createShopItem("상처 치료 연고", "Consumable", ItemRarity.NORMAL, 700, "HP 120 회복", undefined, ["HP 120 회복"], 200),
    createShopItem("마력 허브", "Consumable", ItemRarity.NORMAL, 800, "MP 60 회복", undefined, ["MP 60 회복"], 200),
    createShopItem("민첩의 물약", "Consumable", ItemRarity.NORMAL, 8000, "일시적으로 몸놀림을 가볍게 한다", undefined, ["AGI +5%"], 50),
];
const SUPP_TIER_2_ARMOR = [
    createShopItem("철 모자", "Head", ItemRarity.NORMAL, 4500, "이마와 머리를 보호하는 철제 모자", { def: 4 }, ["물리 방어력 +2"], 100),
    createShopItem("철판 부츠", "Feet", ItemRarity.NORMAL, 4800, "발등에 철판을 덧댄 부츠", { def: 3, agi: 2 }, [], 100),
    createShopItem("철 손목보호대", "Hand", ItemRarity.NORMAL, 3800, "손목과 손등을 지키는 철제 보호대", { def: 3 }, [], 100),
    createShopItem("견습 기사 갑옷", "Body", ItemRarity.NORMAL, 7000, "견습 기사에게 지급되는 경갑", { def: 8 }, ["물리 방어력 +5"], 80),
    createShopItem("구리 반지", "Accessory", ItemRarity.NORMAL, 4000, "구리로 만든 소박한 반지", { wis: 3, def: 2 }, ["최대 MP +2%"], 100),
    createShopItem("가죽 허리띠", "Accessory", ItemRarity.NORMAL, 4500, "튼튼한 가죽 허리띠", { def: 2, hp: 60 }, ["HP +2%"], 100),
    createShopItem("수정 목걸이", "Accessory", ItemRarity.MAGIC, 7000, "맑은 수정이 달린 목걸이", { int: 4, wis: 4 }, ["MP +3%"], 80),
];

const SUPP_TIER_3_GENERAL = [
    createShopItem("정신 집중 약", "Consumable", ItemRarity.MAGIC, 12000, "일시적으로 집중력을 끌어올린다", undefined, ["INT +5%"], 20),
    createShopItem("철벽의 물약", "Consumable", ItemRarity.MAGIC, 12000, "일시적으로 피부를 단단하게 만든다", undefined, ["물리 방어력 +10%"], 20),
];
const SUPP_TIER_3_WEAPONS = [
    createShopItem("휴대용 소형 대포", "Weapon", ItemRarity.MAGIC, 90000, "어깨에 걸치고 쏘는 소형 화포", { str: 40 }, ["물리 공격력 +10%"], 15, 'Heavy'),
    createShopItem("초기형 에너지 블레이드", "Weapon", ItemRarity.MAGIC, 85000, "불안정하지만 날카로운 에너지 칼날", { int: 25, agi: 25 }, ["전격계 속성 피해 +10%"], 15, 'Energy', '전격계'),
];
const SUPP_TIER_3_ARMOR = [
    createShopItem("강철 판금 흉갑", "Body", ItemRarity.MAGIC, 60000, "가슴과 배를 단단히 감싸는 강철 흉갑", { def: 22 }, ["물리 방어력 +12%"], 40),
    createShopItem("정령의 로브", "Body", ItemRarity.MAGIC, 45000, "정령의 숨결이 스며든 로브", { def: 6, wis: 25, int: 10 }, ["마법 방어력 +18%", "MP +5%"], 40),
    createShopItem("철벽 방패", "SubWeapon", ItemRarity.MAGIC, 38000, "두꺼운 강철판을 댄 방패", { def: 20 }, ["물리 방어력 +10%"], 40, 'Shield'),
    createShopItem("도적의 두건", "Head", ItemRarity.MAGIC, 22000, "그림자처럼 움직이게 돕는 두건", { agi: 8, def: 4 }, ["회피율 +5%"], 40),
    createShopItem("탐험가의 장화", "Feet", ItemRarity.MAGIC, 24000, "먼 길에도 지치지 않는 장화", { agi: 10, def: 5 }, ["AGI +3%"], 40),
    createShopItem("은 반지", "Accessory", ItemRarity.MAGIC, 35000, "날렵한 손놀림을 돕는 은반지", { str: 8, agi: 8 }, ["치명타 확률 +3%"], 40),
    createShopItem("마력 수정 귀걸이", "Accessory", ItemRarity.MAGIC, 40000, "마력이 스민 수정 귀걸이", { int: 12, wis: 10 }, ["최대 MP +5%"], 40),
];

const SUPP_TIER_4_GENERAL = [
    createShopItem("초특급 HP 포션", "Consumable", ItemRarity.RARE, 28000, "HP 6000 회복", undefined, ["HP 6000 회복"], 30),
    createShopItem("초특급 MP 포션", "Consumable", ItemRarity.RARE, 30000, "MP 3500 회복", undefined, ["MP 3500 회복"], 30),
    createShopItem("거인의 비약", "Consumable", ItemRarity.RARE, 75000, "일시적으로 힘을 크게 끌어올린다 (10턴)", undefined, ["STR +20% (10턴)"], 10),
    createShopItem("대현자의 비약", "Consumable", ItemRarity.RARE, 75000, "일시적으로 지력을 크게 끌어올린다 (10턴)", undefined, ["INT +20% (10턴)"], 10),
];
const SUPP_TIER_4_ARMOR = [
    createShopItem("투사의 가죽 갑옷", "Body", ItemRarity.RARE, 650000, "움직임을 해치지 않는 고급 가죽 갑옷", { def: 50, agi: 25 }, ["물리 방어력 +20%", "회피율 +8%"], 10),
    createShopItem("미스릴 장갑", "Hand", ItemRarity.RARE, 380000, "미스릴을 엮어 만든 가벼운 장갑", { def: 25, agi: 15 }, ["물리 공격력 +6%"], 10),
    createShopItem("미스릴 부츠", "Feet", ItemRarity.RARE, 420000, "미스릴로 보강한 가벼운 부츠", { def: 25, agi: 20 }, ["회피율 +8%"], 10),
    createShopItem("미스릴 반지", "Accessory", ItemRarity.RARE, 450000, "미스릴로 세공한 반지", { str: 18, agi: 18 }, ["치명타율 +8%"], 10),
    createShopItem("현자의 목걸이", "Accessory", ItemRarity.RARE, 520000, "지혜를 모아주는 목걸이", { int: 35, wis: 35 }, ["최대 MP +12%"], 10),
];
const SUPP_TIER_4_WEAPONS = [
    createShopItem("미스릴 쌍단검", "SubWeapon", ItemRarity.RARE, 520000, "한 쌍으로 쓰는 가벼운 단검", { agi: 35, str: 15 }, ["치명타율 +25%", "AGI +5%"], 10, 'SubSword'),
    createShopItem("공성 투석포", "Weapon", ItemRarity.EPIC, 5500000, "성벽을 부수는 투석 장치를 소형화한 중화기", { str: 105 }, ["물리 공격력 +30%"], 5, 'Heavy'),
    createShopItem("에테르 블레이드", "Weapon", ItemRarity.EPIC, 6200000, "에테르를 칼날로 벼려낸 에너지 검", { int: 75, agi: 70 }, ["전격계 속성 피해 +30%", "AGI +15%"], 5, 'Energy', '전격계'),
];
const SUPP_TIER_4_EPIC_ARMOR = [
    createShopItem("성은의 사제복", "Body", ItemRarity.EPIC, 3000000, "신의 은총을 두른 사제복", { def: 45, wis: 70, int: 40 }, ["마법 방어력 +30%", "최대 MP +15%"], 5),
    createShopItem("미스릴 풀 플레이트", "Body", ItemRarity.EPIC, 3800000, "전신을 미스릴로 감싼 중갑", { def: 95, hp: 600 }, ["물리 방어력 +35%"], 5),
    createShopItem("폭풍의 투구", "Head", ItemRarity.EPIC, 2100000, "폭풍처럼 빠른 움직임을 돕는 투구", { def: 40, agi: 35 }, ["AGI +12%", "회피율 +10%"], 5),
    createShopItem("뇌신의 장갑", "Hand", ItemRarity.EPIC, 2300000, "번개를 휘감은 장갑", { str: 40, agi: 30 }, ["물리 공격력 +15%", "전격계 속성 부여"], 5, undefined, '전격계'),
    createShopItem("수호룡의 목걸이", "Accessory", ItemRarity.EPIC, 2600000, "수호룡의 비늘로 만든 목걸이", { def: 40, hp: 500, wis: 30 }, ["모든 속성 저항 +15%"], 5),
    createShopItem("마나 샘의 반지", "Accessory", ItemRarity.EPIC, 2400000, "마나 샘의 물방울이 맺힌 반지", { int: 45, wis: 45 }, ["최대 MP +20%"], 5),
];

// [NATION EXTRA] 더 많은 국가에서 나오는 국가별 특산품
const NATION_SPECIFIC_ITEMS_EXTRA: Record<string, Item[]> = {
    "인도": [
        createShopItem("시타르 지팡이", "Weapon", ItemRarity.RARE, 950000, "현악기 시타르를 닮은 정령술사의 지팡이.", { int: 38, wis: 22 }, ["마법 공격력 +12%"], 4, "Staff"),
        createShopItem("마하라자의 터번", "Head", ItemRarity.EPIC, 3800000, "보석이 박힌 왕의 터번.", { def: 55, wis: 60 }, ["최대 MP +18%", "상태이상 저항 +15%"], 2),
    ],
    "태국": [
        createShopItem("무에타이 정권 글러브", "Weapon", ItemRarity.RARE, 900000, "신성한 끈을 감은 무에타이 권갑.", { str: 32, agi: 28 }, ["AGI +12%", "치명타율 +8%"], 4, "Knuckle"),
        createShopItem("황금 사원 수호 부적", "Accessory", ItemRarity.EPIC, 3200000, "사원의 승려가 축복한 황금 부적.", { def: 40, wis: 55, hp: 400 }, ["상태이상 저항 +20%"], 2),
    ],
    "베트남": [
        createShopItem("정글 매복 석궁", "Weapon", ItemRarity.RARE, 880000, "덩굴로 감은 정글 전사의 석궁.", { agi: 42, str: 14 }, ["물리 명중률 +10%", "치명타율 +8%"], 4, "Crossbow"),
        createShopItem("대나무 갑주", "Body", ItemRarity.EPIC, 2900000, "질기고 가벼운 대나무 합판 갑주.", { def: 70, agi: 35 }, ["물리 방어력 +25%", "회피율 +10%"], 2),
    ],
    "필리핀": [
        createShopItem("발리송 단검", "SubWeapon", ItemRarity.RARE, 820000, "접이식 칼날이 숨은 필리핀 단도.", { agi: 32, str: 12 }, ["치명타율 +20%"], 4, "SubSword"),
        createShopItem("진주 해상 목걸이", "Accessory", ItemRarity.EPIC, 3000000, "바다 상인의 행운이 깃든 진주 목걸이.", { int: 40, wis: 45, agi: 20 }, ["최대 MP +15%", "AGI +8%"], 2),
    ],
    "인도네시아": [
        createShopItem("크리스 파동검", "Weapon", ItemRarity.RARE, 980000, "물결무늬 칼날의 신비한 단검.", { str: 30, int: 20 }, ["마법 공격력 +10%", "STR +8%"], 4, "Sword"),
        createShopItem("화산 용암 갑옷", "Body", ItemRarity.EPIC, 3600000, "화산에서 식힌 흑요암 갑옷.", { def: 85, hp: 500 }, ["화염계 속성 저항 +30%", "물리 방어력 +25%"], 2, undefined, "화염계"),
    ],
    "말레이시아": [
        createShopItem("술탄의 곡도", "Weapon", ItemRarity.RARE, 930000, "술탄 근위병이 쓰던 곡도.", { str: 35, agi: 18 }, ["STR +10%", "치명타율 +6%"], 4, "Sword"),
        createShopItem("열대 우림 약초 주머니", "Accessory", ItemRarity.EPIC, 2700000, "우림의 영험한 약초를 담은 주머니.", { hp: 700, wis: 40 }, ["HP +15%", "상태이상 저항 +15%"], 2),
    ],
    "싱가포르": [
        createShopItem("정밀 공학 권총", "Weapon", ItemRarity.RARE, 1100000, "최신 정밀 가공으로 만든 소형 권총.", { agi: 45, ctrl: 10 }, ["치명타율 +12%", "물리 명중률 +10%"], 4, "Firearm"),
        createShopItem("금융가의 수호 시계", "Accessory", ItemRarity.EPIC, 3400000, "시간을 늦추는 마력이 깃든 회중시계.", { int: 50, agi: 30 }, ["AGI +12%", "마법 공격력 +10%"], 2),
    ],
    "사우디아라비아": [
        createShopItem("오일 불꽃 단검", "SubWeapon", ItemRarity.RARE, 1000000, "검은 기름이 흐르는 불의 단검.", { agi: 30, str: 15 }, ["화염계 속성 부여"], 4, "SubSword", "화염계"),
        createShopItem("사막 왕의 황금 도끼", "Weapon", ItemRarity.EPIC, 4300000, "사막 왕이 하사한 황금 전투 도끼.", { str: 95, def: 15 }, ["물리 공격력 +25%", "치명타 피해량 +20%"], 2, "Axe"),
    ],
    "UAE": [
        createShopItem("사막 도시 마법 양탄자 부츠", "Feet", ItemRarity.RARE, 860000, "공중을 걷듯 가볍게 하는 부츠.", { agi: 38, def: 12 }, ["회피율 +12%", "AGI +8%"], 4, undefined, "질풍계"),
        createShopItem("초고층 첨탑 지팡이", "Weapon", ItemRarity.EPIC, 4600000, "하늘을 찌르는 첨탑 모양의 마도 지팡이.", { int: 88, wis: 50 }, ["마법 공격력 +28%", "최대 MP +10%"], 2, "Staff"),
    ],
    "이스라엘": [
        createShopItem("다윗의 투석구", "Weapon", ItemRarity.RARE, 850000, "작지만 정확한 투척 무기.", { agi: 38, str: 10 }, ["물리 명중률 +12%", "치명타율 +8%"], 4, "Thrown"),
        createShopItem("첨단 방호 조끼", "Body", ItemRarity.EPIC, 3100000, "마력 코팅된 경량 방호 조끼.", { def: 78, agi: 20 }, ["물리 방어력 +28%", "마법 방어력 +15%"], 2),
    ],
    "이란": [
        createShopItem("페르시안 환도", "Weapon", ItemRarity.RARE, 950000, "화려한 문양이 새겨진 곡도.", { str: 33, agi: 20 }, ["치명타 피해량 +15%"], 4, "Sword"),
        createShopItem("불의 사원 성화 반지", "Accessory", ItemRarity.EPIC, 3300000, "꺼지지 않는 불꽃이 담긴 반지.", { int: 48, str: 25 }, ["화염계 속성 피해 +20%"], 2, undefined, "화염계"),
    ],
    "이탈리아": [
        createShopItem("검투사의 단창", "Weapon", ItemRarity.RARE, 920000, "원형 경기장에서 쓰이던 단창.", { str: 34, agi: 16 }, ["치명타율 +7%", "STR +8%"], 4, "Spear"),
        createShopItem("르네상스 거장의 외투", "Body", ItemRarity.EPIC, 3500000, "거장이 마력을 불어넣어 지은 외투.", { def: 60, int: 45, wis: 45 }, ["마법 방어력 +25%", "최대 MP +12%"], 2),
    ],
    "스페인": [
        createShopItem("투우사의 망토 검", "Weapon", ItemRarity.RARE, 900000, "붉은 망토와 함께 쓰는 얇은 검.", { agi: 40, str: 14 }, ["회피율 +8%", "치명타율 +10%"], 4, "Sword"),
        createShopItem("무적함대의 선장 모자", "Head", ItemRarity.EPIC, 2800000, "해전의 영광을 간직한 선장 모자.", { def: 45, str: 35, agi: 25 }, ["물리 공격력 +10%", "AGI +8%"], 2),
    ],
    "포르투갈": [
        createShopItem("대항해 나침반 부적", "Accessory", ItemRarity.RARE, 800000, "길을 잃지 않게 해주는 항해 나침반.", { agi: 25, wis: 25 }, ["AGI +8%", "회피율 +6%"], 4),
        createShopItem("범선의 해풍 석궁", "Weapon", ItemRarity.EPIC, 3900000, "바닷바람을 타고 날아가는 대형 석궁.", { agi: 78, str: 45 }, ["질풍계 속성 부여", "치명타율 +18%"], 2, "Crossbow", "질풍계"),
    ],
    "네덜란드": [
        createShopItem("풍차 날개 도끼", "Weapon", ItemRarity.RARE, 880000, "풍차의 날개를 벼려 만든 도끼.", { str: 38 }, ["물리 공격력 +10%", "치명타율 +5%"], 4, "Axe"),
        createShopItem("튤립 상인의 반지", "Accessory", ItemRarity.EPIC, 2600000, "값비싼 튤립 문양이 새겨진 반지.", { wis: 50, int: 35 }, ["최대 MP +14%", "MP +10%"], 2),
    ],
    "벨기에": [
        createShopItem("수도원 맥주 영약", "Consumable", ItemRarity.RARE, 420000, "수도사들이 빚은 힘이 솟는 맥주.", undefined, ["STR +20% (10턴)", "HP 50% 회복"], 8),
        createShopItem("다이아몬드 세공 목걸이", "Accessory", ItemRarity.EPIC, 3500000, "항구의 세공사가 다듬은 목걸이.", { int: 42, wis: 42, def: 20 }, ["모든 속성 저항 +12%"], 2),
    ],
    "스웨덴": [
        createShopItem("바이킹의 장도끼", "Weapon", ItemRarity.RARE, 960000, "북해를 누빈 전사의 장도끼.", { str: 40, hp: 80 }, ["치명타 피해량 +15%"], 4, "Axe"),
        createShopItem("오로라 직조 망토", "Body", ItemRarity.EPIC, 3300000, "북극광이 스민 비단 망토.", { def: 58, int: 55, wis: 40 }, ["빙결계 속성 저항 +25%", "마법 공격력 +12%"], 2, undefined, "빙결계"),
    ],
    "노르웨이": [
        createShopItem("피오르드 수호 방패", "SubWeapon", ItemRarity.RARE, 900000, "파도에 닳은 두꺼운 방패.", { def: 42, hp: 150 }, ["물리 방어력 +18%", "빙결계 속성 저항 +15%"], 4, "Shield"),
        createShopItem("룬 문자 전투 망치", "Weapon", ItemRarity.EPIC, 4200000, "신성한 룬이 새겨진 거대한 망치.", { str: 98, def: 20 }, ["전격계 속성 부여", "물리 공격력 +25%"], 2, "Blunt", "전격계"),
    ],
    "덴마크": [
        createShopItem("인어의 진주 지팡이", "Weapon", ItemRarity.RARE, 940000, "바다의 마력이 깃든 진주 지팡이.", { int: 38, wis: 24 }, ["마법 공격력 +12%", "MP +5%"], 4, "Staff"),
        createShopItem("동화 작가의 마도서", "Weapon", ItemRarity.EPIC, 4000000, "쓰인 문장이 현실이 되는 마도서.", { int: 90, wis: 55 }, ["마법 공격력 +25%", "INT +15%"], 2, "Grimoire"),
    ],
    "핀란드": [
        createShopItem("사우나 정령의 부적", "Accessory", ItemRarity.RARE, 820000, "몸과 마음을 데워주는 부적.", { hp: 400, def: 20 }, ["HP +10%", "상태이상 저항 +10%"], 4),
        createShopItem("오로라 얼음 활", "Weapon", ItemRarity.EPIC, 3800000, "얼음처럼 투명한 극지의 활.", { agi: 85, wis: 30 }, ["빙결계 속성 부여", "빙결계 속성 피해 +25%"], 2, "Bow", "빙결계"),
    ],
    "폴란드": [
        createShopItem("윙드 후사르의 날개 창", "Weapon", ItemRarity.RARE, 960000, "기병대가 쓰던 날개 장식 창.", { str: 36, agi: 22 }, ["물리 공격력 +10%", "AGI +8%"], 4, "Spear"),
        createShopItem("기사단의 사슬 갑옷", "Body", ItemRarity.EPIC, 3400000, "전통 기사단의 두터운 사슬 갑옷.", { def: 82, hp: 400 }, ["물리 방어력 +28%"], 2),
    ],
    "우크라이나": [
        createShopItem("대초원 기병 활", "Weapon", ItemRarity.RARE, 880000, "말 위에서도 쏠 수 있는 단궁.", { agi: 44, str: 10 }, ["물리 명중률 +10%", "AGI +10%"], 4, "Bow"),
        createShopItem("해바라기 수호 방패", "SubWeapon", ItemRarity.EPIC, 3000000, "황금빛 꽃문양이 새겨진 방패.", { def: 88, wis: 30 }, ["물리 방어력 +25%", "마법 방어력 +15%"], 2, "Shield"),
    ],
    "스위스": [
        createShopItem("알프스 정밀 시계검", "Weapon", ItemRarity.RARE, 1000000, "정교한 톱니가 박힌 레이피어.", { agi: 42, ctrl: 15 }, ["치명타율 +12%", "물리 명중률 +8%"], 4, "Sword"),
        createShopItem("중립의 철벽 금고 방패", "SubWeapon", ItemRarity.EPIC, 3600000, "절대 열리지 않는 금고 문을 닮은 방패.", { def: 95, hp: 600 }, ["상태이상 저항 +25%", "물리 방어력 +25%"], 2, "Shield"),
    ],
    "오스트리아": [
        createShopItem("왈츠 지휘봉", "Weapon", ItemRarity.RARE, 900000, "마력을 선율로 바꾸는 지휘봉.", { int: 36, wis: 26 }, ["마법 공격력 +12%", "MP +6%"], 4, "Staff"),
        createShopItem("궁정 악장의 외투", "Body", ItemRarity.EPIC, 3200000, "음악의 힘으로 감싼 화려한 외투.", { def: 55, int: 50, wis: 50 }, ["마법 방어력 +25%", "최대 MP +14%"], 2),
    ],
    "그리스": [
        createShopItem("올림포스 청동 투구", "Head", ItemRarity.RARE, 880000, "신화시대 전사의 청동 투구.", { def: 32, str: 14 }, ["물리 방어력 +12%", "STR +6%"], 4),
        createShopItem("제우스의 번개 창", "Weapon", ItemRarity.EPIC, 4800000, "하늘의 번개를 담은 창.", { str: 100, agi: 40 }, ["전격계 속성 부여", "물리 공격력 +25%"], 2, "Spear", "전격계"),
    ],
    "아일랜드": [
        createShopItem("요정의 클로버 부적", "Accessory", ItemRarity.RARE, 850000, "네잎클로버가 박힌 행운의 부적.", { agi: 22, wis: 22 }, ["치명타율 +8%", "회피율 +6%"], 4),
        createShopItem("레프러콘의 황금 장화", "Feet", ItemRarity.EPIC, 2700000, "무지개 끝에서 얻었다는 황금 장화.", { agi: 65, def: 30 }, ["회피율 +18%", "AGI +12%"], 2),
    ],
    "스코틀랜드": [
        createShopItem("하이랜드 대검", "Weapon", ItemRarity.RARE, 990000, "하이랜더가 쓰던 양손 대검.", { str: 42 }, ["STR +12%", "치명타 피해량 +12%"], 4, "Sword"),
        createShopItem("네스호의 비늘 방패", "SubWeapon", ItemRarity.EPIC, 3300000, "호수의 괴물 비늘로 만든 방패.", { def: 84, wis: 35 }, ["물리 방어력 +24%", "모든 속성 저항 +10%"], 2, "Shield"),
    ],
    "헝가리": [
        createShopItem("기마 궁수의 복합궁", "Weapon", ItemRarity.RARE, 930000, "뿔과 힘줄을 겹쳐 만든 복합궁.", { agi: 43, str: 12 }, ["물리 명중률 +10%", "치명타율 +8%"], 4, "Bow"),
        createShopItem("도나우 강의 수호 목걸이", "Accessory", ItemRarity.EPIC, 2800000, "강물처럼 흐르는 마력을 담은 목걸이.", { wis: 48, hp: 450 }, ["HP +12%", "최대 MP +12%"], 2),
    ],
    "체코": [
        createShopItem("프라하 연금술 지팡이", "Weapon", ItemRarity.RARE, 960000, "천문시계를 형상화한 연금술사의 지팡이.", { int: 37, wis: 24 }, ["마법 공격력 +12%"], 4, "Staff"),
        createShopItem("골렘 제작자의 장갑", "Hand", ItemRarity.EPIC, 2500000, "진흙 골렘을 부리는 장인의 장갑.", { str: 35, def: 45 }, ["물리 공격력 +12%", "물리 방어력 +12%"], 2),
    ],
    "루마니아": [
        createShopItem("흡혈귀 사냥꾼의 은 쐐기", "Weapon", ItemRarity.RARE, 910000, "흡혈귀를 꿰뚫는 은 쐐기 창.", { str: 34, agi: 18 }, ["광휘계 속성 부여", "치명타율 +8%"], 4, "Spear", "광휘계"),
        createShopItem("드라큘라 백작의 붉은 망토", "Body", ItemRarity.EPIC, 3700000, "밤에 더 강해지는 붉은 망토.", { def: 65, int: 50, agi: 30 }, ["HP 흡수 +4%", "암흑계 속성 피해 +15%"], 2, undefined, "암흑계"),
    ],
    "터키": [
        createShopItem("오스만 예니체리 곡도", "Weapon", ItemRarity.RARE, 960000, "정예 군단이 쓰던 곡도.", { str: 36, agi: 20 }, ["치명타율 +8%", "STR +8%"], 4, "Sword"),
        createShopItem("술탄의 보석 단검", "SubWeapon", ItemRarity.EPIC, 3500000, "보석으로 장식된 왕실 단검.", { agi: 60, str: 40 }, ["치명타율 +25%", "AGI +12%"], 2, "SubSword"),
    ],
    "캐나다": [
        createShopItem("메이플 시럽 회복약", "Consumable", ItemRarity.RARE, 380000, "숲이 키운 달콤한 회복약.", undefined, ["HP 70% 회복", "MP 30% 회복"], 8),
        createShopItem("로키 산맥 곰 발톱 장갑", "Weapon", ItemRarity.EPIC, 3900000, "곰 발톱을 박은 거친 너클.", { str: 92, hp: 300 }, ["물리 공격력 +25%", "HP +8%"], 2, "Knuckle"),
    ],
    "멕시코": [
        createShopItem("아즈텍 흑요석 검", "Weapon", ItemRarity.RARE, 960000, "흑요석 칼날이 박힌 전통 검.", { str: 36, agi: 18 }, ["치명타율 +10%", "물리 공격력 +8%"], 4, "Sword"),
        createShopItem("태양신의 황금 가면", "Head", ItemRarity.EPIC, 3700000, "태양의 신을 형상화한 가면.", { def: 50, wis: 60, int: 30 }, ["광휘계 속성 피해 +20%", "최대 MP +14%"], 2, undefined, "광휘계"),
    ],
    "브라질": [
        createShopItem("아마존 독화살 취관", "Weapon", ItemRarity.RARE, 870000, "독화살을 쏘는 정글의 취관.", { agi: 40 }, ["상태이상 부여(중독)", "물리 명중률 +10%"], 4, "Thrown"),
        createShopItem("카니발 깃털 의상", "Body", ItemRarity.EPIC, 3000000, "화려한 깃털이 마력을 모으는 의상.", { def: 45, agi: 55, int: 25 }, ["회피율 +15%", "AGI +12%"], 2),
    ],
    "아르헨티나": [
        createShopItem("가우초의 볼라", "Weapon", ItemRarity.RARE, 860000, "적을 휘감아 쓰러뜨리는 투척 무기.", { agi: 36, str: 10 }, ["물리 명중률 +8%", "AGI +8%"], 4, "Thrown"),
        createShopItem("탱고 무희의 구두", "Feet", ItemRarity.EPIC, 2600000, "한 걸음마다 불꽃이 튀는 구두.", { agi: 62, def: 25 }, ["회피율 +16%", "AGI +10%"], 2, undefined, "화염계"),
    ],
    "호주": [
        createShopItem("부메랑 블레이드", "Weapon", ItemRarity.RARE, 880000, "던지면 돌아오는 날카로운 부메랑.", { agi: 38, str: 12 }, ["물리 명중률 +10%", "치명타율 +8%"], 4, "Thrown"),
        createShopItem("아웃백 사냥꾼의 가죽 외투", "Body", ItemRarity.EPIC, 2800000, "황야에서 단련된 질긴 가죽 외투.", { def: 68, hp: 350 }, ["물리 방어력 +25%", "HP +10%"], 2),
    ],
    "뉴질랜드": [
        createShopItem("마오리 전투 곤봉", "Weapon", ItemRarity.RARE, 900000, "문양이 새겨진 전통 전투 곤봉.", { str: 38, def: 10 }, ["물리 공격력 +10%", "STR +8%"], 4, "Blunt"),
        createShopItem("요정 숲의 반딧불 지팡이", "Weapon", ItemRarity.EPIC, 3800000, "반딧불이 빛나는 자연 마법 지팡이.", { int: 86, wis: 55 }, ["마법 공격력 +26%", "MP +8%"], 2, "Staff"),
    ],
    "남아공": [
        createShopItem("다이아몬드 광산 곡괭이", "Weapon", ItemRarity.RARE, 950000, "다이아몬드를 박은 곡괭이 도끼.", { str: 40, def: 10 }, ["물리 공격력 +10%", "치명타 피해량 +12%"], 4, "Axe"),
        createShopItem("사파리 레인저의 라이플", "Weapon", ItemRarity.EPIC, 4400000, "초원의 맹수를 쓰러뜨리는 라이플.", { agi: 88, str: 30 }, ["치명타율 +22%", "치명타 피해량 +20%"], 2, "Firearm"),
    ],
    "나이지리아": [
        createShopItem("전사의 가죽 방패", "SubWeapon", ItemRarity.RARE, 820000, "문양이 새겨진 단단한 방패.", { def: 40, hp: 120 }, ["물리 방어력 +16%"], 4, "Shield"),
        createShopItem("황금 해안 상인의 팔찌", "Accessory", ItemRarity.EPIC, 2700000, "금세공 장인의 팔찌.", { wis: 42, agi: 30, hp: 300 }, ["AGI +10%", "HP +10%"], 2),
    ],
    "케냐": [
        createShopItem("마사이 전사의 창", "Weapon", ItemRarity.RARE, 900000, "높이 뛰어 찌르는 마사이 창.", { str: 35, agi: 24 }, ["AGI +10%", "물리 공격력 +8%"], 4, "Spear"),
        createShopItem("사바나 사자 갈기 어깨보호대", "Body", ItemRarity.EPIC, 3000000, "사자 갈기로 장식한 어깨 갑옷.", { def: 72, str: 30 }, ["물리 방어력 +24%", "STR +10%"], 2),
    ],
    "모로코": [
        createShopItem("사막 상인의 곡도", "Weapon", ItemRarity.RARE, 900000, "사막을 건너는 상인이 지닌 곡도.", { str: 32, agi: 22 }, ["AGI +10%", "치명타율 +6%"], 4, "Sword"),
        createShopItem("마라케시 마법 램프", "Accessory", ItemRarity.EPIC, 3600000, "문지르면 소원이 이루어질 듯한 램프.", { int: 55, wis: 50 }, ["최대 MP +18%", "마법 공격력 +12%"], 2),
    ],
};

// [NATION EXTRA 2] 국가별 특산품 추가분
const NATION_SPECIFIC_ITEMS_EXTRA2: Record<string, Item[]> = {
    "대한민국": [
        createShopItem("도깨비 방망이", "Weapon", ItemRarity.UNIQUE, 6200000, "두드리면 원하는 것이 나온다는 전래의 방망이.", { str: 95, wis: 30 }, ["물리 공격력 +22%", "치명타율 +10%"], 1, "Blunt"),
    ],
    "미국": [
        createShopItem("할리우드 스턴트 재킷", "Body", ItemRarity.RARE, 420000, "어떤 충격도 흘려내는 특수 재킷.", { def: 28, agi: 18 }, ["물리 방어력 +12%", "회피율 +6%"], 5),
    ],
    "영국": [
        createShopItem("셜록의 추리 파이프", "Accessory", ItemRarity.RARE, 380000, "사건의 실마리를 꿰뚫어 보게 하는 파이프.", { int: 22, wis: 22 }, ["치명타율 +6%", "MP +6%"], 5),
    ],
    "일본": [
        createShopItem("사무라이 대태도", "Weapon", ItemRarity.UNIQUE, 6800000, "쇼군 직속 무사가 쓰던 대태도.", { str: 98, agi: 45 }, ["물리 공격력 +24%", "치명타율 +15%"], 1, "Sword"),
    ],
    "중국": [
        createShopItem("태극 수련 장갑", "Hand", ItemRarity.RARE, 400000, "기를 모아 흘려보내는 수련용 장갑.", { str: 18, def: 22 }, ["물리 방어력 +10%", "STR +6%"], 5),
    ],
    "프랑스": [
        createShopItem("혁명가의 삼색 깃발 창", "Weapon", ItemRarity.UNIQUE, 6000000, "자유를 외치는 병사들이 들던 깃발 창.", { str: 88, wis: 40 }, ["광휘계 속성 부여", "물리 공격력 +20%"], 1, "Spear", "광휘계"),
    ],
    "독일": [
        createShopItem("증기 기관 건틀릿", "Hand", ItemRarity.RARE, 440000, "증기압으로 주먹에 힘을 싣는 건틀릿.", { str: 24, def: 20 }, ["물리 공격력 +10%"], 5),
    ],
    "러시아": [
        createShopItem("시베리아 늑대 모피 망토", "Body", ItemRarity.UNIQUE, 5600000, "혹한을 이겨낸 늑대 모피로 만든 망토.", { def: 88, hp: 600 }, ["빙결계 속성 저항 +40%", "물리 방어력 +22%"], 1, undefined, "빙결계"),
    ],
    "이집트": [
        createShopItem("오시리스의 저울 반지", "Accessory", ItemRarity.UNIQUE, 5800000, "영혼의 무게를 재는 저울 모양 반지.", { wis: 85, int: 50 }, ["최대 MP +25%", "상태이상 저항 +20%"], 1),
    ],
    "임페리얼 제국": [
        createShopItem("황제 직속 전령의 장화", "Feet", ItemRarity.RARE, 480000, "어디든 빠르게 도달하는 전령의 장화.", { agi: 30, def: 16 }, ["AGI +10%", "회피율 +8%"], 5),
    ],
    "네크로디움 제국": [
        createShopItem("망령 등불", "Accessory", ItemRarity.RARE, 450000, "영혼을 모아 길을 밝히는 등불.", { int: 28, wis: 20 }, ["암흑계 속성 피해 +12%"], 5, undefined, "암흑계"),
    ],
    "미르탈 숲연합": [
        createShopItem("달빛 샘물 포션", "Consumable", ItemRarity.RARE, 320000, "엘프의 샘물을 담은 정화의 포션.", undefined, ["HP 60% 회복", "MP 60% 회복"], 8),
    ],
    "레오니스 투기국": [
        createShopItem("검투 승리자의 월계관", "Head", ItemRarity.RARE, 430000, "무패 투사가 받는 월계관.", { str: 20, def: 18 }, ["물리 공격력 +8%", "HP +6%"], 5),
    ],
    "인도": [
        createShopItem("향신료 용기 폭탄", "Weapon", ItemRarity.RARE, 360000, "매운 향신료를 터뜨리는 투척 용기.", { agi: 24, int: 8 }, ["상태이상 부여(중독)", "물리 명중률 +6%"], 8, "Thrown"),
        createShopItem("코끼리 신 가네샤의 조각상", "Accessory", ItemRarity.UNIQUE, 6200000, "장애물을 걷어내는 코끼리 신의 부적상.", { wis: 85, hp: 800 }, ["HP +18%", "최대 MP +18%"], 1),
    ],
    "태국": [
        createShopItem("코끼리 몰이꾼의 갈고리", "Weapon", ItemRarity.RARE, 380000, "큰 짐승도 다루는 긴 갈고리.", { str: 26, def: 8 }, ["물리 공격력 +8%"], 8, "Spear"),
        createShopItem("황금 사원 수호 사자 갑옷", "Body", ItemRarity.UNIQUE, 5900000, "사원을 지키는 황금 사자를 본뜬 갑옷.", { def: 105, wis: 40 }, ["물리 방어력 +30%", "상태이상 저항 +15%"], 1),
    ],
    "베트남": [
        createShopItem("아오자이 은신 의복", "Body", ItemRarity.RARE, 350000, "가볍고 기척을 지워주는 전통 의복.", { def: 16, agi: 28 }, ["회피율 +10%", "AGI +6%"], 8),
        createShopItem("호치민 루트 유격 활", "Weapon", ItemRarity.UNIQUE, 5600000, "밀림의 길을 누비던 유격대의 활.", { agi: 105, str: 25 }, ["치명타율 +20%", "물리 명중률 +15%"], 1, "Bow"),
    ],
    "필리핀": [
        createShopItem("열도 해적 단도", "Weapon", ItemRarity.RARE, 340000, "섬들을 누비는 해적의 곡도.", { str: 24, agi: 18 }, ["치명타율 +6%"], 8, "Sword"),
        createShopItem("화산섬 수호 검", "Weapon", ItemRarity.UNIQUE, 5800000, "불의 산이 내린 수호의 검.", { str: 95, int: 35 }, ["화염계 속성 부여", "화염계 속성 피해 +20%"], 1, "Sword", "화염계"),
    ],
    "인도네시아": [
        createShopItem("바틱 마력 두건", "Head", ItemRarity.RARE, 330000, "문양이 마력을 모으는 바틱 두건.", { int: 20, wis: 16 }, ["최대 MP +6%"], 8),
        createShopItem("코모도 용 가죽 갑옷", "Body", ItemRarity.UNIQUE, 5700000, "용 같은 도마뱀 가죽으로 만든 갑옷.", { def: 98, agi: 20 }, ["물리 방어력 +28%", "상태이상 저항 +15%"], 1),
    ],
    "말레이시아": [
        createShopItem("정글 약초 해독제", "Consumable", ItemRarity.RARE, 300000, "우림 약초로 만든 강력 해독제.", undefined, ["모든 상태이상 해제", "HP 30% 회복"], 8),
        createShopItem("술탄의 보석 홀", "Weapon", ItemRarity.UNIQUE, 6100000, "권위가 마력으로 뿜어지는 보석 홀.", { int: 100, wis: 55 }, ["마법 공격력 +24%", "최대 MP +15%"], 1, "Staff"),
    ],
    "싱가포르": [
        createShopItem("도시 국가 방호 방패", "SubWeapon", ItemRarity.RARE, 420000, "마력 코팅된 현대식 방패.", { def: 30, wis: 10 }, ["물리 방어력 +14%", "마법 방어력 +10%"], 8, "Shield"),
        createShopItem("머라이언의 물대포", "Weapon", ItemRarity.UNIQUE, 6400000, "사자머리 물고기상이 쏘는 고압 물대포.", { str: 90, int: 60 }, ["빙결계 속성 부여", "마법 공격력 +18%"], 1, "Heavy", "빙결계"),
    ],
    "사우디아라비아": [
        createShopItem("사막 낙타 상단 부적", "Accessory", ItemRarity.RARE, 400000, "긴 여정을 지켜주는 상단의 부적.", { hp: 300, agi: 15 }, ["HP +8%", "AGI +6%"], 8),
        createShopItem("오일 왕의 황금 갑옷", "Body", ItemRarity.UNIQUE, 7000000, "검은 황금으로 만든 왕의 갑옷.", { def: 110, hp: 700 }, ["물리 방어력 +30%", "HP +15%"], 1),
    ],
    "UAE": [
        createShopItem("초고층 도시 에너지 소총", "Weapon", ItemRarity.RARE, 470000, "도시 전력으로 충전되는 소총.", { agi: 32, int: 14 }, ["전격계 속성 피해 +10%", "치명타율 +8%"], 5, "Energy", "전격계"),
        createShopItem("사막 신기루 망토", "Body", ItemRarity.UNIQUE, 6000000, "신기루로 몸을 감추는 망토.", { def: 70, agi: 60 }, ["회피율 +25%", "AGI +15%"], 1),
    ],
    "이스라엘": [
        createShopItem("방벽 수호자의 방패", "SubWeapon", ItemRarity.RARE, 430000, "성벽을 수호하던 방패.", { def: 32 }, ["물리 방어력 +15%", "상태이상 저항 +8%"], 8, "Shield"),
        createShopItem("솔로몬의 반지", "Accessory", ItemRarity.UNIQUE, 7200000, "정령을 부린다는 지혜의 반지.", { wis: 95, int: 70 }, ["최대 MP +25%", "마법 공격력 +18%"], 1),
    ],
    "이란": [
        createShopItem("페르시안 마법 양탄자 장화", "Feet", ItemRarity.RARE, 390000, "가볍게 도약하게 돕는 장화.", { agi: 28, def: 12 }, ["AGI +8%", "회피율 +8%"], 8),
        createShopItem("불의 사원 대사제의 지팡이", "Weapon", ItemRarity.UNIQUE, 6300000, "성화를 다루는 대사제의 지팡이.", { int: 98, wis: 50 }, ["화염계 속성 피해 +30%", "마법 공격력 +20%"], 1, "Staff", "화염계"),
    ],
    "이탈리아": [
        createShopItem("피자 장인의 불꽃 화덕 장갑", "Hand", ItemRarity.RARE, 350000, "화염을 두려워하지 않는 장갑.", { def: 20, str: 12 }, ["화염계 속성 저항 +20%"], 8, undefined, "화염계"),
        createShopItem("콜로세움의 챔피언 검", "Weapon", ItemRarity.UNIQUE, 6500000, "전설의 검투사가 쥐던 검.", { str: 100, def: 20 }, ["물리 공격력 +24%", "치명타 피해량 +20%"], 1, "Sword"),
    ],
    "스페인": [
        createShopItem("플라멩코 무희의 부채", "Weapon", ItemRarity.RARE, 360000, "불꽃처럼 휘날리는 철제 부채.", { agi: 30, str: 10 }, ["화염계 속성 피해 +10%", "치명타율 +8%"], 8, "Knuckle", "화염계"),
        createShopItem("대항해 황금 갑주", "Body", ItemRarity.UNIQUE, 6800000, "황금 시대 정복자의 갑주.", { def: 100, str: 35 }, ["물리 방어력 +28%", "STR +10%"], 1),
    ],
    "포르투갈": [
        createShopItem("파두 가수의 기타", "Weapon", ItemRarity.RARE, 380000, "음색에 마력이 실린 기타 지팡이.", { int: 26, wis: 18 }, ["마법 공격력 +10%"], 8, "Staff"),
        createShopItem("범선 선장의 해도 반지", "Accessory", ItemRarity.UNIQUE, 5700000, "바다의 길을 알려주는 해도 반지.", { agi: 55, wis: 60 }, ["AGI +15%", "회피율 +10%"], 1),
    ],
    "네덜란드": [
        createShopItem("운하 수문 방패", "SubWeapon", ItemRarity.RARE, 400000, "물길을 막듯 견고한 방패.", { def: 30, hp: 100 }, ["물리 방어력 +14%"], 8, "Shield"),
        createShopItem("튤립 마녀의 지팡이", "Weapon", ItemRarity.UNIQUE, 5900000, "꽃잎마다 마력이 서린 지팡이.", { int: 96, wis: 60 }, ["마법 공격력 +22%", "최대 MP +12%"], 1, "Staff"),
    ],
    "벨기에": [
        createShopItem("초콜릿 마력 간식", "Consumable", ItemRarity.RARE, 280000, "마력을 가득 채워주는 달콤한 간식.", undefined, ["MP 80% 회복"], 8),
        createShopItem("유럽 연합 외교관의 홀", "Accessory", ItemRarity.UNIQUE, 5600000, "분쟁도 중재하는 외교관의 홀.", { wis: 80, int: 55 }, ["최대 MP +20%", "상태이상 저항 +15%"], 1),
    ],
    "스웨덴": [
        createShopItem("오로라 사냥꾼의 투창", "Weapon", ItemRarity.RARE, 390000, "밤하늘 아래 던지는 단창.", { str: 27, agi: 16 }, ["빙결계 속성 피해 +10%"], 8, "Spear", "빙결계"),
        createShopItem("바이킹 왕의 용선 방패", "SubWeapon", ItemRarity.UNIQUE, 6100000, "용선 모양으로 장식된 방패.", { def: 105, hp: 500 }, ["물리 방어력 +30%", "빙결계 속성 저항 +20%"], 1, "Shield"),
    ],
    "노르웨이": [
        createShopItem("피오르드 어부의 작살", "Weapon", ItemRarity.RARE, 360000, "깊은 바다를 꿰뚫는 작살.", { str: 26, agi: 14 }, ["치명타율 +6%"], 8, "Spear"),
        createShopItem("오딘의 갈까마귀 투구", "Head", ItemRarity.UNIQUE, 6200000, "두 마리 갈까마귀가 지혜를 속삭이는 투구.", { def: 60, wis: 75, int: 40 }, ["최대 MP +20%", "INT +12%"], 1),
    ],
    "덴마크": [
        createShopItem("인어 공주의 은빛 목걸이", "Accessory", ItemRarity.RARE, 420000, "바닷속 은빛이 맺힌 목걸이.", { wis: 24, agi: 14 }, ["MP +8%", "회피율 +6%"], 8),
        createShopItem("바이킹 해적단 도끼", "Weapon", ItemRarity.UNIQUE, 5800000, "북해를 약탈하던 전투 도끼.", { str: 96, hp: 200 }, ["물리 공격력 +22%", "치명타 피해량 +20%"], 1, "Axe"),
    ],
    "핀란드": [
        createShopItem("사우나 돌 투척구", "Weapon", ItemRarity.RARE, 330000, "뜨겁게 달군 돌을 던진다.", { agi: 22, str: 10 }, ["화염계 속성 피해 +8%"], 8, "Thrown", "화염계"),
        createShopItem("무민 숲 요정의 외투", "Body", ItemRarity.UNIQUE, 5700000, "숲의 요정이 지어준 포근한 외투.", { def: 80, wis: 55, hp: 500 }, ["모든 속성 저항 +15%", "HP +12%"], 1),
    ],
    "폴란드": [
        createShopItem("날개 기병 투구", "Head", ItemRarity.RARE, 410000, "깃털 날개가 달린 기병 투구.", { def: 26, agi: 12 }, ["물리 방어력 +10%", "AGI +5%"], 8),
        createShopItem("코페르니쿠스의 천구", "Weapon", ItemRarity.UNIQUE, 6400000, "별의 운행을 담은 마도 구슬.", { int: 100, wis: 60 }, ["마법 공격력 +24%", "INT +15%"], 1, "Grimoire"),
    ],
    "우크라이나": [
        createShopItem("흑토 대지 곡괭이", "Weapon", ItemRarity.RARE, 350000, "비옥한 흑토에서 단련된 곡괭이 도끼.", { str: 26, def: 8 }, ["물리 공격력 +8%"], 8, "Axe"),
        createShopItem("코사크 전사의 장검", "Weapon", ItemRarity.UNIQUE, 5900000, "자유를 사랑한 전사의 장검.", { str: 96, agi: 35 }, ["물리 공격력 +22%", "치명타율 +12%"], 1, "Sword"),
    ],
    "스위스": [
        createShopItem("알프스 등산 장화", "Feet", ItemRarity.RARE, 400000, "험한 산도 거뜬히 오르는 장화.", { def: 18, agi: 22 }, ["AGI +8%", "HP +5%"], 8),
        createShopItem("금융 대금고의 열쇠 부적", "Accessory", ItemRarity.UNIQUE, 7000000, "모든 문을 여는 황금 열쇠 부적.", { wis: 80, agi: 50, int: 40 }, ["AGI +14%", "최대 MP +20%"], 1),
    ],
    "오스트리아": [
        createShopItem("모차르트의 악보 마도서", "Weapon", ItemRarity.RARE, 430000, "선율이 마법이 되는 악보.", { int: 28, wis: 20 }, ["마법 공격력 +10%", "MP +6%"], 8, "Grimoire"),
        createShopItem("합스부르크 황실 예복", "Body", ItemRarity.UNIQUE, 6600000, "황실의 위엄을 두른 예복.", { def: 75, int: 60, wis: 60 }, ["마법 방어력 +28%", "최대 MP +18%"], 1),
    ],
    "그리스": [
        createShopItem("아테네 지혜의 올빼미 부적", "Accessory", ItemRarity.RARE, 410000, "밤에도 눈이 밝아지는 부적.", { wis: 26, int: 18 }, ["최대 MP +8%", "INT +6%"], 8),
        createShopItem("헤라클레스의 사자 가죽 갑옷", "Body", ItemRarity.UNIQUE, 7000000, "괴수의 가죽으로 만든 불굴의 갑옷.", { def: 108, str: 45 }, ["물리 방어력 +30%", "STR +12%"], 1),
    ],
    "아일랜드": [
        createShopItem("켈트 룬 하프", "Weapon", ItemRarity.RARE, 370000, "룬이 새겨진 마법 하프.", { int: 26, wis: 16 }, ["마법 공격력 +10%"], 8, "Staff"),
        createShopItem("금가락지 요정 왕의 검", "Weapon", ItemRarity.UNIQUE, 6000000, "요정 왕이 하사한 황금 검.", { str: 90, agi: 50 }, ["AGI +15%", "물리 공격력 +20%"], 1, "Sword"),
    ],
    "스코틀랜드": [
        createShopItem("타탄 전사의 도끼", "Weapon", ItemRarity.RARE, 390000, "전통 문양이 새겨진 도끼.", { str: 27 }, ["STR +8%", "치명타 피해량 +10%"], 8, "Axe"),
        createShopItem("네스호 괴수의 눈물", "Accessory", ItemRarity.UNIQUE, 5900000, "괴수의 눈물이 결정화된 보석.", { wis: 78, int: 55, hp: 400 }, ["모든 속성 저항 +15%", "최대 MP +18%"], 1),
    ],
    "헝가리": [
        createShopItem("마자르 기병의 투구", "Head", ItemRarity.RARE, 400000, "초원의 기병이 쓰던 투구.", { def: 24, agi: 14 }, ["물리 방어력 +10%", "AGI +6%"], 8),
        createShopItem("다뉴브 인어의 활", "Weapon", ItemRarity.UNIQUE, 5700000, "강물처럼 유연하게 휘는 활.", { agi: 102, wis: 35 }, ["치명타율 +18%", "질풍계 속성 부여"], 1, "Bow", "질풍계"),
    ],
    "체코": [
        createShopItem("보헤미안 유리 구슬", "SubWeapon", ItemRarity.RARE, 420000, "맑은 유리에 마력이 깃든 구슬.", { int: 24 }, ["마법 공격력 +9%", "MP +6%"], 8, "Orb"),
        createShopItem("프라하의 골렘 심장", "Accessory", ItemRarity.UNIQUE, 6200000, "골렘을 움직이는 마력의 심장.", { hp: 900, def: 50, str: 30 }, ["HP +18%", "물리 방어력 +12%"], 1),
    ],
    "루마니아": [
        createShopItem("트란실바니아 늑대 사냥 활", "Weapon", ItemRarity.RARE, 410000, "밤의 사냥꾼이 쓰던 활.", { agi: 28, str: 10 }, ["치명타율 +8%"], 8, "Bow"),
        createShopItem("흡혈귀 군주의 반지", "Accessory", ItemRarity.UNIQUE, 6800000, "피로 맺은 계약이 깃든 반지.", { int: 65, str: 45 }, ["HP 흡수 +6%", "암흑계 속성 피해 +20%"], 1, undefined, "암흑계"),
    ],
    "터키": [
        createShopItem("카파도키아 도자 투구", "Head", ItemRarity.RARE, 380000, "장인이 구운 단단한 투구.", { def: 24, wis: 10 }, ["물리 방어력 +10%"], 8),
        createShopItem("술탄의 황금 곡도", "Weapon", ItemRarity.UNIQUE, 6700000, "황금 칼날의 곡도.", { str: 98, agi: 40 }, ["치명타율 +14%", "물리 공격력 +22%"], 1, "Sword"),
    ],
    "캐나다": [
        createShopItem("얼음 호수 하키 스틱", "Weapon", ItemRarity.RARE, 370000, "단단하게 얼린 스틱형 둔기.", { str: 26, agi: 10 }, ["빙결계 속성 피해 +10%"], 8, "Blunt", "빙결계"),
        createShopItem("오로라 사냥꾼의 모피 갑옷", "Body", ItemRarity.UNIQUE, 5800000, "북극권 사냥꾼의 모피 갑옷.", { def: 92, hp: 500 }, ["빙결계 속성 저항 +35%", "물리 방어력 +25%"], 1, undefined, "빙결계"),
    ],
    "멕시코": [
        createShopItem("마야 달력 부적", "Accessory", ItemRarity.RARE, 420000, "시간의 흐름을 읽는 부적.", { wis: 24, agi: 14 }, ["AGI +6%", "MP +6%"], 8),
        createShopItem("깃털 뱀신의 창", "Weapon", ItemRarity.UNIQUE, 6300000, "깃털 뱀신의 가호가 담긴 창.", { str: 96, agi: 50 }, ["질풍계 속성 부여", "AGI +14%"], 1, "Spear", "질풍계"),
    ],
    "브라질": [
        createShopItem("삼바 무희의 깃털 부채", "Weapon", ItemRarity.RARE, 350000, "리듬을 타며 베는 깃털 부채.", { agi: 28, str: 8 }, ["회피율 +8%", "AGI +6%"], 8, "Knuckle"),
        createShopItem("아마존 정글 왕의 창", "Weapon", ItemRarity.UNIQUE, 5900000, "정글의 왕이 쥔 독 창.", { str: 92, agi: 40 }, ["상태이상 부여(중독)", "물리 공격력 +20%"], 1, "Spear"),
    ],
    "아르헨티나": [
        createShopItem("탱고 마스터의 지팡이", "Weapon", ItemRarity.RARE, 360000, "리듬에 맞춰 휘두르는 지팡이.", { agi: 24, int: 14 }, ["AGI +8%", "치명타율 +6%"], 8, "Staff"),
        createShopItem("팜파스 초원 기마 갑옷", "Body", ItemRarity.UNIQUE, 5700000, "초원의 질주를 돕는 가벼운 갑옷.", { def: 82, agi: 50 }, ["AGI +15%", "물리 방어력 +22%"], 1),
    ],
    "호주": [
        createShopItem("캥거루 권투 글러브", "Weapon", ItemRarity.RARE, 380000, "점프력을 실어주는 글러브.", { str: 26, agi: 18 }, ["물리 공격력 +8%", "AGI +6%"], 8, "Knuckle"),
        createShopItem("드림타임 정령 지팡이", "Weapon", ItemRarity.UNIQUE, 6000000, "꿈의 시대 정령이 깃든 지팡이.", { int: 95, wis: 60 }, ["마법 공격력 +22%", "MP +10%"], 1, "Staff"),
    ],
    "뉴질랜드": [
        createShopItem("하카 전사의 문신 가면", "Head", ItemRarity.RARE, 400000, "기합이 서린 전사의 가면.", { def: 22, str: 16 }, ["STR +8%", "물리 방어력 +8%"], 8),
        createShopItem("호빗 마을의 푸른 외투", "Body", ItemRarity.UNIQUE, 5600000, "푸른 숲의 가호가 깃든 외투.", { def: 72, wis: 60, agi: 30 }, ["모든 속성 저항 +15%", "최대 MP +15%"], 1),
    ],
    "남아공": [
        createShopItem("사파리 기마 화살통", "Accessory", ItemRarity.RARE, 380000, "화살을 빠르게 뽑게 돕는 화살통.", { agi: 24, str: 10 }, ["치명타율 +6%", "AGI +6%"], 8),
        createShopItem("금광 왕의 황금 곡괭이", "Weapon", ItemRarity.UNIQUE, 6500000, "황금빛으로 빛나는 거대한 곡괭이.", { str: 100, def: 20 }, ["물리 공격력 +24%", "치명타 피해량 +18%"], 1, "Axe"),
    ],
    "나이지리아": [
        createShopItem("전통 북 전령의 북채", "Weapon", ItemRarity.RARE, 330000, "리듬으로 사기를 북돋는 북채.", { str: 22, wis: 12 }, ["STR +6%", "MP +5%"], 8, "Blunt"),
        createShopItem("황금 해안 왕의 가면", "Head", ItemRarity.UNIQUE, 6000000, "조상의 혼이 깃든 황금 가면.", { def: 55, wis: 70, int: 40 }, ["최대 MP +20%", "상태이상 저항 +15%"], 1),
    ],
    "케냐": [
        createShopItem("마라 강 도하 부츠", "Feet", ItemRarity.RARE, 380000, "급류를 건너는 질긴 부츠.", { agi: 24, def: 14 }, ["AGI +8%", "회피율 +6%"], 8),
        createShopItem("킬리만자로 정상의 눈 반지", "Accessory", ItemRarity.UNIQUE, 6100000, "만년설이 맺힌 신비한 반지.", { wis: 70, int: 50, def: 30 }, ["빙결계 속성 저항 +30%", "최대 MP +18%"], 1, undefined, "빙결계"),
    ],
    "모로코": [
        createShopItem("마라케시 향신료 폭탄", "Weapon", ItemRarity.RARE, 340000, "향신료 가루를 터뜨리는 투척 무기.", { agi: 24 }, ["상태이상 부여(중독)", "물리 명중률 +6%"], 8, "Thrown"),
        createShopItem("사하라 낙타 대상의 황금 터번", "Head", ItemRarity.UNIQUE, 5800000, "사막 상인의 부를 상징하는 터번.", { def: 50, wis: 70, agi: 30 }, ["최대 MP +18%", "AGI +10%"], 1),
    ],
};

// Nation Specific Items Registry
const NATION_SPECIFIC_ITEMS_BASE: Record<string, Item[]> = {

    "대한민국": [
        createShopItem("환웅의 검 (레플리카)", "Weapon", ItemRarity.UNIQUE, 5000000, "고조선의 건국 신화가 담긴 검의 모조품.", { str: 100, wis: 20 }, ["광휘계 속성 부여","광휘계 속성 피해+20%","물리공격력 +20%"], 1, 'Sword'),
        createShopItem("각궁", "Weapon", ItemRarity.RARE, 650000, "탄력이 뛰어난 전통 활.", { agi: 55, str: 10 }, ["AGI +25%", "치명타 확률 +5%"], 5, 'Bow'),
        createShopItem("두정갑", "Body", ItemRarity.RARE, 1000000, "내부에 철판을 덧댄 조선의 갑옷.", { def: 35 }, ["물리 방어력 +15%", "마법 방어력 +10%"], 5),
        createShopItem("백두산의 기운이 담긴 도검", "Weapon", ItemRarity.UNIQUE, 4800000, "영산 백두산의 정기가 깃든 명검", { str: 80, wis: 30 }, ["광휘계 속성 부여", "STR +15%","AGI +15%"], 2, 'Sword'),
        createShopItem("삼국시대 장수의 구각갑", "Body", ItemRarity.UNIQUE, 6500000, "고대 장수가 착용했던 견고한 갑옷", { def: 90, hp: 500 }, ["물리 방어력 +25%"], 1),
    ],
    "미국": [
        createShopItem("피스메이커", "Weapon", ItemRarity.RARE, 900000, "서부 개척 시대를 상징하는 리볼버.", { agi: 50, ctrl: 10 }, ["AGI +25%", "치명타율 +10%"], 5, 'Firearm'),
        createShopItem("프로토타입 레일건", "Weapon", ItemRarity.LEGENDARY, 100000000, "미군의 비밀 병기.", { str: 150, int: 50 }, ["STR +50%", "전격계 속성 부여"], 1, 'Energy'),
        createShopItem("보안관 뱃지", "Accessory", ItemRarity.UNIQUE, 3000000, "정의의 상징.", { wis: 80, ctrl: 20 }, ["상태이상 저항 +20%", "물리 명중률 +10%"], 3),
        createShopItem("특수부대 전투 조끼", "Body", ItemRarity.RARE, 1200000, "방탄 섬유로 제작된 전술 조끼", { def: 40, agi: 15 }, ["물리 방어력 +15%"], 3),
        createShopItem("전술 스나이퍼 건", "Weapon", ItemRarity.EPIC, 4200000, "초장거리 정밀 타격 라이플", { agi: 85 }, ["치명타 피해량 +35%"], 2, 'Firearm'),
    ],
    "영국": [
        createShopItem("엑스칼리버 (모조품)", "Weapon", ItemRarity.UNIQUE, 6000000, "바위에 꽂혀있던 검의 정교한 복제품.", { str: 105, def: 10 }, ["모든 능력치 +25%"], 1, 'Sword'),
        createShopItem("롱보우", "Weapon", ItemRarity.MAGIC, 45000, "영국의 전통적인 장궁.", { str: 15, agi: 10 }, ["AGI +10%"], 20, 'Bow'),
        createShopItem("왕실 근위대의 장검", "Weapon", ItemRarity.RARE, 850000, "버킹엄 궁전 근위대의 격식 장검", { str: 40, def: 15 }, ["STR +10%"], 3, 'Sword'),
        createShopItem("원탁의 기사 세이버", "Weapon", ItemRarity.UNIQUE, 7000000, "원탁의 성기사가 다루던 성스러운 검", { str: 95, wis: 35 }, ["광휘계 속성 부여", "물리 공격력 +20%"], 1, 'Sword'),
    ],
    "일본": [
        createShopItem("쿠사나기의 검", "Weapon", ItemRarity.LEGENDARY, 90000000, "삼종신기 중 하나.", { str: 120, agi: 50 }, ["질풍계 속성 부여","물리 공격력 +35%","AGI +15%"], 1, 'Sword'),
        createShopItem("카타나", "Weapon", ItemRarity.RARE, 1000000, "예리한 일본도.", { str: 20, agi: 20 }, ["치명타 피해량 +10%", "치명타 확률 +10%"], 10, 'Sword'),
        createShopItem("무녀복", "Body", ItemRarity.RARE, 800000, "신성한 기운이 감도는 옷.", { int: 20, wis: 20, def: 5 }, ["마법 방어력 +15%", "MP +10%"], 5),
        createShopItem("요도 무라마사", "Weapon", ItemRarity.EPIC, 4500000, "핏빛 섬광을 발하는 전설의 명검", { str: 85, agi: 40 }, ["치명타 확률 +20%", "치명타 피해량 +30%"], 2, 'Sword'),
        createShopItem("닌자 닌구 조끼", "Body", ItemRarity.RARE, 900000, "은신 사토비 닌자의 경량 전투복", { def: 20, agi: 35 }, ["회피율 +10%"], 3),
    ],
    "중국": [
        createShopItem("청룡언월도", "Weapon", ItemRarity.UNIQUE, 7000000, "관우가 사용했다는 전설의 무기.", { str: 100, def: 10 }, ["AGI +15%", "STR +20%"], 1, 'Spear'),
        createShopItem("연미복 (무투복)", "Body", ItemRarity.RARE, 600000, "움직임이 편한 무술 복장.", { agi: 20, str: 10 }, ["물리 회피율 +10%", "AGI +10%"], 10),
        createShopItem("여포의 방천화극", "Weapon", ItemRarity.LEGENDARY, 25000000, "천하무쌍 여포가 다루던 최강의 중창", { str: 160, agi: 50 }, ["물리 공격력 +40%", "STR +25%"], 1, 'Spear'),
        createShopItem("비단 무협 도포", "Body", ItemRarity.RARE, 950000, "내력이 소통되는 자수 비단 도포", { def: 25, int: 25 }, ["마법 방어력 +20%"], 3),
    ],
    "프랑스": [
        createShopItem("듀란달 (파편)", "Weapon", ItemRarity.UNIQUE, 5500000, "성기사 롤랑의 검 조각으로 만든 단검.", { str: 80, int: 50 }, ["STR +20%", "광휘계 속성 부여"], 1, 'Sword'),
        createShopItem("레이피어", "Weapon", ItemRarity.MAGIC, 38000, "귀족들이 사용하는 찌르기용 검.", { agi: 20 }, ["치명타 확률 +15%"], 20, 'Sword'),
        createShopItem("왕실 펜싱검", "Weapon", ItemRarity.RARE, 750000, "베르사유 왕실의 고품격 펜싱검", { agi: 35 }, ["치명타율 +15%"], 3, 'Sword'),
        createShopItem("태양왕의 비단 의복", "Body", ItemRarity.UNIQUE, 5500000, "루이 14세의 품격이 서린 화려한 로브", { def: 40, int: 60, wis: 40 }, ["INT +20%"], 1),
    ],
    "독일": [
        createShopItem("츠바 이핸더", "Weapon", ItemRarity.RARE, 1200000, "거대한 양손 검.", { str: 40 }, ["STR +25%"], 5, 'Sword'),
        createShopItem("정밀 공학 라이플", "Weapon", ItemRarity.UNIQUE, 6000000, "장인의 손길이 닿은 저격총.", { agi: 80, ctrl: 45 }, ["치명타율 +30%"], 1, 'Firearm'),
        createShopItem("라인하르트의 전신 갑옷", "Body", ItemRarity.EPIC, 4800000, "철혈 기사단 장군의 전신 강철 갑옷", { def: 110 }, ["물리 방어력 +35%"], 2),
        createShopItem("철혈 정밀 대포", "Weapon", ItemRarity.UNIQUE, 8000000, "라인 강 공학의 결정체 중포", { str: 100 }, ["물리 공격력 +30%"], 1, 'Heavy'),
    ],
    "러시아": [
        createShopItem("전투용 아이스 도끼", "Weapon", ItemRarity.RARE, 900000, "혹한을 견디는 강인한 도끼.", { str: 35, hp: 50 }, ["빙결계 속성 부여"], 10, 'Axe'),
        createShopItem("겨울 코트", "Body", ItemRarity.MAGIC, 55000, "두꺼운 털로 만든 코트.", { def: 15 }, ["빙결계 속성 저항 +20%"], 50),
        createShopItem("혹한의 체인메일", "Body", ItemRarity.RARE, 650000, "동상을 방지하는 특수 사슬 갑옷", { def: 40, hp: 200 }, ["빙결계 속성 저항 +30%"], 3),
        createShopItem("시베리아 모피 모자", "Head", ItemRarity.MAGIC, 35000, "극한의 추위를 막는 담비 모피 모자", { def: 10, hp: 100 }, ["HP +100"], 5),
    ],
    "이집트": [
        createShopItem("코페쉬", "Weapon", ItemRarity.RARE, 1100000, "낫과 같은 형태의 고대 도검.", { str: 25, agi: 15 }, ["STR +10%","AGI +10%"], 5, 'Sword'),
        createShopItem("앙크 부적", "Accessory", ItemRarity.UNIQUE, 4000000, "생명을 상징하는 부적.", { hp: 200, wis: 80 }, ["HP +10%", "MP +10%"], 1),
        createShopItem("파라오의 골든 핑거링", "Accessory", ItemRarity.EPIC, 3200000, "투탕카멘의 무덤에서 출토된 금반지", { int: 35, wis: 35 }, ["최대 MP +15%"], 2),
        createShopItem("스핑크스의 부적", "Accessory", ItemRarity.RARE, 800000, "고대 수호신 스핑크스의 가호", { def: 20, wis: 20 }, ["모든 속성 저항 +10%"], 3),
    ],
    "임페리얼 제국": [
        createShopItem("마왕의 검", "Weapon", ItemRarity.LEGENDARY, 110000000, "마왕이 사용하던 검.", { str: 250, ctrl: 150 }, ["물리 공격력 +150%", "암흑계 속성 부여", "마법 공격력 +100%"], 1, 'Sword', '암흑계'),
        createShopItem("제국 근위대 제복", "Body", ItemRarity.EPIC, 5000000, "임페리얼 황실 근위 대장의 정복", { def: 75, str: 25 }, ["물리 공격력 +10%", "물리 방어력 +15%"], 2),
        createShopItem("마황의 왕관", "Head", ItemRarity.UNIQUE, 12000000, "마계를 통치하던 자의 황금 족두리", { int: 80, wis: 50 }, ["마법 공격력 +25%"], 1),
    ],
    "네크로디움 제국": [
        createShopItem("영혼 흡수 단검", "Weapon", ItemRarity.EPIC, 3500000, "적의 생명을 빨아들이는 칠흑 단검", { str: 50, agi: 40 }, ["HP 흡수 +5%"], 2, 'SubSword', '암흑계'),
        createShopItem("사망의 유골 왕관", "Head", ItemRarity.UNIQUE, 8000000, "언데드의 군주가 착용하는 왕관", { int: 70, def: 30 }, ["암흑계 속성 피해 +20%"], 1),
    ],
    "미르탈 숲연합": [
        createShopItem("세계수의 이슬", "Consumable", ItemRarity.UNIQUE, 150000, "모든 상처를 치유하고 마력을 회복시킵니다.", undefined, ["HP 100% 회복", "MP 100% 회복"], 3, undefined, undefined, { faction: '엘프', value: 50 }),
        createShopItem("엘프의 은총", "Accessory", ItemRarity.RARE, 300000, "숲의 가호가 깃든 목걸이.", { wis: 50, agi: 20 }, ["마법 방어력 +20%"], 1, undefined, undefined, { faction: '엘프', value: 30 }, { faction: '엘프', multiplier: 0.8 }),
        createShopItem("세계수의 가지 지팡이", "Weapon", ItemRarity.EPIC, 4000000, "태초 세계수의 가지로 다듬은 지팡이", { int: 75, wis: 45 }, ["마법 공격력 +20%"], 2, 'Staff'),
        createShopItem("요정왕의 서클릿", "Head", ItemRarity.UNIQUE, 7500000, "요정왕의 은총이 내린 하이엘프 머리띠", { int: 50, wis: 50 }, ["최대 MP +20%"], 1),
    ],
    "레오니스 투기국": [
        createShopItem("투사의 훈장", "Accessory", ItemRarity.RARE, 250000, "강인한 투사임을 증명하는 훈장.", { str: 40, def: 20 }, ["물리 공격력 +10%"], 1, undefined, undefined, { faction: '수인', value: 40 }),
        createShopItem("야수의 심장", "Consumable", ItemRarity.UNIQUE, 200000, "일시적으로 폭발적인 힘을 줍니다.", undefined, ["STR +30%", "AGI +30%"], 2, undefined, undefined, { faction: '수인', value: 60 }, { faction: '수인', multiplier: 0.75 }),
        createShopItem("야수왕의 가죽 벨트", "Accessory", ItemRarity.EPIC, 2800000, "맹수 수인의 가죽으로 만든 용맹 벨트", { str: 45, hp: 300 }, ["STR +15%"], 2),
        createShopItem("투기장 챔피언 너클", "Weapon", ItemRarity.UNIQUE, 6500000, "투기장 무패 챔피언의 황금 권갑", { str: 80, agi: 50 }, ["물리 공격력 +25%"], 1, 'Knuckle'),
    ]

};
export const NATION_SPECIFIC_ITEMS: Record<string, Item[]> = (() => {
    const merged: Record<string, Item[]> = {};
    [NATION_SPECIFIC_ITEMS_BASE, NATION_SPECIFIC_ITEMS_EXTRA, NATION_SPECIFIC_ITEMS_EXTRA2].forEach(src => {
        Object.entries(src).forEach(([nation, list]) => { merged[nation] = [...(merged[nation] || []), ...list]; });
    });
    return merged;
})();

// Consolidated Shop Inventory with Explicit Categories & Cumulative Tiers
export const SHOP_INVENTORY: Record<CityTier, { general: Item[], weapon: Item[], armor: Item[] }> = {
    'Village': {
        general: [...TIER_1_GENERAL, ...EXTENDED_TIER_1_GENERAL, ...SUPP_TIER_1_GENERAL],
        weapon: [...TIER_1_WEAPONS, ...EXTENDED_TIER_1_WEAPONS, ...SUPP_TIER_1_WEAPONS],
        armor: [...TIER_1_ARMOR, ...EXTENDED_TIER_1_ARMOR, ...SUPP_TIER_1_ARMOR]
    },
    'Town': {
        general: [...TIER_1_GENERAL, ...TIER_2_GENERAL, ...EXTENDED_TIER_1_GENERAL, ...EXTENDED_TIER_2_GENERAL, ...SUPP_TIER_1_GENERAL, ...SUPP_TIER_2_GENERAL],
        weapon: [...TIER_1_WEAPONS, ...TIER_2_WEAPONS, ...EXTENDED_TIER_1_WEAPONS, ...EXTENDED_TIER_2_WEAPONS, ...SUPP_TIER_1_WEAPONS],
        armor: [...TIER_1_ARMOR, ...TIER_2_ARMOR, ...EXTENDED_TIER_1_ARMOR, ...EXTENDED_TIER_2_ARMOR, ...SUPP_TIER_1_ARMOR, ...SUPP_TIER_2_ARMOR]
    },
    'City': {
        general: [...TIER_1_GENERAL, ...TIER_2_GENERAL, ...TIER_3_GENERAL, ...EXTENDED_TIER_1_GENERAL, ...EXTENDED_TIER_2_GENERAL, ...EXTENDED_TIER_3_GENERAL, ...SUPP_TIER_1_GENERAL, ...SUPP_TIER_2_GENERAL, ...SUPP_TIER_3_GENERAL],
        weapon: [...TIER_1_WEAPONS, ...TIER_2_WEAPONS, ...TIER_3_WEAPONS, ...EXTENDED_TIER_1_WEAPONS, ...EXTENDED_TIER_2_WEAPONS, ...EXTENDED_TIER_3_WEAPONS, ...SUPP_TIER_1_WEAPONS, ...SUPP_TIER_3_WEAPONS],
        armor: [...TIER_1_ARMOR, ...TIER_2_ARMOR, ...TIER_3_ARMOR, ...EXTENDED_TIER_1_ARMOR, ...EXTENDED_TIER_2_ARMOR, ...EXTENDED_TIER_3_ARMOR, ...SUPP_TIER_1_ARMOR, ...SUPP_TIER_2_ARMOR, ...SUPP_TIER_3_ARMOR]
    },
    'Capital': {
        general: [...TIER_1_GENERAL, ...TIER_2_GENERAL, ...TIER_3_GENERAL, ...TIER_4_GENERAL, ...TIER_5_GENERAL, ...EXTENDED_TIER_1_GENERAL, ...EXTENDED_TIER_2_GENERAL, ...EXTENDED_TIER_3_GENERAL, ...EXTENDED_TIER_4_GENERAL, ...SUPP_TIER_1_GENERAL, ...SUPP_TIER_2_GENERAL, ...SUPP_TIER_3_GENERAL, ...SUPP_TIER_4_GENERAL],
        weapon: [
            ...TIER_1_WEAPONS, ...TIER_2_WEAPONS, ...TIER_3_WEAPONS, ...TIER_4_WEAPONS, ...EXTENDED_TIER_1_WEAPONS, ...EXTENDED_TIER_2_WEAPONS, ...EXTENDED_TIER_3_WEAPONS, ...EXTENDED_TIER_4_WEAPONS,
            ...SUPP_TIER_1_WEAPONS, ...SUPP_TIER_3_WEAPONS, ...SUPP_TIER_4_WEAPONS,
            // Capital Exclusives (Tier 5+)
            createShopItem("마왕의 검 (레플리카)", "Weapon", ItemRarity.LEGENDARY, 22000000, "마왕이 사용하던 검의 모조품", { str: 200, ctrl: 50 }, ["물리 공격력 +100%", "암흑계 속성 부여", "암흑계 속성 피해 +20%"], 1, 'Sword', '암흑계'),
            createShopItem("천국의 활", "Weapon", ItemRarity.LEGENDARY, 20000000, "천사가 사용하던 활", { agi: 150, wis: 50 }, ["광휘계 속성 부여", "물리 명중률 +100%"], 1, 'Bow', '광휘계'),
            createShopItem("타이탄의 건틀릿", "Weapon", ItemRarity.EPIC, 3500000, "거인의 힘이 깃든 건틀릿", { str: 85, def: 40 }, ["AGI +15%", "DEF +10%"], 2, 'Knuckle'),
        ],
        armor: [
            ...TIER_1_ARMOR, ...TIER_2_ARMOR, ...TIER_3_ARMOR, ...TIER_4_ARMOR, ...EXTENDED_TIER_1_ARMOR, ...EXTENDED_TIER_2_ARMOR, ...EXTENDED_TIER_3_ARMOR, ...EXTENDED_TIER_4_ARMOR,
            ...SUPP_TIER_1_ARMOR, ...SUPP_TIER_2_ARMOR, ...SUPP_TIER_3_ARMOR, ...SUPP_TIER_4_ARMOR, ...SUPP_TIER_4_EPIC_ARMOR,
            // Capital Exclusives (Tier 5+)
            createShopItem("아다만티움 갑옷", "Body", ItemRarity.EPIC, 5000000, "절대 부서지지 않는 갑옷", { def: 150 }, ["물리 방어력 +50%","마법 방어력 +20%"], 1),
            createShopItem("천사의 날개 신발", "Feet", ItemRarity.EPIC, 4500000, "하늘을 걷는 듯한 신발", { agi: 80 }, ["물리 회피율 +30%", "마법 회피율 +30%", "질풍계 속성 부여"], 1, undefined, '질풍계'),
            createShopItem("절대 반지의 파편", "Accessory", ItemRarity.LEGENDARY, 20000000, "절대적인 힘의 일부", { str: 65, int: 65, def: 65 }, ["모든 스탯 +20%", "물리공격력 +20%"], 1),
            createShopItem("이지스의 방패", "SubWeapon", ItemRarity.UNIQUE, 10000000, "신의 가호가 깃든 방패", { def: 100, wis: 50 }, ["상태이상 저항 +30%","물리 방어력 +20%","마법 방어력 +20%"], 2, 'Shield'),
        ]
    }
};

/**
 * [NEW] 암시장 전용 상품 목록 생성 함수
 * - 타 대륙/국가의 희귀 특산품 4~6종
 * - 마정석, 마석, 신력꽃, 각종 광석 중 랜덤 1~2종 (수량 한정)
 */
export const generateBlackMarketInventory = (currentNation?: string): BlackMarketItem[] => {
    const items: BlackMarketItem[] = [];

    // 1. 타 지역 특산품 풀 수집
    const allNationItems: Item[] = [];
    Object.entries(NATION_SPECIFIC_ITEMS).forEach(([nat, natItems]) => {
        natItems.forEach(item => {
            // 복제품이 아닌 원본이나 희귀 아이템들 포함 (출처 국가 태깅)
            allNationItems.push({ ...item, originNation: nat });
        });
    });

    // 특수 아이템 중 랜덤 4~6개 선별 (셔플)
    const shuffledNationItems = [...allNationItems].sort(() => Math.random() - 0.5);
    const selectedSpecialItems = shuffledNationItems.slice(0, Math.floor(Math.random() * 3) + 4);

    selectedSpecialItems.forEach(item => {
        // 암시장 프리미엄/희소성: 재고 1~3개 한정, 가격은 정가 유지 또는 암시장가
        const stockQty = Math.max(1, Math.min(item.stock || 2, 3));
        items.push({
            ...item,
            stock: stockQty,
            maxStock: stockQty
        });
    });

    // 2. 특수 자원 풀 (마정석, 마석, 신력꽃, 각종 광석)
    const resourceTemplates: {
        name: string;
        desc: string;
        rarity: ItemRarity;
        price: number;
        resourceType: 'magicStone' | 'manaCrystal' | 'shinryokuFlower' | 'specialOre';
        amountPerBuy: number;
        stock: number;
        imageUrl: string;
    }[] = [
        {
            name: "암시장 유통 마정석 묶음",
            desc: "마계 및 고대 유적에서 밀반입된 고순도 마정석 100개 묶음입니다. 구매 즉시 마정석 자원이 증가합니다.",
            rarity: ItemRarity.RARE,
            price: 50000,
            resourceType: 'magicStone',
            amountPerBuy: 100,
            stock: Math.floor(Math.random() * 5) + 2, // 2~4개
            imageUrl: "https://i.ibb.co/N2wLv33C/Gemini-Generated-Image-v295hav295hav295.png"
        },
        {
            name: "농축 마석 보따리",
            desc: "신비한 마력이 결정화된 마석 1000개 꾸러미입니다. 구매 즉시 마석 자원이 증가합니다.",
            rarity: ItemRarity.MAGIC,
            price: 30000,
            resourceType: 'manaCrystal',
            amountPerBuy: 1000,
            stock: Math.floor(Math.random() * 4) + 3, // 3~6개
            imageUrl: "https://i.ibb.co/ch3hS9yf/Gemini-Generated-Image-1ntivy1ntivy1nti.png"
        },
        {
            name: "희귀 신력꽃 포장 상자",
            desc: "신계의 정기가 깃든 희귀한 신력꽃 10송이입니다. 구매 즉시 신력꽃 자원이 증가합니다.",
            rarity: ItemRarity.EPIC,
            price: 80000,
            resourceType: 'shinryokuFlower',
            amountPerBuy: 10,
            stock: Math.floor(Math.random() * 2) + 2, // 2~3개
            imageUrl: "https://i.ibb.co/23G4MmQ4/Gemini-Generated-Image-q93t48q93t48q93t.png"
        },
        {
            name: "희귀 심연 광석 묶음",
            desc: "미스릴, 아다만티움 등이 함유된 고순도 정제 광석 20개입니다. 구매 즉시 특수 광석 자원이 증가합니다.",
            rarity: ItemRarity.RARE,
            price: 45000,
            resourceType: 'specialOre',
            amountPerBuy: 20,
            stock: Math.floor(Math.random() * 3) + 3, // 3~5개
            imageUrl: "https://i.ibb.co/HDTLT6v9/Gemini-Generated-Image-xtwogrxtwogrxtwo.png"
        }
    ];

    // 자원 1~2종 랜덤 선정
    const shuffledResources = [...resourceTemplates].sort(() => Math.random() - 0.5);
    const selectedResourceCount = Math.random() < 0.5 ? 1 : 2;
    const chosenResources = shuffledResources.slice(0, selectedResourceCount);

    chosenResources.forEach(res => {
        const item: BlackMarketItem = {
            name: res.name,
            type: 'Consumable',
            rarity: res.rarity,
            description: res.desc,
            price: res.price,
            stock: res.stock,
            maxStock: res.stock,
            enhancement: 0,
            imageUrl: res.imageUrl,
            resourceGain: {
                resourceType: res.resourceType,
                amount: res.amountPerBuy
            }
        };
        items.push(item);
    });

    // 3. 암시장 전용 특별 물품: 신화급 포획 그물 (레벨 500 이하 몬스터 포획 가능)
    const mythicNetStock = Math.floor(Math.random() * 2) + 1; // 1~2개
    items.push({
        name: "신화급 포획 그물",
        type: "Consumable",
        rarity: ItemRarity.MYTHTIC,
        description: "신화적인 마력으로 직조된 금단의 포획 그물입니다. 레벨 500 이하의 강력한 몬스터를 포획할 수 있습니다. (암시장 전용, 몬스터 사육소 필요)",
        price: 5000000,
        stock: mythicNetStock,
        maxStock: mythicNetStock,
        enhancement: 0,
        secondaryOptions: ["몬스터 포획(500)"],
        imageUrl: "https://i.ibb.co/99tC3d96/Gemini-Generated-Image-8tmy5q8tmy5q8tmy.png"
    });

    // 4. 아주 가끔 보스 고유 전리품을 초고가에 진열 (30% 확률, 최소 3천만 골드 이상)
    if (Math.random() < 0.1) {
        try {
            const bossLoots = getAllBossDetailedLoots();
            if (bossLoots.length > 0) {
                const randomBossLoot = bossLoots[Math.floor(Math.random() * bossLoots.length)];
                // 가격을 최소 3천만 골드 이상으로 설정 (30,000,000G ~ 45,000,000G)
                const extremePrice = Math.floor(Math.random() * 150000000) + 30000000;
                items.push({
                    ...randomBossLoot,
                    price: extremePrice,
                    stock: 1,
                    maxStock: 1,
                    description: `${randomBossLoot.description} (특별상점 독점 판매품 - 보스 고유 전리품)`
                });
            }
        } catch (e) {
            console.error('특별상점 보스 전리품 생성 중 오류:', e);
        }
    }

    return items;
};

