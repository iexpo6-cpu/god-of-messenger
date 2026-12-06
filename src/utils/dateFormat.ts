/**
 * 게임 날짜 계산(연도·일수 차이)과 숫자·날짜 표시 형식.
 * utils.ts에서 그대로 옮긴 코드다. 기존 import 경로(utils)는 utils.ts가 다시 내보내서 그대로 쓸 수 있다.
 */

export const getYear = (dateStr: string): number => {
    try {
        if (!dateStr) return 2000;
        return parseInt(dateStr.split('-')[0]);
    } catch {
        return 2000;
    }
};

export const addDays = (dateStr: string, days: number): string => {
    try {
        const date = new Date(dateStr);
        date.setDate(date.getDate() + days);
        return date.toISOString().split('T')[0];
    } catch {
        return dateStr;
    }
};

export const diffDays = (d1: string, d2: string): number => {
    try {
        const date1 = new Date(d1);
        const date2 = new Date(d2);
        const diffTime = date2.getTime() - date1.getTime();
        return Math.floor(diffTime / (1000 * 60 * 60 * 24));
    } catch {
        return 0;
    }
};

export const formatDate = (dateStr: string): string => {
    return dateStr;
};

/**
 * 전투 및 UI에서 큰 숫자를 간결하고 직관적인 한글 단위(만, 억, 조 등)로 축약 포맷팅합니다.
 * 1만 미만: 9,500
 * 1만 ~ 1억 미만: 4,520만 (또는 소수가 있는 경우 4.5만)
 * 1억 ~ 1조 미만: 1.25억, 125.4억
 * 1조 이상: 3.45조
 */
export const formatCompactKorean = (val: number): string => {
    if (isNaN(val) || val === null || val === undefined) return '0';
    const isNegative = val < 0;
    const absVal = Math.abs(val);
    
    let result = '';
    if (absVal < 10000) {
        result = Math.floor(absVal).toLocaleString();
    } else if (absVal < 100000000) { // 1억 미만
        const man = absVal / 10000;
        if (absVal < 100000) { // 1만 ~ 10만 미만 (소수점 1자리)
            result = `${man.toFixed(1).replace(/\.0$/, '')}만`;
        } else { // 10만 이상 ~ 1억 미만
            const rounded = Math.floor(man);
            result = `${rounded.toLocaleString()}만`;
        }
    } else if (absVal < 1000000000000) { // 1조 미만 (1억 이상)
        const eok = absVal / 100000000;
        if (absVal < 10000000000) { // 1억 ~ 100억 미만: 소수점 최대 2자리 (예: 1.25억)
            result = `${eok.toFixed(2).replace(/\.?0+$/, '')}억`;
        } else { // 100억 이상 (예: 125.4억)
            result = `${eok.toFixed(1).replace(/\.?0+$/, '')}억`;
        }
    } else if (absVal < 10000000000000000) { // 1경 미만 (1조 이상)
        const jo = absVal / 1000000000000;
        if (absVal < 100000000000000) { // 1조 ~ 100조 미만
            result = `${jo.toFixed(2).replace(/\.?0+$/, '')}조`;
        } else {
            result = `${jo.toFixed(1).replace(/\.?0+$/, '')}조`;
        }
    } else if (absVal < 100000000000000000000) { // 1해 미만 (1경 이상)
        const gyeong = absVal / 10000000000000000;
        if (absVal < 1000000000000000000) { // 1경 ~ 100경 미만
            result = `${gyeong.toFixed(2).replace(/\.?0+$/, '')}경`;
        } else {
            result = `${gyeong.toFixed(1).replace(/\.?0+$/, '')}경`;
        }
    } else { // 1해 이상
        const hae = absVal / 100000000000000000000;
        result = `${hae.toFixed(2).replace(/\.?0+$/, '')}해`;
    }
    
    return isNegative ? `-${result}` : result;
};

export const calculateAgeFromYear = (birthYear: number, currentYear: number): string => {
    return `${currentYear - birthYear}세`;
};
