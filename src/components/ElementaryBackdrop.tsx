import React from 'react';

interface Props {
    variant: 'sports_field' | 'auditorium_stage';
    compact?: boolean;
}

const getSchoolEventBgUrl = (variant: 'sports_field' | 'auditorium_stage'): string => {
    const base = (((import.meta as any).env?.BASE_URL as string) || '/').replace(/\/?$/, '/');
    const file = variant === 'sports_field' ? 'school_sports_day.jpg' : 'school_festival_stage.jpg';
    return `${base}assets/visuals/school_events/${file}`;
};

/**
 * 초급학교 시즌 이벤트 전용 배경:
 * - sports_field: 가을 운동회 운동장 2.5D 일러스트
 * - auditorium_stage: 학예회 강당 무대 2.5D 일러스트
 */
const ElementaryBackdrop: React.FC<Props> = ({ variant }) => {
    const imgUrl = getSchoolEventBgUrl(variant);
    return (
        <div className="absolute inset-0 overflow-hidden pointer-events-none select-none bg-slate-950">
            <img
                src={imgUrl}
                alt=""
                className="w-full h-full object-cover opacity-85"
                draggable={false}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-black/45" />
        </div>
    );
};

export default ElementaryBackdrop;
