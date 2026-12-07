/**
 * 배경 음악 (public/assets/audio/*.mp3)
 * - title / title2: 타이틀·기본 화면 (접속할 때마다 번갈아)
 * - town: 도시 · home: 기지 · battle: 전투
 */
export type BgmTrackId = 'title' | 'title2' | 'town' | 'home' | 'battle';

const TITLE_TURN_KEY = 'bgm_title_turn';
/** 이번 접속의 타이틀 곡: 지난번과 다른 곡으로 번갈아 고른다 */
export const SESSION_TITLE_TRACK: BgmTrackId = (() => {
  try {
    const next = localStorage.getItem(TITLE_TURN_KEY) === 'title' ? 'title2' : 'title';
    localStorage.setItem(TITLE_TURN_KEY, next);
    return next;
  } catch {
    return 'title';
  }
})();

const BGM_VOLUME_KEY = 'game_bgm_volume';
export const BGM_VOLUME_CHANGED_EVENT = 'game_bgm_volume_changed';

function resolveBgmUrl(trackId: BgmTrackId): string {
  const base = (import.meta as any).env?.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}assets/audio/${trackId}.mp3`;
}

export function getStoredBgmVolume(): number {
  try {
    const raw = localStorage.getItem(BGM_VOLUME_KEY);
    if (raw === null) return 50;
    const parsed = parseInt(raw, 10);
    if (Number.isNaN(parsed)) return 50;
    return Math.max(0, Math.min(100, parsed));
  } catch {
    return 50;
  }
}

export function setStoredBgmVolume(volume: number): number {
  const clamped = Math.max(0, Math.min(100, Math.round(volume)));
  try {
    localStorage.setItem(BGM_VOLUME_KEY, String(clamped));
  } catch {
    // ignore storage errors
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<number>(BGM_VOLUME_CHANGED_EVENT, { detail: clamped }));
  }
  return clamped;
}

class BgmManager {
  private audio: HTMLAudioElement | null = null;
  private currentTrack: BgmTrackId | null = null;
  private shouldPlay = false;
  /** 전투 중 캐릭터 전용 테마곡이 나오는 동안은 잠시 멈춘다 */
  private suppressed = false;
  private unlockBound = false;
  private initialized = false;

  private ensureInit() {
    if (this.initialized || typeof window === 'undefined') return;
    this.initialized = true;

    window.addEventListener(BGM_VOLUME_CHANGED_EVENT, (e: Event) => {
      const custom = e as CustomEvent<number>;
      const vol = typeof custom.detail === 'number' ? custom.detail : getStoredBgmVolume();
      this.applyVolume(vol);
    });

    window.addEventListener('storage', (e: StorageEvent) => {
      if (e.key === BGM_VOLUME_KEY) {
        this.applyVolume(getStoredBgmVolume());
      }
    });
  }

  private applyVolume(volPercent: number) {
    if (!this.audio) return;
    const normalized = Math.max(0, Math.min(1, volPercent / 100));
    this.audio.volume = normalized;
    this.audio.muted = normalized === 0;
  }

  private bindAutoplayUnlock() {
    if (this.unlockBound || typeof window === 'undefined') return;
    this.unlockBound = true;

    const tryUnlock = () => {
      if (!this.shouldPlay || this.suppressed || !this.audio) return;
      if (this.audio.paused) {
        this.audio.play().then(() => {
          this.unbindAutoplayUnlock();
        }).catch(() => {
          // 여전히 차단되면 다음 상호작용 대기
        });
      } else {
        this.unbindAutoplayUnlock();
      }
    };

    window.addEventListener('pointerdown', tryUnlock, { passive: true });
    window.addEventListener('keydown', tryUnlock, { passive: true });
    this._unlockHandler = tryUnlock;
  }

  private _unlockHandler: (() => void) | null = null;

  private unbindAutoplayUnlock() {
    if (!this.unlockBound || typeof window === 'undefined' || !this._unlockHandler) return;
    window.removeEventListener('pointerdown', this._unlockHandler);
    window.removeEventListener('keydown', this._unlockHandler);
    this.unlockBound = false;
    this._unlockHandler = null;
  }

  public play(trackId: BgmTrackId) {
    if (typeof window === 'undefined') return;
    this.ensureInit();
    this.shouldPlay = true;

    if (!this.audio || this.currentTrack !== trackId) {
      if (this.audio) {
        this.audio.pause();
      }
      const nextAudio = new Audio(resolveBgmUrl(trackId));
      nextAudio.loop = true;
      nextAudio.preload = 'auto';
      this.audio = nextAudio;
      this.currentTrack = trackId;
    }

    this.applyVolume(getStoredBgmVolume());
    this.resume();
  }

  private resume() {
    if (!this.audio || !this.shouldPlay || this.suppressed || !this.audio.paused) return;
    this.audio.play().catch(() => {
      // 브라우저 자동재생 정책 차단 시 첫 클릭/키 입력에서 자동 재개
      this.bindAutoplayUnlock();
    });
  }

  public pause() {
    this.shouldPlay = false;
    if (this.audio && !this.audio.paused) {
      this.audio.pause();
    }
  }

  /** 다른 음악(전투 중 캐릭터 테마곡)이 나오는 동안 멈췄다가, 끝나면 이어서 재생한다 */
  public setSuppressed(on: boolean) {
    if (this.suppressed === on) return;
    this.suppressed = on;
    if (on) {
      if (this.audio && !this.audio.paused) this.audio.pause();
    } else {
      this.resume();
    }
  }
}

export const bgmManager = new BgmManager();
