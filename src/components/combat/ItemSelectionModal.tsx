import { Bg3MetalStyle } from '../bg3/Bg3Hud';
import React, { memo } from 'react';
import { X, Package } from 'lucide-react';
import { ItemTooltip } from '../CharacterSheet';

interface ItemSelectionModalProps {
    items: any[];
    onSelect: (item: any, quantity: number, targetName?: string) => void;
    onClose: () => void;
    partyMembers?: any[];
    enemies?: any[];
}

export const ItemSelectionModal = memo(({ 
    items, 
    onSelect, 
    onClose
}: ItemSelectionModalProps) => {
    // 동일 아이템 이름별 묶음 처리 (목록 정리)
    const groupedItems = items.reduce((acc: any[], item) => {
        const existing = acc.find(i => i.name === item.name);
        if (existing) {
            existing.count += item.quantity ?? item.count ?? 1;
            existing.instances.push(item);
        } else {
            acc.push({
                name: item.name,
                count: item.quantity ?? item.count ?? 1,
                grade: item.grade || item.itemData?.grade || 'B',
                imageUrl: item.imageUrl || item.itemData?.visualUrl,
                instances: [item],
                itemData: item.itemData || item
            });
        }
        return acc;
    }, []);

    // 아이템 선택 시 중간 화면 없이 즉시 전투 화면 대상 지정 모드로 전환
    const handleSelectItem = (group: any) => {
        const mainItem = group.instances[0];
        onSelect(mainItem, 1);
        onClose();
    };

    const getGradeColor = (grade: string = 'B') => {
        const uGrade = grade.toUpperCase();
        if (uGrade === 'SSS' || uGrade === '신화') return 'border-red-500/50 text-red-400 bg-red-950/30';
        if (uGrade === 'SS' || uGrade === '전설') return 'border-amber-500/50 text-amber-400 bg-amber-950/30';
        if (uGrade === 'S' || uGrade === '영웅') return 'border-purple-500/50 text-purple-400 bg-purple-950/30';
        if (uGrade === 'A' || uGrade === '희귀') return 'border-blue-500/50 text-blue-400 bg-blue-950/30';
        return 'border-amber-200/15 text-slate-300 bg-[#070b16]/30';
    };

    const getGradeLabel = (grade: string = 'B') => {
        const uGrade = grade.toUpperCase();
        if (uGrade === 'SSS' || uGrade === '신화') return '신화';
        if (uGrade === 'SS' || uGrade === '전설') return '전설';
        if (uGrade === 'S' || uGrade === '영웅') return '영웅';
        if (uGrade === 'A' || uGrade === '희귀') return '희귀';
        return '일반';
    };

    return (
        <div className="game-overlay fixed inset-0 bg-[#070b16]/90 z-[100] flex items-center justify-center p-2 sm:p-4 overflow-hidden">
            <div className="bg3-panel w-full max-w-lg flex flex-col max-h-[90vh] md:max-h-[85vh] animate-in fade-in zoom-in-95 relative">
                
                <Bg3MetalStyle />
                {/* 상단 헤더 */}
                <div className="flex justify-between items-center px-2 pb-1 shrink-0">
                    <div className="flex items-center space-x-2">
                        <Package size={20} className="text-amber-500 shrink-0" />
                        <div>
                            <div className="flex items-center gap-2">
                                <h3 className="bg3-title font-black text-lg sm:text-xl">전투 가방</h3>
                                <span className="bg3-cell text-[10px] px-2 py-0.5 text-amber-200 font-bold">
                                    전투 중 1개 사용
                                </span>
                            </div>
                        </div>
                    </div>
                    <button 
                        onClick={onClose} 
                        className="text-slate-400 hover:text-white p-2 transition-all touch-target-action"
                        style={{ minWidth: '44px', minHeight: '44px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                        aria-label="닫기"
                    >
                        <X size={20} />
                    </button>
                </div>

                <div className="bg3-rule shrink-0" />
                <p className="px-2 py-2 text-[11px] text-slate-300 shrink-0">아이템을 고른 뒤 전장에서 대상을 누르세요.</p>

                {/* 아이템 목록 뷰 (모바일 최적화 원터치 선택) */}
                <div className="flex-1 overflow-y-auto custom-scrollbar p-1.5 space-y-2 min-h-[150px]">
                    {groupedItems.length > 0 ? (
                        groupedItems.map((group, idx) => (
                            <button
                                key={idx}
                                onClick={() => handleSelectItem(group)}
                                className="bg3-cell group relative w-full text-left p-3 flex items-center justify-between gap-3 transition-all"
                                style={{ minHeight: '60px' }}
                            >
                                <ItemTooltip item={group.itemData} />
                                <div className="flex items-center space-x-3 min-w-0 flex-1">
                                    {group.imageUrl ? (
                                        <div className="bg3-cell w-12 h-12 overflow-hidden shrink-0 bg-[#0c1324] relative">
                                            <img src={group.imageUrl} alt={group.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                                        </div>
                                    ) : (
                                        <div className="bg3-cell w-12 h-12 bg-[#0c1324] shrink-0 flex items-center justify-center text-slate-500">
                                            <Package size={22} />
                                        </div>
                                    )}
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center gap-1.5 flex-wrap">
                                            <span className={`text-[9px] px-1.5 py-0.2 rounded border font-bold ${getGradeColor(group.grade)}`}>
                                                {getGradeLabel(group.grade)}
                                            </span>
                                            <h4 className="font-bold text-slate-200 text-xs sm:text-sm truncate">{group.name}</h4>
                                        </div>
                                        <p className="text-[10px] sm:text-[11px] text-slate-400 mt-0.5 line-clamp-1">
                                            {group.itemData?.description || '전투 중에 사용할 수 있는 소모성 아이템입니다.'}
                                        </p>
                                    </div>
                                </div>
                                <div className="text-right shrink-0 flex flex-col items-end gap-1">
                                    <span className="text-[11px] font-mono text-slate-400 bg-[#0c1324] border border-white/10 px-2 py-0.5 rounded-md">
                                        보유 {group.count}개
                                    </span>
                                    <span className="bg3m bg3m-sm text-[11px] font-bold text-amber-200">
                                        대상 지정
                                    </span>
                                </div>
                            </button>
                        ))
                    ) : (
                        <div className="flex flex-col items-center justify-center h-48 text-slate-500 space-y-2">
                            <Package size={36} className="opacity-30" />
                            <p className="text-xs">현재 보유 중인 소모품이 없습니다.</p>
                        </div>
                    )}
                </div>

                {/* 하단 닫기 버튼 */}
                <div className="pt-2 shrink-0">
                    <button
                        onClick={onClose}
                        data-tone="red" className="bg3m w-full min-h-[44px] font-black text-sm flex items-center justify-center gap-1.5"
                        style={{ minHeight: '44px' }}
                    >
                        닫기
                    </button>
                </div>
            </div>
        </div>
    );
});
