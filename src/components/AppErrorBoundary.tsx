import React from 'react';
import { GameStorage } from '../storage';
import { getSaveSlotKey } from '../utils/npcGeneration';
import { compressData } from '../utils/saveDataCompression';
import { sanitizeSaveDataForExport } from '../services/saveExportSanitizer';

/** 저장 화면과 같은 범위: 0 = 자동 저장, 1~10 = 직접 저장 */
const SLOT_NUMBERS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

interface Slot {
    num: number;
    name: string;
    detail: string;
}

interface State {
    error: Error | null;
    componentStack: string;
    slots: Slot[] | null;
    busy: number | null;
    notice: string;
}

const buttonStyle: React.CSSProperties = {
    border: 0, borderRadius: 10, padding: '12px 16px', fontSize: 14, fontWeight: 800, cursor: 'pointer', color: '#fff', background: '#334155',
};

/**
 * 게임 화면 전체가 그리다가 멈췄을 때 흰 화면 대신 보여 주는 복구 화면.
 * 게임이 이미 죽은 상태에서 써야 하므로 게임 상태나 스타일시트에 기대지 않고, 저장소에서 직접 읽는다.
 */
export default class AppErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
    state: State = { error: null, componentStack: '', slots: null, busy: null, notice: '' };

    static getDerivedStateFromError(error: Error): Partial<State> {
        return { error: error instanceof Error ? error : new Error(String(error)) };
    }

    componentDidCatch(error: Error, info: React.ErrorInfo) {
        this.setState({ componentStack: (info.componentStack || '').split('\n').slice(0, 8).join('\n') });
        console.error('[게임 화면] 그리기 오류', error);
        this.loadSlots();
    }

    private async loadSlots() {
        const slots: Slot[] = [];
        for (const num of SLOT_NUMBERS) {
            try {
                const data = await GameStorage.get(getSaveSlotKey(num));
                const character = data?.character;
                if (!character) continue;
                slots.push({
                    num,
                    name: character.name || '이름 없음',
                    detail: character.level ? `Lv.${character.level}` : '',
                });
            } catch (e) {
                console.error(`[복구] 슬롯 ${num} 읽기 실패`, e);
            }
        }
        this.setState({ slots });
    }

    private async download(slot: Slot) {
        this.setState({ busy: slot.num, notice: '' });
        try {
            const key = getSaveSlotKey(slot.num);
            // 이미지를 되살리지 못해도 진행 기록은 꼭 받을 수 있게 한다
            const data = await GameStorage.getFull(key).catch(() => GameStorage.get(key));
            const code = await compressData(sanitizeSaveDataForExport(data, { preserveMedia: true, preserveFrameAnimation: true }));
            const url = URL.createObjectURL(new Blob([code], { type: 'text/plain' }));
            const link = document.createElement('a');
            link.href = url;
            link.download = `Shinryoku_Save_${slot.name}_${new Date().toISOString().split('T')[0]}.sav`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(url), 10000);
            this.setState({ notice: '파일을 내려받았습니다. 게임의 "파일 불러오기"로 되살릴 수 있습니다.' });
        } catch (e) {
            console.error('[복구] 백업 실패', e);
            this.setState({ notice: '백업 파일을 만들지 못했습니다. 다시 시작한 뒤 저장 창에서 내보내 주세요.' });
        } finally {
            this.setState({ busy: null });
        }
    }

    private restart = () => {
        // 대기 중인 자동 저장(0.35초 뒤 기록)이 끝날 시간을 준다
        setTimeout(() => window.location.reload(), 800);
        this.setState({ notice: '다시 시작하는 중입니다...' });
    };

    render() {
        const { error, componentStack, slots, busy, notice } = this.state;
        if (!error) return this.props.children;
        return (
            <div role="alert" style={{ position: 'fixed', inset: 0, zIndex: 100000, overflow: 'auto', background: '#0b1020', color: '#e2e8f0', padding: 16, fontFamily: 'sans-serif' }}>
                <div style={{ maxWidth: 520, margin: '32px auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <h1 style={{ margin: 0, fontSize: 20, color: '#fda4af' }}>게임 화면에 문제가 생겼습니다</h1>
                    <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6 }}>
                        저장된 기록은 이 기기에 남아 있습니다. 먼저 다시 시작해 보고, 같은 문제가 반복되면 백업 파일을 받아 두세요.
                    </p>
                    <button type="button" onClick={this.restart} style={{ ...buttonStyle, background: '#e11d48' }}>다시 시작</button>

                    <h2 style={{ margin: '8px 0 0', fontSize: 15 }}>세이브 백업</h2>
                    {slots === null && <p style={{ margin: 0, fontSize: 13, color: '#94a3b8' }}>저장 기록을 찾는 중...</p>}
                    {slots?.length === 0 && <p style={{ margin: 0, fontSize: 13, color: '#94a3b8' }}>백업할 저장 기록이 없습니다.</p>}
                    {slots?.map(slot => (
                        <button type="button" key={slot.num} disabled={busy !== null} onClick={() => this.download(slot)} style={{ ...buttonStyle, textAlign: 'left', opacity: busy !== null && busy !== slot.num ? 0.5 : 1 }}>
                            {slot.num === 0 ? '자동 저장' : `슬롯 ${slot.num}`} · {slot.name} {slot.detail}
                            <span style={{ float: 'right' }}>{busy === slot.num ? '만드는 중...' : '내려받기'}</span>
                        </button>
                    ))}
                    {notice && <p style={{ margin: 0, fontSize: 13, color: '#6ee7b7' }}>{notice}</p>}

                    <details style={{ fontSize: 12, color: '#94a3b8' }}>
                        <summary>오류 내용 (개발자에게 알려 주세요)</summary>
                        <pre style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{String(error.message || error)}{componentStack}</pre>
                    </details>
                </div>
            </div>
        );
    }
}
