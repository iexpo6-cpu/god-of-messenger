/**
 * 기지 창고의 골드 입출금 창 화면.
 * BaseModal.tsx의 JSX 안 즉시 실행 함수 본문을 그대로 옮긴 함수다. 바깥 변수는 같은 이름으로 ctx에서 받는다.
 */
import { ArrowLeft, ArrowRight, Coins, X } from 'lucide-react';
import { type Character } from '../../types';
import React from 'react';

export interface RenderGoldTransferModalContext {
  character: Character;
  goldTransferModal: { isOpen: boolean; mode: "deposit" | "withdraw"; amount: string; };
  setGoldTransferModal: React.Dispatch<React.SetStateAction<{ isOpen: boolean; mode: "deposit" | "withdraw"; amount: string; }>>;
  handleGoldTransferSubmit: (e?: React.FormEvent) => void;
}

export function renderGoldTransferModal(ctx: RenderGoldTransferModalContext) {
  const {
    character, goldTransferModal, setGoldTransferModal, handleGoldTransferSubmit,
  } = ctx;
                    const isDeposit = goldTransferModal.mode === 'deposit';
                    const maxAmount = isDeposit 
                        ? (character.money || 0) 
                        : (character.base?.resources?.gold || 0);
                    const currentAmt = parseInt(goldTransferModal.amount.replace(/,/g, ''), 10) || 0;

                    const addAmount = (plus: number) => {
                        const next = Math.min(currentAmt + plus, maxAmount);
                        setGoldTransferModal(prev => ({ ...prev, amount: next.toString() }));
                    };

                    const setMax = () => {
                        setGoldTransferModal(prev => ({ ...prev, amount: maxAmount.toString() }));
                    };

                    const clearAmount = () => {
                        setGoldTransferModal(prev => ({ ...prev, amount: '' }));
                    };

                    return (
                        <div className="game-overlay fixed inset-0 z-[70] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
                            <div className="border-2 border-[#2c4a73] p-[3px] shadow-[inset_0_0_0_2px_#f4f8fd,0_18px_50px_rgba(0,0,0,.65)] bg-[#cfd9e6]   rounded-2xl p-5 max-w-md w-full  flex flex-col gap-4 text-slate-100 relative">
                                {/* 헤더 */}
                                <div className="bg-gradient-to-b from-[#8fc2f2] via-[#4d8bd3] to-[#2f66a8] border-b border-[#2c5488] shadow-[inset_0_1px_0_rgba(255,255,255,.55)] flex items-center justify-between pb-3   shrink-0">
                                    <div className="flex items-center gap-2.5">
                                        <div className={`p-2 rounded-xl ${isDeposit ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>
                                            <Coins size={22} />
                                        </div>
                                        <div>
                                            <h3 className="text-base font-extrabold text-white [text-shadow:0_1px_0_#173a66]">
                                                {isDeposit ? '기지 창고에 골드 맡기기' : '기지 창고에서 골드 찾기'}
                                            </h3>
                                            <p className="text-[11px] text-white [text-shadow:0_1px_0_#173a66]">
                                                {isDeposit ? '소지한 골드를 창고 금고에 안전하게 보관합니다.' : '창고 금고에 보관된 골드를 가방으로 인출합니다.'}
                                            </p>
                                        </div>
                                    </div>
                                    <button 
                                        onClick={() => setGoldTransferModal({ isOpen: false, mode: 'deposit', amount: '' })}
                                        className="text-[#5b6a82] hover:text-[#2b3648] p-2 rounded-full hover:bg-[#e3e8ef] transition-colors shrink-0 min-w-[44px] min-h-[44px] flex items-center justify-center"
                                        aria-label="닫기"
                                    >
                                        <X size={20} />
                                    </button>
                                </div>

                                {/* 골드 잔액 현황 카드 */}
                                <div className="bg-[#eef1f6] p-3.5 rounded-xl border border-[#c3cdda] space-y-2">
                                    <div className="flex justify-between items-center text-xs">
                                        <span className="text-[#5b6a82]">현재 소지 골드</span>
                                        <span className="font-mono font-bold text-amber-700">
                                            {(character.money || 0).toLocaleString()} 골드
                                        </span>
                                    </div>
                                    <div className="flex justify-between items-center text-xs">
                                        <span className="text-[#5b6a82]">창고 보관 골드</span>
                                        <span className="font-mono font-bold text-emerald-700">
                                            {(character.base?.resources?.gold || 0).toLocaleString()} 골드
                                        </span>
                                    </div>
                                    <div className="border-t border-[#c3cdda] pt-2 flex justify-between items-center text-xs">
                                        <span className="text-[#6b7a90] font-semibold">
                                            {isDeposit ? '최대 보관 가능' : '최대 인출 가능'}
                                        </span>
                                        <span className="font-mono font-bold text-[#2b3648]">
                                            {maxAmount.toLocaleString()} 골드
                                        </span>
                                    </div>
                                </div>

                                {/* 금액 입력 폼 */}
                                <form onSubmit={handleGoldTransferSubmit} className="space-y-3">
                                    <div>
                                        <label className="block text-xs font-bold text-[#3d4b61] mb-1.5">
                                            {isDeposit ? '보관할 골드 입력' : '찾을 골드 입력'}
                                        </label>
                                        <div className="relative">
                                            <input 
                                                type="number"
                                                min="1"
                                                max={maxAmount}
                                                value={goldTransferModal.amount}
                                                onChange={(e) => setGoldTransferModal(prev => ({ ...prev, amount: e.target.value }))}
                                                placeholder="금액을 입력하세요"
                                                className="w-full bg-[#eef1f6] border border-[#c3cdda] focus:border-amber-500 rounded-xl px-4 py-3 text-sm font-mono text-amber-700 placeholder:text-[#8d99ab] focus:outline-none min-h-[46px]"
                                            />
                                            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-[#6b7a90] pointer-events-none">
                                                골드
                                            </span>
                                        </div>
                                    </div>

                                    {/* 빠른 금액 추가 버튼 (모바일 터치 최적화) */}
                                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 pt-1">
                                        <button
                                            type="button"
                                            onClick={() => addAmount(100000)}
                                            className="min-h-[42px] px-2 py-1.5 bg-[#e3e8ef] hover:bg-[#e3e8ef] active:scale-95 text-[#2b3648] rounded-lg text-[11px] font-bold border border-[#c3cdda] transition-all text-center"
                                        >
                                            +10만
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => addAmount(1000000)}
                                            className="min-h-[42px] px-2 py-1.5 bg-[#e3e8ef] hover:bg-[#e3e8ef] active:scale-95 text-[#2b3648] rounded-lg text-[11px] font-bold border border-[#c3cdda] transition-all text-center"
                                        >
                                            +100만
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => addAmount(10000000)}
                                            className="min-h-[42px] px-2 py-1.5 bg-[#e3e8ef] hover:bg-[#e3e8ef] active:scale-95 text-[#2b3648] rounded-lg text-[11px] font-bold border border-[#c3cdda] transition-all text-center"
                                        >
                                            +1000만
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => addAmount(100000000)}
                                            className="min-h-[42px] px-2 py-1.5 bg-[#e3e8ef] hover:bg-[#e3e8ef] active:scale-95 text-[#2b3648] rounded-lg text-[11px] font-bold border border-[#c3cdda] transition-all text-center"
                                        >
                                            +1억
                                        </button>
                                        <button
                                            type="button"
                                            onClick={setMax}
                                            className="min-h-[42px] px-2 py-1.5 bg-amber-100 hover:bg-amber-100 active:scale-95 text-amber-700 rounded-lg text-[11px] font-black border border-amber-400 transition-all text-center"
                                        >
                                            전액
                                        </button>
                                        <button
                                            type="button"
                                            onClick={clearAmount}
                                            className="min-h-[42px] px-2 py-1.5 bg-[#eef1f6] hover:bg-white active:scale-95 text-[#5b6a82] rounded-lg text-[11px] font-bold border border-[#c3cdda] transition-all text-center"
                                        >
                                            초기화
                                        </button>
                                    </div>

                                    {/* 하단 결정 버튼 */}
                                    <div className="flex gap-2.5 pt-3">
                                        <button
                                            type="button"
                                            onClick={() => setGoldTransferModal({ isOpen: false, mode: 'deposit', amount: '' })}
                                            className="flex-1 py-3 bg-[#e3e8ef] hover:bg-[#e3e8ef] active:scale-95 text-[#3d4b61] rounded-xl font-bold text-xs transition-all min-h-[46px]"
                                        >
                                            취소
                                        </button>
                                        <button
                                            type="submit"
                                            disabled={currentAmt <= 0 || currentAmt > maxAmount}
                                            className={`flex-1 py-3 rounded-xl font-extrabold text-xs transition-all active:scale-95 min-h-[46px] shadow-lg flex items-center justify-center gap-1.5 ${
                                                currentAmt <= 0 || currentAmt > maxAmount
                                                    ? 'bg-[#e3e8ef] text-[#8d99ab] cursor-not-allowed'
                                                    : isDeposit
                                                        ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-amber-500/20'
                                                        : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/20'
                                            }`}
                                        >
                                            {isDeposit ? (
                                                <>
                                                    <ArrowRight size={14} />
                                                    <span>{currentAmt > 0 ? `${currentAmt.toLocaleString()} 골드 맡기기` : '골드 맡기기'}</span>
                                                </>
                                            ) : (
                                                <>
                                                    <ArrowLeft size={14} />
                                                    <span>{currentAmt > 0 ? `${currentAmt.toLocaleString()} 골드 찾기` : '골드 찾기'}</span>
                                                </>
                                            )}
                                        </button>
                                    </div>
                                </form>
                            </div>
                        </div>
                    );
}
