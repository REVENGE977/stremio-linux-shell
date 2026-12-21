import { EnhancedData } from '../types';
import { postEnhancedMessage } from '../utils/dom';
import { modalManager } from '../components/modals/modalManager';

export const ASPECT_RATIO_PRESETS: ReadonlyArray<{ id: string; label: string }> = [
    { id: 'default', label: 'Default (Auto)' },
    { id: '16:9', label: '16:9' },
    { id: '16:10', label: '16:10' },
    { id: '21:9', label: '21:9 (Ultrawide)' },
    { id: '4:3', label: '4:3' },
    { id: 'fill', label: 'Crop to Fill' },
];

let frameInterpolationEnabled = false;
let currentAspectRatio = 'default';
let initialized = false;

function isPlayerRoute(): boolean {
    const hash = window.location.hash || '';
    if (hash.startsWith('#/player') || hash.includes('/player/')) return true;
    return document.querySelector('[class*="player-container"]') !== null;
}

function isEditableTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName.toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select' || target.isContentEditable;
}

export function isFrameInterpolationEnabled(): boolean {
    return frameInterpolationEnabled;
}

export function getAspectRatio(): string {
    return currentAspectRatio;
}

export function syncFrameInterpolationToggle(): void {
    const toggle = document.getElementById('frameinterpolationToggle');
    if (!toggle) return;
    toggle.classList.toggle('checked', frameInterpolationEnabled);
    toggle.setAttribute('aria-checked', frameInterpolationEnabled ? 'true' : 'false');
}

export function syncAspectRatioSelect(): void {
    const select = document.getElementById('aspectratioSelect') as HTMLSelectElement | null;
    if (!select) return;
    select.value = currentAspectRatio;
}

export function setFrameInterpolation(enabled: boolean): void {
    frameInterpolationEnabled = Boolean(enabled);
    syncFrameInterpolationToggle();
    postEnhancedMessage('setFrameInterpolation', { enabled: frameInterpolationEnabled });
}

export function setAspectRatio(ratio: string): void {
    const valid = ASPECT_RATIO_PRESETS.some((p) => p.id === ratio) ? ratio : 'default';
    currentAspectRatio = valid;
    syncAspectRatioSelect();
    postEnhancedMessage('setAspectRatio', { ratio: valid });
}

export function cycleAspectRatio(): void {
    const idx = ASPECT_RATIO_PRESETS.findIndex((p) => p.id === currentAspectRatio);
    const next = ASPECT_RATIO_PRESETS[(idx + 1) % ASPECT_RATIO_PRESETS.length];
    setAspectRatio(next.id);
    modalManager.showToast('aspectRatioToast', 'Aspect Ratio', next.label, 'info');
}

export function updatePlaybackEnhancementsData(data: EnhancedData): void {
    if (typeof data.frameInterpolation === 'boolean') {
        frameInterpolationEnabled = data.frameInterpolation;
        syncFrameInterpolationToggle();
    }
    if (typeof data.aspectRatio === 'string' && data.aspectRatio) {
        currentAspectRatio = data.aspectRatio;
        syncAspectRatioSelect();
    }
}

export function setupPlaybackEnhancements(): void {
    if (initialized) return;
    initialized = true;

    window.addEventListener(
        'keydown',
        (e: KeyboardEvent) => {
            if (!isPlayerRoute() || isEditableTarget(e.target)) return;
            if (e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey && e.key.toLowerCase() === 'a') {
                e.preventDefault();
                e.stopPropagation();
                cycleAspectRatio();
            }
        },
        true
    );
}
