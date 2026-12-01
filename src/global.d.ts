// 전역 타입 보강

export {};

declare global {
    interface Window {
        /** Google AI Studio에서 실행될 때만 주입되는 API 키 선택 도우미 */
        aistudio?: {
            hasSelectedApiKey: () => Promise<boolean>;
            openSelectKey: () => Promise<void>;
        };
    }
}
