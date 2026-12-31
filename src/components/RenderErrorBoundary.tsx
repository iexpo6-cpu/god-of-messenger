import React from 'react';

interface Props {
    /** 오류 창 제목 (예: 스킬 커스텀 개조실) */
    label: string;
    onClose: () => void;
    children: React.ReactNode;
}

interface State {
    error: Error | null;
    componentStack: string;
}

/**
 * 창 하나가 그리다가 오류를 내도 게임 전체가 하얗게 죽지 않게 막고,
 * 어떤 오류인지 화면에 보여 준다 (원인 추적용).
 */
export default class RenderErrorBoundary extends React.Component<Props, State> {
    state: State = { error: null, componentStack: '' };

    static getDerivedStateFromError(error: Error): Partial<State> {
        return { error };
    }

    componentDidCatch(error: Error, info: React.ErrorInfo) {
        this.setState({ componentStack: (info.componentStack || '').split('\n').slice(0, 8).join('\n') });
        console.error(`[${this.props.label}] 화면 그리기 오류`, error);
    }

    render() {
        const { error, componentStack } = this.state;
        if (!error) return this.props.children;
        return (
            <div className="game-overlay fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 p-4">
                <div className="w-full max-w-xl rounded-2xl border border-rose-500/50 bg-[#0c1324] p-5 text-slate-200 shadow-2xl">
                    <h3 className="text-base font-black text-rose-300">{this.props.label}을(를) 열다가 오류가 났습니다</h3>
                    <p className="mt-2 text-xs text-slate-400">아래 내용을 개발자에게 알려 주세요. 창을 닫으면 게임은 계속됩니다.</p>
                    <pre className="mt-3 max-h-60 overflow-auto whitespace-pre-wrap rounded-lg bg-black/50 p-3 text-xs text-rose-200">
                        {String(error.message || error)}
                        {componentStack ? `\n${componentStack}` : ''}
                    </pre>
                    <div className="mt-4 flex justify-end">
                        <button
                            onClick={this.props.onClose}
                            className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-bold text-white hover:bg-rose-500"
                        >
                            닫기
                        </button>
                    </div>
                </div>
            </div>
        );
    }
}
