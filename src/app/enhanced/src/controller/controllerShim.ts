import { CONTROLLER_CONFIG_STORAGE_KEY, isGamescopeEnvironment } from './controllerConfig';

let shimInstalled = false;
let suppressed = false;

function readInitialEnabledFromStorage(): boolean {
    try {
        const raw = localStorage.getItem(CONTROLLER_CONFIG_STORAGE_KEY);
        if (!raw) return isGamescopeEnvironment();
        const parsed = JSON.parse(raw);
        return Boolean(parsed?.enabled);
    } catch {
        return isGamescopeEnvironment();
    }
}

export function setupControllerShim(): void {
    if (shimInstalled) return;
    shimInstalled = true;

    suppressed = readInitialEnabledFromStorage();

    const origGetGamepads =
        typeof Navigator !== 'undefined' &&
        Navigator.prototype &&
        typeof Navigator.prototype.getGamepads === 'function'
            ? Navigator.prototype.getGamepads
            : (navigator && typeof navigator.getGamepads === 'function'
                ? navigator.getGamepads.bind(navigator)
                : null);

    if (typeof Navigator !== 'undefined' && Navigator.prototype && origGetGamepads) {
        try {
            Object.defineProperty(Navigator.prototype, 'getGamepads', {
                configurable: true,
                writable: true,
                value: function getGamepads() {
                    if (suppressed) {
                        return [null, null, null, null];
                    }
                    return origGetGamepads.call(this);
                },
            });
        } catch (_) {
            // Ignore if non-configurable
        }
    }

    const blockEvent = (e: Event) => {
        if (suppressed) {
            e.stopImmediatePropagation();
        }
    };
    window.addEventListener('gamepadconnected', blockEvent, true);
    window.addEventListener('gamepaddisconnected', blockEvent, true);

    (window as any).__STREMIO_ENHANCED_GAMEPAD_SHIM__ = {
        setSuppressed(next: boolean) {
            suppressed = Boolean(next);
        },
        isSuppressed() {
            return suppressed;
        },
    };
}

export function setNativeGamepadSuppressed(next: boolean): void {
    suppressed = Boolean(next);
    if ((window as any).__STREMIO_ENHANCED_GAMEPAD_SHIM__) {
        (window as any).__STREMIO_ENHANCED_GAMEPAD_SHIM__.setSuppressed(suppressed);
    }
}
