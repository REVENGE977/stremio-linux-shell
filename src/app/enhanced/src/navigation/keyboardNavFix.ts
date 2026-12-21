const STYLE_ID = 'stremio-enhanced-spatial-nav-fix';
const PATCH_POLL_INTERVAL_MS = 100;
const PATCH_TIMEOUT_MS = 15000;
const NAV_INPUT_TTL_MS = 1200;

const NAV_KEYS = new Set([
    'ArrowUp',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
    'Tab',
    'PageUp',
    'PageDown',
    'Home',
    'End',
]);

const ARROW_TO_DIR: Record<string, string> = {
    ArrowUp: 'up',
    ArrowDown: 'down',
    ArrowLeft: 'left',
    ArrowRight: 'right',
};

const FOCUSABLE_SELECTOR = [
    'a[href]:not([tabindex="-1"]):not([data-gamepad-skip])',
    'button:not([disabled]):not([tabindex="-1"]):not([data-gamepad-skip])',
    'input:not([disabled]):not([type="hidden"]):not([tabindex="-1"]):not([data-gamepad-skip])',
    'select:not([disabled]):not([tabindex="-1"]):not([data-gamepad-skip])',
    'textarea:not([disabled]):not([tabindex="-1"]):not([data-gamepad-skip])',
    '[tabindex]:not([tabindex="-1"]):not([data-gamepad-skip])',
    '[role="button"]:not([aria-disabled="true"]):not([tabindex="-1"]):not([data-gamepad-skip])',
    '[role="switch"]:not([aria-disabled="true"]):not([tabindex="-1"]):not([data-gamepad-skip])',
].join(', ');

const CARD_CONTAINER_SELECTOR = [
    '[class*="meta-item-container-"]',
    '[class*="meta-item-"]:not([class*="meta-item-link-"])',
    '[class*="video-container-"]',
    '[class*="addon-container-"]',
    '.marketplace-item-card',
    '.enhanced-option',
    '.enhanced-shader-card',
].join(', ');

const MODAL_SELECTOR = [
    '#enhanced-controller-select-modal',
    '#stremio-enhanced-shader-popover',
    '[class*="subtitles-menu-container-"]',
    '[class*="audio-menu-container-"]',
    '[class*="videos-menu-container-"]',
    '[class*="speed-menu-container-"]',
    '[class*="options-menu-container-"]',
    '[class*="info-menu-container-"]',
    '[class*="statistics-menu-container-"]',
    '[class*="side-drawer-"]',
    '[class*="modal-dialog-container-"]',
    '[id^="alert-modal-"]',
    '[id$="-settings-modal"]',
    '[id^="enhanced-prompt-modal"]',
    '[class*="modals-container-"] > *',
].join(', ');

let initialized = false;
let patchedSearch = false;
let patchedFocus = false;
let lastInputWasNav = false;
let lastNavTimestamp = 0;
let lastNavDir: string | null = null;
let lastNavOrigin: Element | null = null;
let pendingSpatialTarget: Element | null = null;
let lastContentFocus: Element | null = null;
let lastCycleTabAt = 0;
let lastCycleTabDelta = 0;

function isPlayerRoute(): boolean {
    const hash = window.location.hash || '';
    return hash.startsWith('#/player') || hash.includes('/player/');
}

function markNavInput(dir?: string | null, origin?: Element | null): void {
    lastInputWasNav = true;
    lastNavTimestamp = Date.now();
    if (dir !== undefined) lastNavDir = dir;
    if (origin !== undefined) lastNavOrigin = origin;
}

function getInterfaceScale(): number {
    const raw = parseFloat(
        window.getComputedStyle(document.documentElement).getPropertyValue('--interface-scale')
    );
    return Number.isFinite(raw) && raw > 0 ? raw : 1;
}

function toInterfaceRect(rect: DOMRect, scale: number) {
    if (scale === 1) {
        return {
            left: rect.left,
            right: rect.right,
            top: rect.top,
            bottom: rect.bottom,
            width: rect.width,
            height: rect.height,
        };
    }
    return {
        left: rect.left / scale,
        right: rect.right / scale,
        top: rect.top / scale,
        bottom: rect.bottom / scale,
        width: rect.width / scale,
        height: rect.height / scale,
    };
}

function getHorizontalRowContainer(el: Element | null): Element | null {
    if (!(el instanceof Element)) return null;
    const items = el.closest('[class*="meta-items-container-"]');
    if (!items) return null;
    const style = window.getComputedStyle(items);
    const isScrollableX =
        style.overflowX === 'auto' ||
        style.overflowX === 'scroll' ||
        style.overflowX === 'overlay';
    const isSingleRowFlex =
        (style.display === 'flex' || style.display === 'inline-flex') &&
        style.flexDirection === 'row' &&
        style.flexWrap !== 'wrap';
    return (isScrollableX || isSingleRowFlex) ? items : null;
}

function isActiveRouteElement(el: Element): boolean {
    const rc = el.closest('.route-container');
    if (!rc || !rc.parentElement) return true;
    return rc === rc.parentElement.lastElementChild;
}

function isCandidateVisibleForSpatialNav(el: unknown): el is Element {
    if (!(el instanceof Element)) return false;
    if (!el.isConnected) return false;
    if (el.hasAttribute('disabled')) return false;
    if (el.getAttribute('aria-disabled') === 'true') return false;
    if (el.getAttribute('aria-hidden') === 'true') return false;
    if (el.closest('[inert], [aria-hidden="true"]')) return false;
    if (!isActiveRouteElement(el)) return false;

    if (el.getClientRects().length === 0) return false;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;

    const style = window.getComputedStyle(el);
    if (
        style.display === 'none' ||
        style.visibility === 'hidden' ||
        style.visibility === 'collapse' ||
        parseFloat(style.opacity) === 0
    ) {
        return false;
    }

    let anc = el.parentElement;
    while (anc && anc !== document.documentElement) {
        const ancStyle = window.getComputedStyle(anc);
        if (parseFloat(ancStyle.opacity) === 0) {
            return false;
        }
        anc = anc.parentElement;
    }

    return true;
}

function findHorizontalRowCandidate(origin: Element, row: Element, dir: string): Element | null {
    if (dir !== 'left' && dir !== 'right') return null;
    const candidates = Array.from(row.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
        (el) => el !== origin && isCandidateVisibleForSpatialNav(el)
    );
    if (!candidates.length) return null;

    const originRect = origin.getBoundingClientRect();
    const originCx = originRect.left + originRect.width / 2;
    const originCy = originRect.top + originRect.height / 2;

    let best: Element | null = null;
    let bestScore = Infinity;

    for (let i = 0; i < candidates.length; i++) {
        const el = candidates[i];
        const r = el.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;

        let primary = 0;
        if (dir === 'right') {
            if (cx <= originCx + 2) continue;
            primary = Math.max(0, r.left - originRect.right) + (cx - originCx) * 0.25;
        } else {
            if (cx >= originCx - 2) continue;
            primary = Math.max(0, originRect.left - r.right) + (originCx - cx) * 0.25;
        }

        const score = primary + Math.abs(cy - originCy) * 2;
        if (score < bestScore) {
            bestScore = score;
            best = el;
        }
    }

    return best;
}

function getActiveModalContainer(): Element | null {
    const matches = Array.from(document.querySelectorAll(MODAL_SELECTOR));
    for (let i = matches.length - 1; i >= 0; i--) {
        const modal = matches[i];
        if (isCandidateVisibleForSpatialNav(modal)) {
            return modal;
        }
    }
    return null;
}

function isRootSearchContainer(container: unknown): boolean {
    return (
        !container ||
        container === document ||
        container === document.documentElement ||
        container === document.body
    );
}

function ensureNavBarsFocusable(): void {
    const navItems = document.querySelectorAll(
        '[class*="vertical-nav-bar"] [class*="nav-tab-button"], ' +
        '[class*="horizontal-nav-bar"] [class*="back-button"], ' +
        '[class*="horizontal-nav-bar"] [class*="button-container"]'
    );
    for (let i = 0; i < navItems.length; i++) {
        const item = navItems[i];
        if (!(item instanceof HTMLElement)) continue;
        if (!isCandidateVisibleForSpatialNav(item)) continue;
        if (item.querySelector(FOCUSABLE_SELECTOR)) continue;
        if (item.tabIndex < 0) {
            item.setAttribute('tabindex', '0');
        }
    }
}

function getElementCenter(rect: DOMRect) {
    return {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
    };
}

function pickNearestElement(candidates: Element[], refEl: Element | null): Element | null {
    if (!candidates.length) return null;
    if (!(refEl instanceof Element) || refEl === document.body || refEl === document.documentElement) {
        return candidates[0];
    }
    const refCenter = getElementCenter(refEl.getBoundingClientRect());
    let best = candidates[0];
    let bestDist = Infinity;
    for (let i = 0; i < candidates.length; i++) {
        const el = candidates[i];
        const c = getElementCenter(el.getBoundingClientRect());
        const dx = c.x - refCenter.x;
        const dy = c.y - refCenter.y;
        const dist = dx * dx + dy * dy;
        if (dist < bestDist) {
            bestDist = dist;
            best = el;
        }
    }
    return best;
}

function normalizeRouteHash(hash: string | null | undefined): string {
    return (hash || '').trim().replace(/\/+$/, '').toLowerCase();
}

function isExternalSettingsLink(el: Element): boolean {
    if (el.getAttribute('target') === '_blank') return true;
    const href = (el.getAttribute('href') || '').trim();
    if (!href) return false;
    return /^(https?:|mailto:|tel:|javascript:)/i.test(href);
}

function isNavItemMarkedSelected(el: Element): boolean {
    return (
        Array.from(el.classList).some((c) => c === 'selected' || c.startsWith('selected-')) ||
        el.getAttribute('aria-selected') === 'true' ||
        el.getAttribute('aria-current') === 'page'
    );
}

function findActiveSettingsNavIndex(items: Element[]): number {
    const rawHash = window.location.hash || '';
    const enhancedMatch = rawHash.match(/^#\/settings\/enhanced(?:\/([a-z]+))?/i);
    if (enhancedMatch) {
        const cat = (enhancedMatch[1] || 'themes').toLowerCase();
        const byData = items.findIndex(
            (el) => (el.getAttribute('data-enhanced-item') || '').toLowerCase() === cat
        );
        if (byData >= 0) return byData;
        const expectedHref = `#/settings/enhanced/${cat}`;
        const byHref = items.findIndex(
            (el) => normalizeRouteHash(el.getAttribute('href')) === expectedHref
        );
        if (byHref >= 0) return byHref;
    }

    const normHash = normalizeRouteHash(rawHash);
    if (normHash.startsWith('#/settings')) {
        const byHref = items.findIndex(
            (el) =>
                !el.hasAttribute('data-enhanced-item') &&
                normalizeRouteHash(el.getAttribute('href')) === normHash
        );
        if (byHref >= 0) return byHref;

        const nativeSelected = items.findIndex(
            (el) => !el.hasAttribute('data-enhanced-item') && isNavItemMarkedSelected(el)
        );
        if (nativeSelected >= 0) return nativeSelected;
    }

    return items.findIndex(isNavItemMarkedSelected);
}

function pickSelectedOrNearest(container: Element | null, selector: string, refEl: Element | null): Element | null {
    if (!container) return null;
    const all = Array.from(container.querySelectorAll(selector)).filter(isCandidateVisibleForSpatialNav);
    if (!all.length) return null;
    if (container.matches('[class*="settings-content-"] > nav')) {
        const idx = findActiveSettingsNavIndex(all);
        if (idx >= 0) return all[idx];
    }
    const selected = all.find(isNavItemMarkedSelected);
    return selected || pickNearestElement(all, refEl);
}

function getActiveContentRoot(): Element | null {
    const routeContainers = document.querySelectorAll('.route-container');
    if (routeContainers.length > 0) {
        return routeContainers[routeContainers.length - 1];
    }
    return document.body;
}

function isNavOrModalElement(el: Element | null): boolean {
    if (!(el instanceof Element)) return false;
    return Boolean(
        el.closest('[class*="vertical-nav-bar"]') ||
        el.closest('[class*="horizontal-nav-bar"]') ||
        el.closest('[class*="settings-content-"] > nav') ||
        el.closest(MODAL_SELECTOR)
    );
}

function getVisibleContentFocusables(): Element[] {
    const root = getActiveContentRoot();
    if (!root) return [];
    const all = Array.from(root.querySelectorAll(FOCUSABLE_SELECTOR));
    return all.filter((el) => !isNavOrModalElement(el) && isCandidateVisibleForSpatialNav(el));
}

function pickBestContentTarget(refEl: Element | null, preferTopLeft: boolean): Element | null {
    if (
        lastContentFocus &&
        lastContentFocus.isConnected &&
        !isNavOrModalElement(lastContentFocus) &&
        isCandidateVisibleForSpatialNav(lastContentFocus)
    ) {
        const r = lastContentFocus.getBoundingClientRect();
        if (r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth) {
            return lastContentFocus;
        }
    }

    const candidates = getVisibleContentFocusables();
    if (!candidates.length) return null;

    const inViewport = candidates.filter((el) => {
        const r = el.getBoundingClientRect();
        return r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth;
    });
    const pool = inViewport.length ? inViewport : candidates;

    if (!preferTopLeft && refEl instanceof Element && refEl !== document.body && refEl !== document.documentElement) {
        const refRect = refEl.getBoundingClientRect();
        const refY = refRect.top + refRect.height / 2;
        let best = pool[0];
        let bestScore = Infinity;
        for (let i = 0; i < pool.length; i++) {
            const r = pool[i].getBoundingClientRect();
            const dy = Math.abs((r.top + r.height / 2) - refY);
            const score = r.left + dy * 0.65;
            if (score < bestScore) {
                bestScore = score;
                best = pool[i];
            }
        }
        return best;
    }

    let topLeft = pool[0];
    let bestScore = Infinity;
    for (let i = 0; i < pool.length; i++) {
        const r = pool[i].getBoundingClientRect();
        const score = r.top * 2 + r.left;
        if (score < bestScore) {
            bestScore = score;
            topLeft = pool[i];
        }
    }
    return topLeft;
}

function getActiveSettingsPane(): Element | null {
    const settingsContent = document.querySelector('[class*="settings-content-"]');
    if (!settingsContent || !isCandidateVisibleForSpatialNav(settingsContent)) return null;

    if (settingsContent.classList.contains('enhanced-open') && !settingsContent.classList.contains('enhanced-searching')) {
        const page = document.getElementById('enhanced');
        const activeCat = page && page.getAttribute('data-show');
        if (page && activeCat) {
            const catEl = page.querySelector(`.enhanced-category[data-category="${activeCat}"]`);
            if (catEl && isCandidateVisibleForSpatialNav(catEl)) {
                return catEl;
            }
        }
        if (page && isCandidateVisibleForSpatialNav(page)) {
            return page;
        }
    }

    const pane = settingsContent.querySelector('[class*="pane-"]');
    return pane && isCandidateVisibleForSpatialNav(pane) ? pane : null;
}

function findDirectionalFallback(originEl: Element | null, dir: string): Element | null {
    if (isPlayerRoute()) return null;
    if (getActiveModalContainer()) return null;

    const origin = originEl instanceof Element ? originEl : document.activeElement;
    if (origin instanceof HTMLElement) {
        if (origin.tagName === 'SELECT') return null;
        if (
            (dir === 'left' || dir === 'right') &&
            (origin.tagName === 'INPUT' || origin.tagName === 'TEXTAREA' || origin.isContentEditable)
        ) {
            return null;
        }
    }

    ensureNavBarsFocusable();

    const verticalNav = Array.from(document.querySelectorAll('[class*="vertical-nav-bar"]'))
        .find(isCandidateVisibleForSpatialNav) || null;
    const horizontalNav = Array.from(document.querySelectorAll('[class*="horizontal-nav-bar"]'))
        .find(isCandidateVisibleForSpatialNav) || null;
    const settingsNav = Array.from(document.querySelectorAll('[class*="settings-content-"] > nav'))
        .find(isCandidateVisibleForSpatialNav) || null;
    const settingsPane = getActiveSettingsPane();

    const inVerticalNav = Boolean(origin && verticalNav && verticalNav.contains(origin));
    const inHorizontalNav = Boolean(origin && horizontalNav && horizontalNav.contains(origin));
    const inSettingsNav = Boolean(origin && settingsNav && settingsNav.contains(origin));
    const inSettingsPane = Boolean(
        origin && (
            (settingsPane && settingsPane.contains(origin)) ||
            origin.closest('[class*="settings-content-"] > [class*="pane-"]')
        )
    );

    if (dir === 'left') {
        if (inSettingsPane && settingsNav) {
            return pickSelectedOrNearest(settingsNav, FOCUSABLE_SELECTOR, origin);
        }
        if (inSettingsNav && verticalNav) {
            return pickSelectedOrNearest(verticalNav, FOCUSABLE_SELECTOR, origin);
        }
        if (!inVerticalNav && verticalNav) {
            return pickSelectedOrNearest(verticalNav, FOCUSABLE_SELECTOR, origin);
        }
        return null;
    }

    if (dir === 'right') {
        if (inVerticalNav) {
            if (settingsNav) {
                return pickSelectedOrNearest(settingsNav, FOCUSABLE_SELECTOR, origin);
            }
            return pickBestContentTarget(origin, false);
        }
        if (inSettingsNav && settingsPane) {
            const paneFocusables = Array.from(settingsPane.querySelectorAll(FOCUSABLE_SELECTOR))
                .filter(isCandidateVisibleForSpatialNav);
            return pickNearestElement(paneFocusables, origin);
        }
        return null;
    }

    if (dir === 'up') {
        if (!inHorizontalNav && !inVerticalNav && horizontalNav) {
            const hItems = Array.from(horizontalNav.querySelectorAll(FOCUSABLE_SELECTOR))
                .filter(isCandidateVisibleForSpatialNav);
            return pickNearestElement(hItems, origin);
        }
        return null;
    }

    if (dir === 'down') {
        if (inHorizontalNav) {
            return pickBestContentTarget(origin, true);
        }
        return null;
    }

    return null;
}

function getTopOverlayBottom(scale: number): number {
    const s = scale || 1;
    const vpHeight = window.innerHeight / s;
    let maxBottom = 0;
    const bars = document.querySelectorAll('[class*="horizontal-nav-bar"], #title-bar, .title-bar');
    for (let i = 0; i < bars.length; i++) {
        const bar = bars[i];
        if (!isCandidateVisibleForSpatialNav(bar)) continue;
        const r = toInterfaceRect(bar.getBoundingClientRect(), s);
        if (r.height > 0 && r.top <= 80 && r.bottom < vpHeight * 0.45) {
            if (r.bottom > maxBottom) {
                maxBottom = r.bottom;
            }
        }
    }
    return maxBottom;
}

function getScrollableAncestors(el: Element) {
    const scrollers: Array<{ el: Element; canY: boolean; canX: boolean; isRoot: boolean }> = [];
    const root = document.scrollingElement || document.documentElement;
    let cur = el.parentElement;
    while (cur && cur !== document.documentElement) {
        const style = window.getComputedStyle(cur);
        const canY =
            (style.overflowY === 'auto' || style.overflowY === 'scroll' || style.overflowY === 'overlay') &&
            cur.scrollHeight > cur.clientHeight + 2;
        const canX =
            (style.overflowX === 'auto' || style.overflowX === 'scroll' || style.overflowX === 'overlay') &&
            cur.scrollWidth > cur.clientWidth + 2;
        if (canY || canX) {
            scrollers.push({ el: cur, canY, canX, isRoot: false });
        }
        cur = cur.parentElement;
    }
    if (root && (root.scrollHeight > root.clientHeight + 2 || root.scrollWidth > root.clientWidth + 2)) {
        scrollers.push({
            el: root,
            canY: root.scrollHeight > root.clientHeight + 2,
            canX: root.scrollWidth > root.clientWidth + 2,
            isRoot: true,
        });
    }
    return scrollers;
}

function smoothScrollElementIntoView(el: Element): void {
    if (!(el instanceof Element) || !el.isConnected || isPlayerRoute()) return;

    const scale = getInterfaceScale();
    const vpWidth = window.innerWidth / scale;
    const vpHeight = window.innerHeight / scale;

    const originRow = lastNavOrigin ? getHorizontalRowContainer(lastNavOrigin) : null;
    const targetRow = getHorizontalRowContainer(el);
    const stayHorizontalOnly =
        (lastNavDir === 'left' || lastNavDir === 'right') &&
        Boolean(originRow && targetRow && originRow === targetRow);

    const card = el.closest('[class*="meta-item-container-"]') || el.closest(CARD_CONTAINER_SELECTOR);
    let frameRect = toInterfaceRect(el.getBoundingClientRect(), scale);

    if (card && isCandidateVisibleForSpatialNav(card)) {
        const cRect = toInterfaceRect(card.getBoundingClientRect(), scale);
        if (cRect.width <= vpWidth * 0.85) {
            frameRect = cRect;
        }
    }

    let headerExtraTop = 0;
    if (!stayHorizontalOnly) {
        const metaRow = (card || el).closest('[class*="meta-row-container-"]');
        if (metaRow) {
            const header = metaRow.querySelector('[class*="header-container-"], h2, h3');
            if (header && isCandidateVisibleForSpatialNav(header)) {
                const hRect = toInterfaceRect(header.getBoundingClientRect(), scale);
                if (hRect.bottom <= frameRect.top + 16 && frameRect.top - hRect.top <= 140) {
                    headerExtraTop = Math.min(120, Math.max(0, Math.ceil(frameRect.top - hRect.top) + 12));
                }
            }
        }
    }

    const isInsideTopBar = Boolean(el.closest('[class*="horizontal-nav-bar"], #title-bar, .title-bar'));
    const overlayBottom = (isInsideTopBar || stayHorizontalOnly) ? 0 : getTopOverlayBottom(scale);
    const prefersReduced =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const behavior: ScrollBehavior = prefersReduced ? 'auto' : 'smooth';

    const padTop = Math.max(20, headerExtraTop);
    const padBottom = 24;
    const padX = 24;

    const scrollers = getScrollableAncestors(el);
    for (let i = 0; i < scrollers.length; i++) {
        const { el: scroller, canY, canX, isRoot } = scrollers[i];
        const allowY = canY && !stayHorizontalOnly;
        if (!allowY && !canX) continue;

        const sRect = isRoot
            ? { left: 0, right: vpWidth, top: 0, bottom: vpHeight }
            : toInterfaceRect(scroller.getBoundingClientRect(), scale);

        const visTop = overlayBottom > 0 ? Math.max(sRect.top, overlayBottom + 8) : sRect.top;
        const visBottom = isRoot ? vpHeight : sRect.bottom;
        const visLeft = isRoot ? 0 : sRect.left;
        const visRight = isRoot ? vpWidth : sRect.right;

        let deltaY = 0;
        if (allowY) {
            const topBoundary = visTop + padTop;
            const bottomBoundary = visBottom - padBottom;
            const topAlign = frameRect.height <= (bottomBoundary - topBoundary)
                ? topBoundary
                : (visTop + 8);
            if (frameRect.top < topAlign) {
                deltaY = frameRect.top - topAlign;
            } else if (frameRect.bottom > bottomBoundary) {
                deltaY = Math.min(
                    frameRect.bottom - bottomBoundary,
                    Math.max(0, frameRect.top - topAlign)
                );
            }
        }

        let deltaX = 0;
        if (canX) {
            const leftBoundary = visLeft + padX;
            const rightBoundary = visRight - padX;
            if (frameRect.left < leftBoundary) {
                deltaX = frameRect.left - leftBoundary;
            } else if (frameRect.right > rightBoundary) {
                deltaX = frameRect.right - rightBoundary;
            }
        }

        if (Math.abs(deltaX) < 1 && Math.abs(deltaY) < 1) continue;

        const maxScrollTop = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
        const maxScrollLeft = Math.max(0, scroller.scrollWidth - scroller.clientWidth);

        let targetTop = scroller.scrollTop + deltaY;
        if (allowY && deltaY < 0 && targetTop <= 100) targetTop = 0;
        targetTop = Math.max(0, Math.min(maxScrollTop, targetTop));

        let targetLeft = scroller.scrollLeft + deltaX;
        if (deltaX < 0 && targetLeft <= 48) targetLeft = 0;
        targetLeft = Math.max(0, Math.min(maxScrollLeft, targetLeft));

        const appliedY = allowY ? (targetTop - scroller.scrollTop) : 0;
        const appliedX = canX ? (targetLeft - scroller.scrollLeft) : 0;

        const shouldScrollY = Math.abs(appliedY) >= 1;
        const shouldScrollX = Math.abs(appliedX) >= 1;
        if (!shouldScrollX && !shouldScrollY) continue;

        if (typeof scroller.scrollTo === 'function') {
            const scrollOpts: ScrollToOptions = { behavior };
            if (shouldScrollX) scrollOpts.left = targetLeft;
            if (shouldScrollY) scrollOpts.top = targetTop;
            scroller.scrollTo(scrollOpts);
        } else {
            if (shouldScrollX) scroller.scrollLeft = targetLeft;
            if (shouldScrollY) scroller.scrollTop = targetTop;
        }

        frameRect.top -= appliedY;
        frameRect.bottom -= appliedY;
        frameRect.left -= appliedX;
        frameRect.right -= appliedX;
    }
}

function tryPatchFocus(): boolean {
    if (patchedFocus) return true;
    const proto = HTMLElement.prototype as any;
    const origFocus = proto.focus;
    if (typeof origFocus !== 'function') return false;
    if (origFocus.__isEnhancedFocusPatched) {
        patchedFocus = true;
        return true;
    }

    const wrappedFocus = function (this: HTMLElement, options?: FocusOptions) {
        if (
            this === pendingSpatialTarget &&
            !isPlayerRoute() &&
            (!options || options.preventScroll === undefined)
        ) {
            pendingSpatialTarget = null;
            return origFocus.call(this, Object.assign({}, options || {}, { preventScroll: true }));
        }
        return origFocus.call(this, options);
    };
    (wrappedFocus as any).__isEnhancedFocusPatched = true;
    proto.focus = wrappedFocus;

    const elProto = Element.prototype as any;
    const origScrollIntoView = elProto.scrollIntoView;
    if (typeof origScrollIntoView === 'function' && !origScrollIntoView.__isEnhancedScrollPatched) {
        const wrappedScrollIntoView = function (this: Element, ...args: any[]) {
            if (this === pendingSpatialTarget && !isPlayerRoute()) {
                return;
            }
            return origScrollIntoView.apply(this, args);
        };
        (wrappedScrollIntoView as any).__isEnhancedScrollPatched = true;
        elProto.scrollIntoView = wrappedScrollIntoView;
    }

    patchedFocus = true;
    return true;
}

function tryPatchSpatialNavigationSearch(): boolean {
    if (patchedSearch) return true;
    const proto = Element.prototype as any;
    const orig = proto.spatialNavigationSearch;
    if (typeof orig !== 'function') return false;
    if (orig.__isEnhancedPatched) {
        patchedSearch = true;
        return true;
    }

    const wrapped = function (this: Element, dir: string, opts?: any) {
        injectSpatialNavStyle();
        markNavInput(dir, this);
        let nextOpts = opts;
        if (opts && Array.isArray(opts.candidates)) {
            let filtered = opts.candidates.filter(isCandidateVisibleForSpatialNav);
            const modal = getActiveModalContainer();
            if (modal && filtered.some((c: Element) => modal.contains(c))) {
                filtered = filtered.filter((c: Element) => modal.contains(c));
            }
            nextOpts = Object.assign({}, opts, { candidates: filtered });
        }

        let result = orig.call(this, dir, nextOpts);

        if (!result && !isPlayerRoute() && isRootSearchContainer(nextOpts && nextOpts.container)) {
            if (this === document.body || this === document.documentElement) {
                result = pickBestContentTarget(this, true) || findDirectionalFallback(this, dir);
            } else {
                result = findDirectionalFallback(this, dir);
            }
        }

        if (result instanceof Element) {
            pendingSpatialTarget = result;
            queueMicrotask(() => {
                if (pendingSpatialTarget === result) {
                    pendingSpatialTarget = null;
                }
            });
        }

        return result;
    };
    (wrapped as any).__isEnhancedPatched = true;
    proto.spatialNavigationSearch = wrapped;
    patchedSearch = true;
    return true;
}

function injectSpatialNavStyle(): void {
    const existing = document.getElementById(STYLE_ID);
    if (existing) {
        if (document.head && existing.parentNode !== document.head) {
            document.head.appendChild(existing);
        }
        return;
    }
    const parent = document.head || document.documentElement;
    if (!parent) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = [
        ':root, *, *::before, *::after {',
        '    --spatial-navigation-action: focus !important;',
        '}',
        '[class*="vertical-nav-bar"] [class*="nav-tab-button"]:focus-visible,',
        '[class*="horizontal-nav-bar"] [class*="back-button"]:focus-visible,',
        '[class*="horizontal-nav-bar"] [class*="button-container"]:focus-visible,',
        '[class*="settings-content-"] > nav a:focus-visible,',
        'html.enhanced-controller-nav [class*="vertical-nav-bar"] [class*="nav-tab-button"]:focus,',
        'html.enhanced-controller-nav [class*="horizontal-nav-bar"] [class*="back-button"]:focus,',
        'html.enhanced-controller-nav [class*="horizontal-nav-bar"] [class*="button-container"]:focus,',
        'html.enhanced-controller-nav [class*="settings-content-"] > nav a:focus,',
        'html.enhanced-controller-nav a[href]:focus,',
        'html.enhanced-controller-nav button:focus,',
        'html.enhanced-controller-nav input:focus,',
        'html.enhanced-controller-nav select:focus,',
        'html.enhanced-controller-nav [tabindex]:not([tabindex="-1"]):focus,',
        'html.enhanced-controller-nav [role="button"]:focus,',
        'html.enhanced-controller-nav [role="switch"]:focus {',
        '    outline: 2px solid var(--accent-color, var(--primary-accent-color, #7b5bf5)) !important;',
        '    outline-offset: 2px !important;',
        '    border-radius: var(--border-radius, 0.5rem);',
        '}',
        'html.enhanced-controller-nav [class*="vertical-nav-bar"] [class*="nav-tab-button"]:focus,',
        'html.enhanced-controller-nav [class*="settings-content-"] > nav a:focus {',
        '    background-color: rgba(123, 91, 245, 0.22) !important;',
        '}',
    ].join('\n');
    parent.appendChild(style);
}

function openSelectPicker(selectEl: HTMLSelectElement): boolean {
    const existing = document.getElementById('enhanced-controller-select-modal');
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.id = 'enhanced-controller-select-modal';
    overlay.className = 'enhanced-select-modal-overlay';
    Object.assign(overlay.style, {
        position: 'fixed',
        inset: '0',
        background: 'rgba(0, 0, 0, 0.65)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: '2147483646',
    });

    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    Object.assign(dialog.style, {
        background: '#181720',
        border: '1px solid rgba(255, 255, 255, 0.14)',
        borderRadius: '14px',
        padding: '16px',
        minWidth: '280px',
        maxWidth: '440px',
        maxHeight: '70vh',
        overflowY: 'auto',
        boxShadow: '0 16px 48px rgba(0, 0, 0, 0.6)',
        display: 'flex',
        flexDirection: 'column',
        gap: '6px',
    });

    const closePicker = () => {
        overlay.remove();
        if (selectEl.isConnected) {
            selectEl.focus({ preventScroll: true });
        }
    };

    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) closePicker();
    });

    let selectedBtn: HTMLButtonElement | null = null;
    const options = Array.from(selectEl.options);
    for (let i = 0; i < options.length; i++) {
        const opt = options[i];
        if (opt.disabled) continue;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = opt.textContent || opt.value;
        const isSelected = opt.value === selectEl.value;
        Object.assign(btn.style, {
            textAlign: 'left',
            padding: '10px 14px',
            borderRadius: '8px',
            border: '1px solid transparent',
            background: isSelected ? 'rgba(123, 91, 245, 0.32)' : 'rgba(255, 255, 255, 0.06)',
            color: '#ffffff',
            fontSize: '0.95rem',
            cursor: 'pointer',
            width: '100%',
        });
        btn.addEventListener('mouseenter', () => {
            btn.style.background = 'rgba(123, 91, 245, 0.45)';
        });
        btn.addEventListener('mouseleave', () => {
            btn.style.background = isSelected ? 'rgba(123, 91, 245, 0.32)' : 'rgba(255, 255, 255, 0.06)';
        });
        btn.addEventListener('click', () => {
            if (selectEl.value !== opt.value) {
                selectEl.value = opt.value;
                selectEl.dispatchEvent(new Event('input', { bubbles: true }));
                selectEl.dispatchEvent(new Event('change', { bubbles: true }));
            }
            closePicker();
        });
        dialog.appendChild(btn);
        if (isSelected) selectedBtn = btn;
    }

    overlay.appendChild(dialog);
    document.body.appendChild(overlay);

    const toFocus = selectedBtn || dialog.querySelector('button');
    if (toFocus instanceof HTMLElement) {
        markNavInput();
        toFocus.focus({ preventScroll: true });
    }
    return true;
}

function activateElement(el: Element): boolean {
    if (!(el instanceof HTMLElement)) return false;
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
        el.focus();
        if (el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio' || el.type === 'button' || el.type === 'submit')) {
            el.click();
        }
        return true;
    }
    if (el instanceof HTMLSelectElement) {
        return openSelectPicker(el);
    }
    el.click();
    return true;
}

function findOffscreenDirectionalCandidate(
    origin: Element,
    dir: string,
    modal: Element | null,
    excludeNav: boolean
): Element | null {
    const originRect = origin.getBoundingClientRect();
    const originCx = originRect.left + originRect.width / 2;
    const originCy = originRect.top + originRect.height / 2;

    let scope: Element | null = modal;
    if (!scope) {
        const inSettingsNav = origin.closest('[class*="settings-content-"] > nav');
        const inVerticalNav = origin.closest('[class*="vertical-nav-bar"]');
        const inHorizontalNav = origin.closest('[class*="horizontal-nav-bar"]');
        const settingsPane = getActiveSettingsPane();
        if (inSettingsNav) scope = inSettingsNav;
        else if (inVerticalNav) scope = inVerticalNav;
        else if (inHorizontalNav) scope = inHorizontalNav;
        else if (settingsPane && settingsPane.contains(origin)) scope = settingsPane;
        else scope = getActiveContentRoot();
    }
    if (!scope) return null;

    const candidates = Array.from(scope.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
        (el) => el !== origin && (!excludeNav || !isNavOrModalElement(el)) && isCandidateVisibleForSpatialNav(el)
    );
    if (!candidates.length) return null;

    let best: Element | null = null;
    let bestScore = Infinity;

    for (let i = 0; i < candidates.length; i++) {
        const el = candidates[i];
        const r = el.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;

        let primary = 0;
        let secondary = 0;

        if (dir === 'down') {
            if (cy <= originCy + 4 || r.top < originRect.top + 4) continue;
            primary = Math.max(0, r.top - originRect.bottom) + (cy - originCy) * 0.25;
            secondary = Math.abs(cx - originCx);
        } else if (dir === 'up') {
            if (cy >= originCy - 4 || r.bottom > originRect.bottom - 4) continue;
            primary = Math.max(0, originRect.top - r.bottom) + (originCy - cy) * 0.25;
            secondary = Math.abs(cx - originCx);
        } else if (dir === 'right') {
            if (cx <= originCx + 4 || r.left < originRect.left + 4) continue;
            primary = Math.max(0, r.left - originRect.right) + (cx - originCx) * 0.25;
            secondary = Math.abs(cy - originCy);
        } else if (dir === 'left') {
            if (cx >= originCx - 4 || r.right > originRect.right - 4) continue;
            primary = Math.max(0, originRect.left - r.right) + (originCx - cx) * 0.25;
            secondary = Math.abs(cy - originCy);
        } else {
            continue;
        }

        const score = primary + secondary * 0.45;
        if (score < bestScore) {
            bestScore = score;
            best = el;
        }
    }

    return best;
}

function navigateDirection(dir: string): boolean {
    if (!dir) return false;
    injectSpatialNavStyle();
    ensureNavBarsFocusable();

    const modal = getActiveModalContainer();
    const active = document.activeElement;
    markNavInput(dir, active);
    const hasValidFocus = Boolean(
        active &&
        active !== document.body &&
        active !== document.documentElement &&
        isCandidateVisibleForSpatialNav(active) &&
        (!modal || modal.contains(active))
    );

    if (!hasValidFocus || !active) {
        if (modal) {
            const modalFocusables = Array.from(modal.querySelectorAll(FOCUSABLE_SELECTOR))
                .filter(isCandidateVisibleForSpatialNav);
            if (modalFocusables.length && modalFocusables[0] instanceof HTMLElement) {
                modalFocusables[0].focus({ preventScroll: true });
                return true;
            }
            return false;
        }
        const first = pickBestContentTarget(document.body, true) || findDirectionalFallback(document.body, dir);
        if (first instanceof HTMLElement) {
            first.focus({ preventScroll: true });
            return true;
        }
        return false;
    }

    let next: Element | null = null;
    const originInNav = isNavOrModalElement(active);
    const originRow = (!modal && !originInNav) ? getHorizontalRowContainer(active) : null;

    if (originRow && (dir === 'left' || dir === 'right')) {
        next = findHorizontalRowCandidate(active, originRow, dir);
        if (next instanceof HTMLElement) {
            next.focus({ preventScroll: true });
            return true;
        }
        if (dir === 'left') {
            const sidebarFallback = findDirectionalFallback(active, 'left');
            if (sidebarFallback instanceof HTMLElement) {
                sidebarFallback.focus({ preventScroll: true });
                return true;
            }
        }
        return false;
    }

    if (typeof (active as any).spatialNavigationSearch === 'function') {
        next = (active as any).spatialNavigationSearch(dir, modal ? { container: modal } : undefined);
    }

    if (
        dir === 'up' &&
        !modal &&
        !originInNav &&
        next instanceof Element &&
        Boolean(next.closest('[class*="horizontal-nav-bar"], #title-bar, .title-bar'))
    ) {
        const contentAbove = findOffscreenDirectionalCandidate(active, 'up', null, true);
        if (contentAbove) {
            next = contentAbove;
        }
    }

    if (!next) {
        next = findOffscreenDirectionalCandidate(active, dir, modal, !originInNav);
    }
    if (!next && !modal) {
        next = findDirectionalFallback(active, dir);
    }
    if (next instanceof HTMLElement) {
        next.focus({ preventScroll: true });
        return true;
    }
    if (dir === 'down' || dir === 'up') {
        const scrollers = getScrollableAncestors(active);
        const yScroller = scrollers.find((s) => s.canY);
        if (yScroller) {
            yScroller.el.scrollBy({ top: dir === 'down' ? 280 : -280, behavior: 'smooth' });
            return true;
        }
    }
    return false;
}

function closeActiveModal(): boolean {
    const selectModal = document.getElementById('enhanced-controller-select-modal');
    if (selectModal) {
        selectModal.remove();
        return true;
    }
    const modal = getActiveModalContainer();
    if (!modal) return false;
    const closeBtn = modal.querySelector(
        '[class*="close-button"], [aria-label*="Close" i], [title*="Close" i], .modal-close-btn'
    );
    if (closeBtn instanceof HTMLElement && isCandidateVisibleForSpatialNav(closeBtn)) {
        closeBtn.click();
        return true;
    }
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
    return true;
}

function cycleNavTab(delta: number): boolean {
    const now = performance.now();
    if (delta === lastCycleTabDelta && now - lastCycleTabAt < 35) {
        return false;
    }
    lastCycleTabAt = now;
    lastCycleTabDelta = delta;

    ensureNavBarsFocusable();
    const settingsNav = Array.from(document.querySelectorAll('[class*="settings-content-"] > nav'))
        .find(isCandidateVisibleForSpatialNav);
    const verticalNav = Array.from(document.querySelectorAll('[class*="vertical-nav-bar"]'))
        .find(isCandidateVisibleForSpatialNav);

    const isSettingsNav = Boolean(window.location.hash.startsWith('#/settings') && settingsNav);
    const navContainer = isSettingsNav ? settingsNav : verticalNav;
    if (!navContainer) return false;

    const items = Array.from(navContainer.querySelectorAll('a, [class*="nav-tab-button"]'))
        .filter((el) => isCandidateVisibleForSpatialNav(el) && (!isSettingsNav || !isExternalSettingsLink(el)));
    if (!items.length) return false;

    let currentIdx = isSettingsNav
        ? findActiveSettingsNavIndex(items)
        : items.findIndex(isNavItemMarkedSelected);
    if (currentIdx < 0) currentIdx = 0;
    const nextIdx = (currentIdx + delta + items.length) % items.length;
    const target = items[nextIdx];
    if (target instanceof HTMLElement) {
        markNavInput();
        const isEnhancedItem = target.hasAttribute('data-enhanced-item');
        const rawHref = target.getAttribute('href') || '';
        target.click();
        if (isEnhancedItem && rawHref.startsWith('#') && window.location.hash !== rawHref) {
            window.location.hash = rawHref;
        }
        if (isSettingsNav && typeof (window as any).__STREMIO_ENHANCED_UPDATE_SETTINGS_ROUTE__ === 'function') {
            (window as any).__STREMIO_ENHANCED_UPDATE_SETTINGS_ROUTE__();
        }
        target.focus({ preventScroll: true });
        return true;
    }
    return false;
}

const PLAYER_CONTROL_BTN_SELECTOR = [
    '[class*="control-bar-buttons-container-"] [class*="control-bar-button-"]',
    '[class*="control-bar-container-"] [class*="control-bar-button-"]',
    '[class*="control-bar-container-"] [class*="button-container"]',
    '[class*="control-bar-container-"] button',
    '[class*="player-container"] [class*="back-button"]',
].join(', ');

function getPlayerControlButtons(): HTMLElement[] {
    const all = Array.from(document.querySelectorAll(PLAYER_CONTROL_BTN_SELECTOR));
    const unique: HTMLElement[] = [];
    const seen = new Set<HTMLElement>();
    for (let i = 0; i < all.length; i++) {
        const el = all[i];
        if (!(el instanceof HTMLElement)) continue;
        if (seen.has(el)) continue;
        if (!isCandidateVisibleForSpatialNav(el)) continue;
        seen.add(el);
        if (el.tabIndex < 0) el.setAttribute('tabindex', '0');
        unique.push(el);
    }
    return unique;
}

function focusPlayerControlBar(): boolean {
    injectSpatialNavStyle();
    markNavInput();
    const player = document.querySelector('[class*="player-container"]');
    if (player) {
        player.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: window.innerWidth / 2, clientY: window.innerHeight - 60 }));
    }
    const buttons = getPlayerControlButtons();
    if (!buttons.length) return false;
    const bottomBtn = buttons.find((b) => Boolean(b.closest('[class*="control-bar-"]'))) || buttons[0];
    bottomBtn.focus({ preventScroll: true });
    return true;
}

function navigatePlayerControlBar(dir: string): boolean {
    const buttons = getPlayerControlButtons();
    if (!buttons.length) return false;
    const active = document.activeElement as HTMLElement | null;
    const idx = active ? buttons.indexOf(active) : -1;
    if (idx < 0) {
        const bottomBtn = buttons.find((b) => Boolean(b.closest('[class*="control-bar-"]'))) || buttons[0];
        bottomBtn.focus({ preventScroll: true });
        return true;
    }
    if (dir === 'left' || dir === 'up') {
        const prev = buttons[(idx - 1 + buttons.length) % buttons.length];
        prev.focus({ preventScroll: true });
        return true;
    }
    if (dir === 'right' || dir === 'down') {
        const next = buttons[(idx + 1) % buttons.length];
        next.focus({ preventScroll: true });
        return true;
    }
    return false;
}

export function setupKeyboardNavigationFix(): void {
    if (initialized) return;
    initialized = true;

    window.addEventListener('keydown', (e) => {
        if (!e.ctrlKey && !e.altKey && !e.metaKey && NAV_KEYS.has(e.key)) {
            markNavInput(ARROW_TO_DIR[e.key] || null, document.activeElement);
        }
    }, true);

    const clearNavMode = () => {
        lastInputWasNav = false;
        lastNavDir = null;
        lastNavOrigin = null;
        pendingSpatialTarget = null;
        document.documentElement.classList.remove('enhanced-controller-nav');
    };
    window.addEventListener('pointerdown', clearNavMode, { capture: true, passive: true });
    window.addEventListener('mousedown', clearNavMode, { capture: true, passive: true });
    window.addEventListener('wheel', clearNavMode, { capture: true, passive: true });

    document.addEventListener('focusin', (e) => {
        const target = e.target;
        if (!(target instanceof Element)) return;

        if (!isNavOrModalElement(target) && isCandidateVisibleForSpatialNav(target)) {
            const routeRoot = getActiveContentRoot();
            if (routeRoot && routeRoot.contains(target)) {
                lastContentFocus = target;
            }
        }

        if (lastInputWasNav && Date.now() - lastNavTimestamp < NAV_INPUT_TTL_MS && !isPlayerRoute()) {
            smoothScrollElementIntoView(target);
        }
    }, true);

    window.addEventListener('navnotarget', (e: any) => {
        if (e.defaultPrevented || isPlayerRoute()) return;
        const target = e.target;
        const isRootTarget =
            target === document ||
            target === document.documentElement ||
            target === document.body;
        if (!isRootTarget) return;

        const dir = e.dir;
        if (!dir) return;
        const fallback = findDirectionalFallback(document.activeElement, dir);
        if (fallback instanceof HTMLElement) {
            e.preventDefault();
            fallback.focus({ preventScroll: true });
        }
    }, false);

    window.addEventListener('keydown', (e) => {
        if (e.defaultPrevented || isPlayerRoute()) return;
        if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
        const dir = ARROW_TO_DIR[e.key];
        if (!dir) return;

        const active = document.activeElement;
        if (active && active !== document.body && active !== document.documentElement) return;

        const modal = getActiveModalContainer();
        if (modal) {
            const modalFocusables = Array.from(modal.querySelectorAll(FOCUSABLE_SELECTOR))
                .filter(isCandidateVisibleForSpatialNav);
            if (modalFocusables.length && modalFocusables[0] instanceof HTMLElement) {
                e.preventDefault();
                modalFocusables[0].focus({ preventScroll: true });
            }
            return;
        }

        let target: Element | null = null;
        if (typeof (document.body as any)?.spatialNavigationSearch === 'function') {
            target = (document.body as any).spatialNavigationSearch(dir);
        }
        if (!target) {
            target = pickBestContentTarget(document.body, true) || findDirectionalFallback(document.body, dir);
        }
        if (target instanceof HTMLElement) {
            e.preventDefault();
            target.focus({ preventScroll: true });
        }
    }, false);

    document.addEventListener('keydown', (e) => {
        if (e.defaultPrevented || isPlayerRoute()) return;
        if (e.key !== 'Enter' && e.key !== ' ') return;

        const target = e.target;
        if (!(target instanceof HTMLElement)) return;
        if (/^(INPUT|TEXTAREA|SELECT|A|BUTTON)$/.test(target.tagName) || target.isContentEditable) return;
        if (!target.closest('#enhanced, [id$="-settings-modal"], [id^="enhanced-"]')) return;

        if (target.matches('.toggle-container-lZfHP, .enhanced-button, .modActionBtn, .button-container-zVLH6, [role="button"], [role="switch"]')) {
            e.preventDefault();
            target.click();
        }
    }, false);

    const navApi = {
        navigate: navigateDirection,
        activateFocused: () => {
            const active = document.activeElement;
            if (active && active !== document.body && active !== document.documentElement && isCandidateVisibleForSpatialNav(active)) {
                return activateElement(active);
            }
            const first = pickBestContentTarget(document.body, true);
            if (first instanceof HTMLElement) {
                markNavInput();
                first.focus({ preventScroll: true });
                return true;
            }
            return false;
        },
        focusFirst: () => {
            const modal = getActiveModalContainer();
            if (modal) {
                const firstModal = Array.from(modal.querySelectorAll(FOCUSABLE_SELECTOR)).find(isCandidateVisibleForSpatialNav);
                if (firstModal instanceof HTMLElement) {
                    markNavInput();
                    firstModal.focus({ preventScroll: true });
                    return true;
                }
            }
            const first = pickBestContentTarget(document.body, true);
            if (first instanceof HTMLElement) {
                markNavInput();
                first.focus({ preventScroll: true });
                return true;
            }
            return false;
        },
        isModalOpen: () => Boolean(getActiveModalContainer()),
        closeActiveModal,
        cycleNavTab,
    };
    (window as any).__STREMIO_ENHANCED_NAV__ = navApi;

    window.addEventListener('stremio-enhanced-nav', (e: Event) => {
        const detail = (e as CustomEvent)?.detail;
        if (!detail || typeof detail.cmd !== 'string') return;
        document.documentElement.classList.add('enhanced-controller-nav');
        if (detail.cmd === 'navigate') navApi.navigate(detail.dir);
        else if (detail.cmd === 'activate') navApi.activateFocused();
        else if (detail.cmd === 'focusFirst') navApi.focusFirst();
        else if (detail.cmd === 'closeModal') navApi.closeActiveModal();
        else if (detail.cmd === 'cycleTab') navApi.cycleNavTab(detail.delta || 1);
        else if (detail.cmd === 'focusPlayerControls') focusPlayerControlBar();
        else if (detail.cmd === 'navigatePlayerControls') navigatePlayerControlBar(detail.dir);
        else if (detail.cmd === 'blurFocus') {
            if (document.activeElement instanceof HTMLElement) {
                document.activeElement.blur();
            }
        } else if (detail.cmd === 'openSelectAt' && typeof detail.x === 'number' && typeof detail.y === 'number') {
            const hit = document.elementFromPoint(detail.x, detail.y);
            const sel = hit && hit.closest ? hit.closest('select') : null;
            if (sel instanceof HTMLSelectElement) {
                openSelectPicker(sel);
            }
        }
    });

    injectSpatialNavStyle();
    tryPatchFocus();
    tryPatchSpatialNavigationSearch();
    ensureNavBarsFocusable();

    const onReady = () => {
        injectSpatialNavStyle();
        tryPatchFocus();
        tryPatchSpatialNavigationSearch();
        ensureNavBarsFocusable();
    };
    window.addEventListener('DOMContentLoaded', onReady, { once: true });
    window.addEventListener('load', onReady);
    window.addEventListener('hashchange', () => {
        setTimeout(ensureNavBarsFocusable, 50);
    });

    if (!patchedSearch || !patchedFocus) {
        const startedAt = Date.now();
        const timer = setInterval(() => {
            injectSpatialNavStyle();
            tryPatchFocus();
            tryPatchSpatialNavigationSearch();
            if ((patchedSearch && patchedFocus) || Date.now() - startedAt >= PATCH_TIMEOUT_MS) {
                clearInterval(timer);
            }
        }, PATCH_POLL_INTERVAL_MS);
    }
}
