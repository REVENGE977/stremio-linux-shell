import { EnhancedData, ExternalPlayerPaths } from '../types';
import { postEnhancedMessage } from '../utils/dom';
import { getActiveDispatch, getActiveGetState } from '../core/permanentCore';
import { modalManager } from '../components/modals/modalManager';

export type ExternalPlayerId = 'disabled' | 'vlc' | 'mpv';

interface ExternalPlayerEvent {
    type: 'position' | 'closed';
    position?: number | null;
    duration?: number | null;
    state?: string;
    player?: string;
}

interface SavedExternalPlaybackContext {
    selected: any;
    metaDetails?: {
        id?: string;
        type?: string;
        name?: string;
        poster?: string;
        runtime?: string;
    };
    seriesInfo?: {
        season?: number;
        episode?: number;
    };
    runtimeSeconds?: number;
    savedDurationMs?: number;
}

let currentExternalPlayer: ExternalPlayerId = 'disabled';
let vlcCustomPath = '';
let mpvCustomPath = '';
let detectedPaths: ExternalPlayerPaths = { vlc: null, mpv: null };
let isLaunching = false;
let lastLaunchTime = 0;
const LAUNCH_COOLDOWN_MS = 3000;
let activeContext: SavedExternalPlaybackContext | null = null;
let initialized = false;

const pendingPathRequests = new Map<string, (paths: ExternalPlayerPaths) => void>();
const pendingLaunchRequests = new Map<string, (res: { success: boolean; error?: string }) => void>();

export function getExternalPlayer(): ExternalPlayerId {
    return currentExternalPlayer;
}

export function getExternalPlayerPath(player: 'vlc' | 'mpv'): string {
    return player === 'vlc' ? vlcCustomPath : mpvCustomPath;
}

export function getDetectedExternalPlayerPaths(): ExternalPlayerPaths {
    return detectedPaths;
}

export function syncExternalPlayerUI(): void {
    const select = document.getElementById('external-player-dropdown') as HTMLSelectElement | null;
    if (select) {
        select.value = currentExternalPlayer;
    }
    const vlcRow = document.getElementById('vlc-path-option');
    if (vlcRow) {
        vlcRow.style.display = currentExternalPlayer === 'vlc' ? '' : 'none';
    }
    const mpvRow = document.getElementById('mpv-path-option');
    if (mpvRow) {
        mpvRow.style.display = currentExternalPlayer === 'mpv' ? '' : 'none';
    }
    const vlcInput = document.getElementById('external-player-vlc-path') as HTMLInputElement | null;
    if (vlcInput && document.activeElement !== vlcInput) {
        vlcInput.value = vlcCustomPath;
    }
    const mpvInput = document.getElementById('external-player-mpv-path') as HTMLInputElement | null;
    if (mpvInput && document.activeElement !== mpvInput) {
        mpvInput.value = mpvCustomPath;
    }
}

export function updateExternalPlayerData(data: EnhancedData): void {
    if (typeof data.externalPlayer === 'string') {
        const lower = data.externalPlayer.toLowerCase();
        currentExternalPlayer = lower === 'vlc' || lower === 'mpv' ? lower : 'disabled';
    }
    if (typeof data.externalPlayerVlcPath === 'string') {
        vlcCustomPath = data.externalPlayerVlcPath;
    }
    if (typeof data.externalPlayerMpvPath === 'string') {
        mpvCustomPath = data.externalPlayerMpvPath;
    }
    if (data.externalPlayerPaths) {
        detectedPaths = data.externalPlayerPaths;
    }
    syncExternalPlayerUI();
}

export function requestExternalPlayerPaths(): Promise<ExternalPlayerPaths> {
    return new Promise((resolve) => {
        const id = 'ep_' + Math.random().toString(36).slice(2, 9);
        const timer = setTimeout(() => {
            pendingPathRequests.delete(id);
            resolve(detectedPaths);
        }, 4000);
        pendingPathRequests.set(id, (paths) => {
            clearTimeout(timer);
            detectedPaths = paths;
            resolve(paths);
        });
        postEnhancedMessage('getExternalPlayerPaths', { id });
    });
}

export async function setExternalPlayer(player: ExternalPlayerId): Promise<void> {
    currentExternalPlayer = player;
    syncExternalPlayerUI();
    postEnhancedMessage('setExternalPlayer', { player });

    if (player !== 'disabled') {
        const customPath = getExternalPlayerPath(player);
        if (!customPath) {
            const paths = await requestExternalPlayerPaths();
            const found = player === 'vlc' ? paths.vlc : paths.mpv;
            if (!found) {
                await modalManager.showAlert(
                    'warning',
                    'Player Not Found',
                    `${player.toUpperCase()} was not found on your system. You can install it or set a custom path to the executable below.`,
                    ['OK']
                );
            }
        }
    }
}

export function setExternalPlayerPath(player: 'vlc' | 'mpv', path: string): void {
    const trimmed = path.trim();
    if (player === 'vlc') vlcCustomPath = trimmed;
    else mpvCustomPath = trimmed;
    postEnhancedMessage('setExternalPlayerPath', { player, path: trimmed });
}

function formatTime(seconds: number): string {
    const s = Math.max(0, Math.floor(seconds));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const rem = s % 60;
    if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
    return `${m}:${String(rem).padStart(2, '0')}`;
}

function parseRuntimeSeconds(runtime?: string): number | undefined {
    if (!runtime) return undefined;
    const match = runtime.match(/(\d+)/);
    return match ? parseInt(match[1], 10) * 60 : undefined;
}

async function waitForPlayerCoreState(maxWaitMs = 8000): Promise<any | null> {
    const started = Date.now();
    while (Date.now() - started < maxWaitMs) {
        if (!location.hash.startsWith('#/player')) return null;
        try {
            const getState = getActiveGetState();
            const state = getState ? await Promise.resolve(getState('player')) : null;
            const streamUrl =
                state?.selected?.stream?.url ||
                state?.stream?.content?.url ||
                state?.selected?.stream?.externalUrl;
            if (streamUrl) {
                return state;
            }
        } catch (_) {}
        await new Promise((r) => setTimeout(r, 250));
    }
    return null;
}

async function syncProgressToStremio(
    positionSec: number,
    durationSec: number | null,
    ctx: SavedExternalPlaybackContext
): Promise<void> {
    const dispatch = getActiveDispatch();
    if (!dispatch || !ctx.selected) return;

    const timeMs = Math.max(0, Math.round(positionSec * 1000));
    let durationMs = durationSec && durationSec > 0 ? Math.round(durationSec * 1000) : 0;
    if (durationMs <= 0 && ctx.savedDurationMs && ctx.savedDurationMs > 0) {
        durationMs = ctx.savedDurationMs;
    }
    if (durationMs <= 0 && ctx.runtimeSeconds && ctx.runtimeSeconds > 0) {
        durationMs = ctx.runtimeSeconds * 1000;
    }
    if (durationMs <= 0) {
        durationMs = Math.max(timeMs + 60_000, 3_600_000);
    }

    const isCompleted = durationMs > 0 && timeMs / durationMs >= 0.9;

    try {
        dispatch({
            action: 'Load',
            args: {
                model: 'Player',
                args: ctx.selected,
            },
        });
        await new Promise((r) => setTimeout(r, 350));
        dispatch({
            action: 'Player',
            args: {
                action: 'TimeChanged',
                args: {
                    time: timeMs,
                    duration: durationMs,
                    device: 'stremio-enhanced',
                },
            },
        });
        if (isCompleted) {
            dispatch({
                action: 'Player',
                args: { action: 'Ended' },
            });
        }
        await new Promise((r) => setTimeout(r, 150));
        dispatch({ action: 'Unload' }, 'player');

        modalManager.showToast(
            'extPlayerSync',
            'Watch Progress Synced',
            `Saved position: ${formatTime(positionSec)}`,
            'success'
        );
    } catch (err) {
        console.error('[Enhanced ExternalPlayer] Failed to sync watch progress:', err);
    }
}

function updateDiscordForExternalPlayer(ev: ExternalPlayerEvent): void {
    if (!activeContext?.metaDetails?.name) return;
    const meta = activeContext.metaDetails;
    const statePrefix = ev.state === 'paused' ? 'Paused' : 'Watching';
    let stateStr = statePrefix;
    if (meta.type === 'series' && activeContext.seriesInfo?.episode) {
        const isKitsu = (meta.id || '').startsWith('kitsu:');
        const epLabel = !isKitsu && activeContext.seriesInfo.season
            ? `S${activeContext.seriesInfo.season} E${activeContext.seriesInfo.episode}`
            : `E${activeContext.seriesInfo.episode}`;
        stateStr = `${statePrefix} ${epLabel}`;
    }
    postEnhancedMessage('setDiscordActivity', {
        details: meta.name,
        state: stateStr,
        image: meta.poster || null,
    });
}

function launchExternalPlayerIpc(
    player: 'vlc' | 'mpv',
    streamUrl: string,
    customPath: string | undefined,
    subtitles: Array<{ url: string; lang?: string }>,
    startTime: number | undefined
): Promise<{ success: boolean; error?: string }> {
    return new Promise((resolve) => {
        const id = 'epl_' + Math.random().toString(36).slice(2, 9);
        const timer = setTimeout(() => {
            pendingLaunchRequests.delete(id);
            resolve({ success: false, error: 'Timed out launching external player.' });
        }, 10000);
        pendingLaunchRequests.set(id, (res) => {
            clearTimeout(timer);
            resolve(res);
        });
        postEnhancedMessage('launchExternalPlayer', {
            id,
            player,
            streamUrl,
            customPath: customPath || null,
            subtitles,
            startTime: startTime ?? null,
        });
    });
}

async function launchExternal(player: 'vlc' | 'mpv'): Promise<void> {
    isLaunching = true;
    lastLaunchTime = Date.now();
    try {
        const state = await waitForPlayerCoreState();
        if (!state) return;

        const streamUrl: string | undefined =
            state?.stream?.content?.url ||
            state?.selected?.stream?.url ||
            state?.selected?.stream?.externalUrl;
        if (!streamUrl) {
            modalManager.showToast('extPlayerError', 'External Player', 'Could not get stream URL.', 'fail');
            return;
        }

        const savedOffsetMs = Number(state?.libraryItem?.state?.timeOffset || 0);
        const savedDurationMs = Number(state?.libraryItem?.state?.duration || 0);
        const startTimeSec =
            savedOffsetMs > 5000 && (savedDurationMs <= 0 || savedOffsetMs / savedDurationMs < 0.9)
                ? savedOffsetMs / 1000
                : undefined;

        const metaContent = state?.metaItem?.content?.content || state?.metaItem?.content || {};
        const seriesInfo = state?.seriesInfo || {};

        activeContext = {
            selected: state?.selected ?? null,
            metaDetails: {
                id: metaContent.id,
                type: metaContent.type,
                name: metaContent.name,
                poster: metaContent.poster,
                runtime: metaContent.runtime,
            },
            seriesInfo: {
                season: seriesInfo.season,
                episode: seriesInfo.episode,
            },
            runtimeSeconds: parseRuntimeSeconds(metaContent.runtime),
            savedDurationMs: savedDurationMs > 0 ? savedDurationMs : undefined,
        };

        const streamSubs = Array.isArray(state?.stream?.content?.subtitles)
            ? state.stream.content.subtitles
            : Array.isArray(state?.selected?.stream?.subtitles)
                ? state.selected.stream.subtitles
                : [];
        const extraSubs = Array.isArray(state?.subtitles) ? state.subtitles : [];
        const allSubs = [...streamSubs, ...extraSubs]
            .filter((s: any) => s && typeof s.url === 'string' && s.url.startsWith('http'))
            .map((s: any) => ({ url: s.url, lang: s.lang || '' }));

        // Stop embedded MPV and navigate back out of the built-in player
        try {
            (window as any).ipc?.postMessage?.(
                JSON.stringify({ type: 6, args: ['mpv-command', ['stop']] })
            );
        } catch (_) {}
        window.history.back();

        const customPath = getExternalPlayerPath(player) || undefined;
        const result = await launchExternalPlayerIpc(player, streamUrl, customPath, allSubs, startTimeSec);
        if (result.success) {
            modalManager.showToast(
                'extPlayerLaunch',
                'External Player',
                `Opening stream in ${player.toUpperCase()}...`,
                'success'
            );
        } else {
            activeContext = null;
            modalManager.showToast(
                'extPlayerError',
                'External Player',
                result.error || 'Failed to launch external player.',
                'fail'
            );
        }
    } finally {
        isLaunching = false;
    }
}

export function checkExternalPlayer(): void {
    if (isLaunching) return;
    if (Date.now() - lastLaunchTime < LAUNCH_COOLDOWN_MS) return;
    if (currentExternalPlayer === 'disabled') return;
    if (!location.hash.startsWith('#/player')) return;

    launchExternal(currentExternalPlayer);
}

export function setupExternalPlayer(): void {
    if (initialized) return;
    initialized = true;

    (window as any).__receiveExternalPlayerPaths = function (id: string, paths: ExternalPlayerPaths) {
        const resolver = pendingPathRequests.get(id);
        if (resolver) {
            pendingPathRequests.delete(id);
            resolver(paths);
        }
    };

    (window as any).__receiveExternalPlayerLaunch = function (
        id: string,
        res: { success: boolean; error?: string }
    ) {
        const resolver = pendingLaunchRequests.get(id);
        if (resolver) {
            pendingLaunchRequests.delete(id);
            resolver(res);
        }
    };

    (window as any).__receiveExternalPlayerEvent = async function (ev: ExternalPlayerEvent) {
        if (!ev) return;
        if (ev.type === 'position') {
            updateDiscordForExternalPlayer(ev);
        } else if (ev.type === 'closed') {
            const ctx = activeContext;
            activeContext = null;
            postEnhancedMessage('clearDiscordActivity');
            if (!ctx) return;
            const pos = typeof ev.position === 'number' && Number.isFinite(ev.position) ? ev.position : null;
            const dur = typeof ev.duration === 'number' && Number.isFinite(ev.duration) ? ev.duration : null;
            if (pos !== null && pos > 5) {
                await syncProgressToStremio(pos, dur, ctx);
            }
        }
    };
}
