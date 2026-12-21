(() => {
  // src/core/permanentCore.ts
  var PermanentCore = {
    getState: null,
    dispatch: null
  };
  var originalServices = window.services;
  var originalCore = window.core;
  function isOurWrapper(fn) {
    return !!(fn && fn.__isEnhancedWrapper === true);
  }
  function captureCore(coreObj) {
    if (!coreObj) return;
    if (coreObj.transport && typeof coreObj.transport.getState === "function" && !isOurWrapper(coreObj.transport.getState)) {
      PermanentCore.getState = coreObj.transport.getState.bind(coreObj.transport);
    } else if (typeof coreObj.getState === "function" && !isOurWrapper(coreObj.getState)) {
      PermanentCore.getState = coreObj.getState.bind(coreObj);
    }
    if (coreObj.transport && typeof coreObj.transport.dispatch === "function" && !isOurWrapper(coreObj.transport.dispatch)) {
      PermanentCore.dispatch = coreObj.transport.dispatch.bind(coreObj.transport);
    } else if (typeof coreObj.dispatch === "function" && !isOurWrapper(coreObj.dispatch)) {
      PermanentCore.dispatch = coreObj.dispatch.bind(coreObj);
    }
  }
  function getActiveGetState() {
    if (originalServices && originalServices.core) {
      const t = originalServices.core.transport;
      if (t && typeof t.getState === "function" && !isOurWrapper(t.getState)) {
        return t.getState.bind(t);
      }
      const g = originalServices.core.getState;
      if (typeof g === "function" && !isOurWrapper(g)) {
        return g.bind(originalServices.core);
      }
    }
    if (originalCore) {
      const t = originalCore.transport;
      if (t && typeof t.getState === "function" && !isOurWrapper(t.getState)) {
        return t.getState.bind(t);
      }
      const g = originalCore.getState;
      if (typeof g === "function" && !isOurWrapper(g)) {
        return g.bind(originalCore);
      }
    }
    return PermanentCore.getState && !isOurWrapper(PermanentCore.getState) ? PermanentCore.getState : null;
  }
  function getActiveDispatch() {
    if (originalServices && originalServices.core) {
      const t = originalServices.core.transport;
      if (t && typeof t.dispatch === "function" && !isOurWrapper(t.dispatch)) {
        return t.dispatch.bind(t);
      }
      const d = originalServices.core.dispatch;
      if (typeof d === "function" && !isOurWrapper(d)) {
        return d.bind(originalServices.core);
      }
    }
    if (originalCore) {
      const t = originalCore.transport;
      if (t && typeof t.dispatch === "function" && !isOurWrapper(t.dispatch)) {
        return t.dispatch.bind(t);
      }
      const d = originalCore.dispatch;
      if (typeof d === "function" && !isOurWrapper(d)) {
        return d.bind(originalCore);
      }
    }
    return PermanentCore.dispatch && !isOurWrapper(PermanentCore.dispatch) ? PermanentCore.dispatch : null;
  }
  function createGetStateWrapper() {
    const fn = function(m) {
      const target = getActiveGetState();
      if (target && !isOurWrapper(target)) {
        return target(m);
      }
      return null;
    };
    fn.__isEnhancedWrapper = true;
    return fn;
  }
  function createDispatchWrapper() {
    const fn = function(a, model) {
      const target = getActiveDispatch();
      if (target && !isOurWrapper(target)) {
        return model !== void 0 ? target(a, model) : target(a);
      }
      return null;
    };
    fn.__isEnhancedWrapper = true;
    return fn;
  }
  var sharedGetStateWrapper = createGetStateWrapper();
  var sharedDispatchWrapper = createDispatchWrapper();
  function setupPermanentCore() {
    try {
      if (originalServices && originalServices.core) {
        captureCore(originalServices.core);
      }
      if (originalCore) {
        captureCore(originalCore);
      }
      Object.defineProperty(window, "services", {
        get() {
          if (!originalServices) originalServices = {};
          if (!originalServices.core) originalServices.core = {};
          if (!originalServices.core.transport) originalServices.core.transport = {};
          if (!originalServices.core.getState || isOurWrapper(originalServices.core.getState)) {
            originalServices.core.getState = sharedGetStateWrapper;
          }
          if (!originalServices.core.dispatch || isOurWrapper(originalServices.core.dispatch)) {
            originalServices.core.dispatch = sharedDispatchWrapper;
          }
          if (!originalServices.core.transport.getState || isOurWrapper(originalServices.core.transport.getState)) {
            originalServices.core.transport.getState = sharedGetStateWrapper;
          }
          if (!originalServices.core.transport.dispatch || isOurWrapper(originalServices.core.transport.dispatch)) {
            originalServices.core.transport.dispatch = sharedDispatchWrapper;
          }
          return originalServices;
        },
        set(val) {
          originalServices = val;
          if (val && val.core) {
            captureCore(val.core);
          }
        },
        configurable: true,
        enumerable: true
      });
      Object.defineProperty(window, "core", {
        get() {
          if (!originalCore) originalCore = {};
          if (!originalCore.transport) originalCore.transport = {};
          if (!originalCore.getState || isOurWrapper(originalCore.getState)) {
            originalCore.getState = sharedGetStateWrapper;
          }
          if (!originalCore.dispatch || isOurWrapper(originalCore.dispatch)) {
            originalCore.dispatch = sharedDispatchWrapper;
          }
          if (!originalCore.transport.getState || isOurWrapper(originalCore.transport.getState)) {
            originalCore.transport.getState = sharedGetStateWrapper;
          }
          if (!originalCore.transport.dispatch || isOurWrapper(originalCore.transport.dispatch)) {
            originalCore.transport.dispatch = sharedDispatchWrapper;
          }
          return originalCore;
        },
        set(val) {
          originalCore = val;
          captureCore(val);
        },
        configurable: true,
        enumerable: true
      });
      let captureAttempts = 0;
      const captureInterval = setInterval(() => {
        captureAttempts++;
        if (window.services && window.services.core) {
          captureCore(window.services.core);
        }
        if (window.core) {
          captureCore(window.core);
        }
        if (PermanentCore.getState && PermanentCore.dispatch || captureAttempts >= 40) {
          clearInterval(captureInterval);
        }
      }, 500);
      window.PermanentCore = PermanentCore;
    } catch (e) {
      console.warn("[Enhanced] Failed to initialize PermanentCore interceptor:", e);
    }
  }

  // src/utils/dom.ts
  function escapeHtml(str) {
    if (!str) return "";
    return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function waitForElement(selector, timeout = 1e4) {
    return new Promise((resolve, reject) => {
      const elm = document.querySelector(selector);
      if (elm) return resolve(elm);
      const observer4 = new MutationObserver(() => {
        const found = document.querySelector(selector);
        if (found) {
          observer4.disconnect();
          resolve(found);
        }
      });
      observer4.observe(document.body || document.documentElement, {
        childList: true,
        subtree: true
      });
      setTimeout(() => {
        observer4.disconnect();
        reject(new Error("Timeout waiting for: " + selector));
      }, timeout);
    });
  }
  function postEnhancedMessage(action, payload = {}) {
    try {
      const msg = JSON.stringify({ action, ...payload });
      if (window.webkit?.messageHandlers?.enhanced?.postMessage) {
        window.webkit.messageHandlers.enhanced.postMessage(msg);
      } else if (window.webkit?.messageHandlers?.enhancedIpc?.postMessage) {
        window.webkit.messageHandlers.enhancedIpc.postMessage(msg);
      } else if (window.enhancedIpc?.postMessage) {
        window.enhancedIpc.postMessage(msg);
      } else if (window.chrome?.webview?.postMessage) {
        window.chrome.webview.postMessage(msg);
      } else if (window.ipc?.postMessage) {
        window.ipc.postMessage(msg);
      }
    } catch (e) {
      console.warn("[Enhanced] Failed to post enhanced IPC message:", e);
    }
  }
  var PLAYER_FALLBACK_STYLE_ID = "stremio-enhanced-player-styles";
  var PIP_FALLBACK_STYLE_ID = "stremio-enhanced-pip-styles";
  function mountScopedStyle(id, css, active) {
    const existing = document.getElementById(id);
    if (!active) {
      if (existing) existing.remove();
      return;
    }
    if (existing) return;
    const style = document.createElement("style");
    style.id = id;
    style.textContent = css;
    const target = document.head || document.documentElement || document.body;
    if (target) {
      target.appendChild(style);
    } else {
      document.addEventListener("DOMContentLoaded", () => {
        if (!document.getElementById(id)) {
          (document.head || document.documentElement || document.body)?.appendChild(style);
        }
      }, { once: true });
    }
  }
  function setPlayerFallbackStyles(active) {
    mountScopedStyle(
      PLAYER_FALLBACK_STYLE_ID,
      `
        html.stremio-player-active,
        html.stremio-player-active body,
        html.stremio-player-active #app,
        html.stremio-player-active [class*="player-container"],
        html.stremio-player-active [class*="video-container"],
        html.stremio-player-active [class*="video-layer"] {
            background: transparent !important;
            background-color: transparent !important;
        }
        `,
      active
    );
  }
  function setPipFallbackStyles(active) {
    mountScopedStyle(
      PIP_FALLBACK_STYLE_ID,
      `
        html.stremio-pip-mode [class*="player-container"] [class*="control-bar-container"] {
            zoom: 0.72;
            padding-left: 1rem !important;
            padding-right: 1rem !important;
        }
        html.stremio-pip-mode [class*="player-container"] [class*="nav-bar-container"] {
            zoom: 0.72;
        }
        html.stremio-pip-mode .pip-plugin-button {
            color: var(--accent-color, var(--primary-accent-color, #7b5bf5)) !important;
        }
        html.stremio-pip-mode[data-pip-cursor="nwse-resize"],
        html.stremio-pip-mode[data-pip-cursor="nwse-resize"] * {
            cursor: nwse-resize !important;
        }
        html.stremio-pip-mode[data-pip-cursor="nesw-resize"],
        html.stremio-pip-mode[data-pip-cursor="nesw-resize"] * {
            cursor: nesw-resize !important;
        }
        html.stremio-pip-mode[data-pip-cursor="ew-resize"],
        html.stremio-pip-mode[data-pip-cursor="ew-resize"] * {
            cursor: ew-resize !important;
        }
        html.stremio-pip-mode[data-pip-cursor="ns-resize"],
        html.stremio-pip-mode[data-pip-cursor="ns-resize"] * {
            cursor: ns-resize !important;
        }
        `,
      active
    );
  }
  function injectFallbackStyles() {
    if (document.getElementById("stremio-enhanced-injected-styles")) return;
    const style = document.createElement("style");
    style.id = "stremio-enhanced-injected-styles";
    style.textContent = `
        .theme-apply-btn, .plugin-toggle, #toggleallpluginsBtn, #openthemesfolderBtn, #openpluginsfolderBtn, #openserverfolderBtn, #checkserverupdatesBtn, .modActionBtn, .marketplace-repo-btn {
            transition: all 0.2s ease-in-out;
        }
        .modActionBtn {
            cursor: pointer;
            user-select: none;
        }
        .marketplace-item-card {
            transition: border-color 0.2s, background-color 0.2s;
        }
        .marketplace-item-card:hover {
            border-color: rgba(255, 255, 255, 0.16) !important;
            background-color: rgba(255, 255, 255, 0.06) !important;
        }
        .marketplace-title {
            white-space: normal !important;
            overflow: visible !important;
            text-overflow: unset !important;
            word-break: break-word !important;
            max-width: none !important;
        }
        .marketplace-repo-btn:hover {
            background: rgba(255, 255, 255, 0.16) !important;
            color: #fff !important;
        }
        .logo-WrsGF {
            max-width: 100%;
            max-height: 100%;
            object-fit: contain;
        }
        .plugin-toggle, .plugin-setting-toggle {
            cursor: pointer;
        }
        .plugin-settings-btn:hover {
            background-color: rgba(255, 255, 255, 0.16) !important;
        }
        .plugin-delete-btn:hover,
        .theme-delete-btn:hover {
            background-color: rgba(220, 38, 38, 0.22) !important;
            color: #ff6b6b !important;
        }
        .theme-apply-btn.install-button-container-yfcq5 {
            background-color: var(--action-background-color, var(--action-color, var(--accent-color, var(--primary-accent-color, #735bf2))));
            color: #fff;
        }
        .theme-apply-btn.install-button-container-yfcq5:hover {
            filter: brightness(1.1);
        }
        .theme-apply-btn.uninstall-button-container-oV4Yo {
            background-color: rgba(255, 255, 255, 0.15);
            color: #fff;
        }
        .theme-apply-btn.uninstall-button-container-oV4Yo.disabled {
            opacity: 0.85;
            cursor: default;
        }
    `;
    const target = document.head || document.documentElement || document.body;
    if (target) {
      target.appendChild(style);
    } else {
      document.addEventListener("DOMContentLoaded", () => {
        (document.head || document.documentElement || document.body)?.appendChild(style);
      }, { once: true });
    }
  }

  // src/utils/logger.ts
  function setupLogger() {
    const origLog = console.log.bind(console);
    const origWarn = console.warn.bind(console);
    const origError = console.error.bind(console);
    function formatConsoleArgs(args) {
      return Array.from(args).map((arg) => {
        if (typeof arg === "string") return arg;
        if (arg instanceof Error) {
          return arg.stack || `${arg.name}: ${arg.message}`;
        }
        if (typeof arg === "object" && arg !== null) {
          if (arg.message) return `${arg.name || "Error"}: ${arg.message}`;
          try {
            const json = JSON.stringify(arg);
            return json === "{}" ? String(arg) : json;
          } catch (_) {
            return String(arg);
          }
        }
        return String(arg);
      }).join(" ");
    }
    const WATCHED_LOG_TAGS = ["[TheIntroDB]", "[Enhanced]", "[Plugin]", "Episode ID:", "[Aptabase]"];
    function hasWatchedTag(args) {
      for (let i = 0; i < args.length; i++) {
        const arg = args[i];
        if (typeof arg === "string") {
          for (let j = 0; j < WATCHED_LOG_TAGS.length; j++) {
            if (arg.includes(WATCHED_LOG_TAGS[j])) return true;
          }
        } else if (arg instanceof Error) {
          const text = `${arg.name || ""} ${arg.message || ""}`;
          for (let j = 0; j < WATCHED_LOG_TAGS.length; j++) {
            if (text.includes(WATCHED_LOG_TAGS[j])) return true;
          }
        }
      }
      return false;
    }
    console.log = function(...args) {
      origLog(...args);
      if (!hasWatchedTag(args)) return;
      const msg = formatConsoleArgs(args);
      postEnhancedMessage("log", { level: "info", message: msg });
    };
    console.warn = function(...args) {
      origWarn(...args);
      if (!hasWatchedTag(args)) return;
      const msg = formatConsoleArgs(args);
      postEnhancedMessage("log", { level: "warn", message: msg });
    };
    console.error = function(...args) {
      origError(...args);
      const msg = formatConsoleArgs(args);
      postEnhancedMessage("log", { level: "error", message: msg });
    };
    window.addEventListener("error", (event) => {
      postEnhancedMessage("log", {
        level: "error",
        message: `Uncaught JS error: ${event.message} at ${event.filename}:${event.lineno}:${event.colno}`
      });
    });
  }

  // src/network/fetchInterceptor.ts
  var pendingHttpRequests = /* @__PURE__ */ new Map();
  var subtitleProxyBaseUrl = null;
  function updateSubtitleProxyUrl(data) {
    if (typeof data.subtitleProxyUrl === "string" && data.subtitleProxyUrl.trim()) {
      subtitleProxyBaseUrl = data.subtitleProxyUrl.trim();
    }
  }
  function isSubtitleRequestUrl(rawUrl) {
    try {
      const parsed = new URL(rawUrl);
      const host = parsed.hostname.toLowerCase();
      if ((host === "127.0.0.1" || host === "localhost") && parsed.port === "11470" && parsed.pathname === "/subtitles.vtt") {
        return true;
      }
      return /^subs\d*\.strem\.io$/i.test(host);
    } catch {
      return false;
    }
  }
  function maybeWrapSubtitleUrl(rawUrl) {
    if (!subtitleProxyBaseUrl || !isSubtitleRequestUrl(rawUrl)) return rawUrl;
    if (rawUrl.startsWith(subtitleProxyBaseUrl)) return rawUrl;
    return `${subtitleProxyBaseUrl}?url=${encodeURIComponent(rawUrl)}`;
  }
  function setupFetchInterceptor() {
    window.__receiveHttpResponse = function(id, status, bodyText) {
      const resolver = pendingHttpRequests.get(id);
      if (resolver) {
        pendingHttpRequests.delete(id);
        resolver({ status, bodyText });
      }
    };
    function rustFetch(url) {
      return new Promise((resolve) => {
        const reqId = "req_" + Math.random().toString(36).substring(2, 9);
        const timer = setTimeout(() => {
          if (pendingHttpRequests.has(reqId)) {
            pendingHttpRequests.delete(reqId);
            resolve({ status: 504, bodyText: "Gateway Timeout" });
          }
        }, 3e4);
        pendingHttpRequests.set(reqId, ({ status, bodyText }) => {
          clearTimeout(timer);
          resolve({ status, bodyText });
        });
        postEnhancedMessage("httpGet", { id: reqId, url });
      });
    }
    const originalFetch = window.fetch.bind(window);
    window.fetch = async function(resource, init) {
      let cleanInit = init;
      if (init && init.headers) {
        let headers = init.headers;
        if (headers instanceof Headers) {
          headers = new Headers(headers);
          headers.delete("User-Agent");
          headers.delete("user-agent");
          cleanInit = { ...init, headers };
        } else if (Array.isArray(headers)) {
          cleanInit = {
            ...init,
            headers: headers.filter(([k]) => k.toLowerCase() !== "user-agent")
          };
        } else if (typeof headers === "object") {
          const copy = { ...headers };
          delete copy["User-Agent"];
          delete copy["user-agent"];
          cleanInit = {
            ...init,
            headers: copy
          };
        }
      }
      const url = typeof resource === "string" ? resource : resource?.url;
      const isGet = !init || !init.method || init.method.toUpperCase() === "GET";
      const isHttp = url && (url.startsWith("http://") || url.startsWith("https://"));
      let effectiveResource = resource;
      if (isHttp && isGet && typeof url === "string") {
        const wrapped = maybeWrapSubtitleUrl(url);
        if (wrapped !== url) {
          effectiveResource = typeof resource === "string" ? wrapped : new Request(wrapped, resource instanceof Request ? resource : void 0);
        }
      }
      try {
        const res = await originalFetch(effectiveResource, cleanInit);
        if (isHttp && isGet && (res.status >= 300 && res.status < 400 || res.status === 403)) {
          console.log(`[Enhanced Fetch] Direct fetch returned status ${res.status} for ${url}, trying Rust proxy fallback...`);
          try {
            const { status, bodyText } = await rustFetch(url);
            return new Response(bodyText, {
              status: status || 200,
              statusText: status === 200 ? "OK" : "Error",
              headers: { "Content-Type": "text/plain; charset=utf-8" }
            });
          } catch (proxyErr) {
            console.error("[Enhanced Fetch] Proxy fallback failed:", proxyErr);
          }
        }
        return res;
      } catch (fetchErr) {
        if (fetchErr?.name === "AbortError" || init?.signal?.aborted) {
          throw fetchErr;
        }
        if (isHttp && isGet) {
          console.log(`[Enhanced Fetch] Direct fetch failed for ${url}, trying Rust proxy fallback... (${fetchErr?.message || fetchErr})`);
          try {
            const { status, bodyText } = await rustFetch(url);
            return new Response(bodyText, {
              status: status || 200,
              statusText: status === 200 ? "OK" : "Error",
              headers: { "Content-Type": "text/plain; charset=utf-8" }
            });
          } catch (proxyErr) {
            console.error("[Enhanced Fetch] Proxy fallback failed:", proxyErr);
          }
        }
        throw fetchErr;
      }
    };
  }

  // src/components/theme-item/theme-item.html
  var theme_item_default = '<div name="{{ fileName }}-box" tabindex="0" class="addon-whmdO animation-fade-in addon-container-lC5KN button-container-zVLH6" style="width: 100%; height: 100%; box-sizing: border-box; margin: 0; display: flex; flex-direction: column; justify-content: space-between; gap: 1rem; padding: 1.15rem 1.25rem; border-radius: 0.5rem; background-color: rgba(255, 255, 255, 0.04); border: 1px solid rgba(255, 255, 255, 0.08); transition: border-color 0.2s;">\n    <div class="info-container-AdMB6" style="flex: 1; min-width: 0; width: 100%; box-sizing: border-box;">\n        <div class="name-container-qIAg8" title="{{ name }}" style="font-size: 1.15rem; font-weight: 700; color: #fff; margin-bottom: 0.2rem; word-break: break-word;">{{ name }}</div>\n        <div class="version-container-zdPyN" title="{{ version }}" style="font-size: 0.8rem; color: rgba(255, 255, 255, 0.5); margin-bottom: 0.4rem;">{{ version }}</div>\n        <div class="description-container-v7Jhe" style="font-size: 0.85rem; color: rgba(255, 255, 255, 0.7); line-height: 1.4; word-break: break-word;">\n            {{ descriptionBlock }}\n            {{ authorBlock }}\n        </div>\n    </div>\n    <div class="buttons-container-g0xXr" style="width: 100%; margin-top: auto; padding-top: 0.75rem; border-top: 1px solid rgba(255, 255, 255, 0.07); box-sizing: border-box;">\n        <div class="action-buttons-container-xMVmz" style="display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: 0.65rem;">\n            <div tabindex="-1" class="install-button-container-yfcq5 button-container-zVLH6 theme-update-btn" style="background-color: #f5bf42; color: #16152b; display: none; cursor: pointer; user-select: none; padding: 0.5rem 1.1rem; border-radius: 0.35rem; font-weight: 700;" id="{{ fileName }}-update" title="Update available">\n                <div class="label-OnWh2" style="color: #16152b; font-weight: bold;">Update</div>\n            </div>\n\n            <div tabindex="0" id="{{ fileName }}-delete" title="Delete theme" class="button-container-zVLH6 theme-delete-btn" style="display: {{ deleteDisplay }}; cursor: pointer; align-items: center; justify-content: center; width: 2.2rem; height: 2.2rem; border-radius: 50%; background-color: rgba(255, 255, 255, 0.08); color: rgba(255, 255, 255, 0.75); transition: background-color 0.2s, color 0.2s;">\n                <svg style="width: 1.05rem; height: 1.05rem; fill: currentcolor;" viewBox="0 0 24 24">\n                    <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"></path>\n                </svg>\n            </div>\n\n            <div tabindex="-1" class="{{ buttonClass }} button-container-zVLH6 theme-apply-btn" data-theme="{{ fileName }}" id="theme-btn-{{ fileName }}" style="cursor: pointer; user-select: none; min-width: 6.5rem; text-align: center; padding: 0.5rem 1.25rem; border-radius: 0.35rem; font-weight: 700;">\n                <div class="label-OnWh2" style="color: white; font-weight: bold;">{{ label }}</div>\n            </div>\n        </div>\n    </div>\n</div>\n';

  // src/utils/templateCache.ts
  var TemplateCache = class {
    /**
     * Replaces placeholders formatted as {{ key }} with values from the data map.
     */
    static render(template, data) {
      let result = template;
      for (const [key, val] of Object.entries(data)) {
        const regex = new RegExp(`{{\\s*${key}\\s*}}`, "g");
        result = result.replace(regex, val !== null && val !== void 0 ? String(val) : "");
      }
      return result;
    }
  };

  // src/components/modals/plugin-settings-modal.html
  var plugin_settings_modal_default = '<div data-focus-lock-disabled="false" class="addon-details-modal-container-aBFaQ modal-container-OuxEF modal-container" id="{{ modalId }}" style="position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; z-index: 999999; display: flex; justify-content: center; align-items: center; background-color: rgba(0, 0, 0, 0.75); box-sizing: border-box;">\n    <div class="modal-dialog-container-DZMKq" style="width: 50%; max-width: 800px; height: auto; max-height: 85vh; display: flex; flex-direction: column; background: #16152b; border-radius: 0.5rem; overflow: hidden; box-shadow: 0 10px 40px rgba(0,0,0,0.6); border: 1px solid rgba(255,255,255,0.1); position: relative; box-sizing: border-box;">\n        <div class="modal-dialog-background-vZpB_"></div>\n        \n        <div tabindex="0" title="Close" class="close-button-container-cmxAp button-container-zVLH6" id="{{ modalId }}-close-x" style="position: absolute; top: 15px; right: 15px; cursor: pointer; z-index: 10; width: 32px; height: 32px; display: flex; align-items: center; justify-content: center;">\n            <svg class="icon-OYzlV" style="width: 18px; height: 18px; fill: currentcolor;" viewBox="0 0 512 512"><path d="M289.9 256l95-95c4.5-4.5 7-10.6 7.1-17 0-6.4-2.5-12.5-7-17s-10.6-7.1-17-7.1c-3.2 0-6.3.6-9.2 1.8s-5.6 3-7.8 5.2l-95 95-95-95c-3.4-3.3-7.6-5.6-12.3-6.5-4.6-.9-9.4-.4-13.8 1.4-4.4 1.8-8.1 4.9-10.8 8.8-2.6 3.9-4 8.6-4 13.3-.1 3.2.5 6.3 1.7 9.2 1.2 2.9 3 5.6 5.2 7.8l95 95-95 95c-2.8 2.8-4.8 6.2-6 10-1.1 3.8-1.3 7.8-.5 11.6.8 3.9 2.5 7.5 5 10.5 2.5 3.1 5.8 5.4 9.4 6.9 4.4 1.8 9.2 2.3 13.8 1.4 4.7-.9 8.9-3.2 12.3-6.5l95-95 95 95c3.4 3.3 7.6 5.6 12.3 6.5 4.6.9 9.4.4 13.8-1.4 4.4-1.8 8.1-4.9 10.8-8.8 2.6-3.9 4-8.6 4-13.3.1-3.2-.5-6.3-1.7-9.2-1.2-2.9-3-5.6-5.2-7.8z"></path></svg>\n        </div>\n        \n        <div class="modal-dialog-content-Xgv7Z" style="display: flex; flex-direction: column; max-height: 85vh; padding: 25px 25px 20px 25px; box-sizing: border-box; min-height: 0; flex: 1 1 auto; overflow: hidden;">\n            <div class="title-container-v2mmF" title="{{ pluginName }} Settings" style="font-size: 1.3rem; font-weight: bold; margin-bottom: 20px; color: white; flex-shrink: 0;">{{ pluginName }} Settings</div>\n            \n            <div class="body-container-H80dD" style="flex: 1 1 auto; min-height: 0; overflow-y: auto; overflow-x: hidden; padding-right: 12px; box-sizing: border-box;">\n                <div class="addon-details-container-VdGrt" style="width: 100%; box-sizing: border-box;">\n                    <div class="section-container-N6QHW" style="width: 100%; line-height: 1.5; padding-bottom: 35px; box-sizing: border-box;">\n                        {{ settingsHtml }}\n                    </div>\n                </div>\n            </div>\n            \n            <div class="buttons-container-e_JoR" style="margin-top: 15px; display: flex; justify-content: flex-end; padding-top: 15px; border-top: 1px solid rgba(255,255,255,0.1); flex-shrink: 0; box-sizing: border-box;">\n                <div tabindex="0" title="Close & Save" class="action-button-eprQG button-container-zVLH6 install-button-container-yfcq5" id="{{ modalId }}-close-btn" style="cursor: pointer; padding: 10px 24px; border-radius: 4px; font-weight: bold; background-color: var(--accent-color, var(--primary-accent-color, #735bf2));">\n                    <div class="label-wbfsE" style="color: white;">Close</div>\n                </div>\n            </div>\n        </div>\n    </div>\n</div>\n';

  // src/components/modals/prompt-modal.html
  var prompt_modal_default = '<div data-focus-lock-disabled="false" class="addon-details-modal-container-aBFaQ modal-container-OuxEF modal-container" id="{{ modalId }}" style="position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; z-index: 999999; display: flex; justify-content: center; align-items: center; background-color: rgba(0, 0, 0, 0.75);">\n    <div class="modal-dialog-container-DZMKq" style="width: 50%; max-width: 600px; height: auto; max-height: 80vh; display: flex; flex-direction: column; background: #16152b; border-radius: 0.5rem; overflow: hidden; box-shadow: 0 10px 40px rgba(0,0,0,0.6); border: 1px solid rgba(255,255,255,0.1);">\n        <div class="modal-dialog-content-Xgv7Z" style="display: flex; flex-direction: column; padding: 25px;">\n            <div class="title-container-v2mmF" style="font-size: 1.3rem; font-weight: bold; margin-bottom: 8px; color: white;">{{ title }}</div>\n            <div style="font-size: 0.95rem; color: #a0a0a0; margin-bottom: 20px; line-height: 1.4;">{{ message }}</div>\n            \n            <label class="search-bar-k7MXd search-bar-container-p4tSt" style="width: 100%; padding: 0; margin: 0; display: block;">\n                <input id="{{ modalId }}-input" size="1" autocorrect="off" autocapitalize="off" autocomplete="off" spellcheck="false" tabindex="0" class="search-input-bAgAh text-input-hnLiz" type="text" value="{{ defaultValue }}" style="width: 100%; box-sizing: border-box; height: 42px; padding: 0 15px; background-color: rgba(255, 255, 255, 0.08); color: white; border: 1px solid transparent; border-radius: 0.35rem; outline: none;">\n            </label>\n            \n            <div class="buttons-container-e_JoR" style="margin-top: 25px; display: flex; justify-content: flex-end; gap: 15px;">\n                <div tabindex="0" title="Cancel" class="cancel-button-zuUX6 action-button-eprQG button-container-zVLH6" id="{{ modalId }}-cancel" style="cursor: pointer; padding: 10px 20px; border-radius: 4px; background-color: rgba(255,255,255,0.1);">\n                    <div class="label-wbfsE" style="color: #ccc;">Cancel</div>\n                </div>\n                <div tabindex="0" title="Submit" class="action-button-eprQG button-container-zVLH6 install-button-container-yfcq5" id="{{ modalId }}-save" style="cursor: pointer; padding: 10px 24px; border-radius: 4px; background-color: var(--accent-color, var(--primary-accent-color, #735bf2));">\n                    <div class="label-wbfsE" style="color: white; font-weight: bold;">Submit</div>\n                </div>\n            </div>\n        </div>\n    </div>\n</div>\n';

  // src/components/modals/alert-modal.html
  var alert_modal_default = '<div data-focus-lock-disabled="false" class="addon-details-modal-container-aBFaQ modal-container-OuxEF modal-container" id="{{ modalId }}" style="position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; z-index: 999999; display: flex; justify-content: center; align-items: center; background-color: rgba(0, 0, 0, 0.75); box-sizing: border-box;">\n    <div class="modal-dialog-container-DZMKq" style="width: 90%; max-width: 660px; height: auto; max-height: 85vh; display: flex !important; flex-direction: column !important; background: #16152b; border-radius: 0.75rem; overflow: hidden !important; box-shadow: 0 10px 40px rgba(0,0,0,0.7); border: 1px solid rgba(255,255,255,0.15); box-sizing: border-box !important;">\n        <div class="modal-dialog-content-Xgv7Z" style="display: flex !important; flex-direction: column !important; max-height: 85vh !important; box-sizing: border-box !important; min-height: 0 !important; flex: 1 1 auto !important; overflow: hidden !important;">\n            <div class="title-container-v2mmF" style="padding: 20px 24px 14px 24px; font-size: 1.25rem; font-weight: bold; color: white; border-bottom: 1px solid rgba(255,255,255,0.08); flex-shrink: 0 !important; box-sizing: border-box !important;">{{ title }}</div>\n            \n            <div class="body-container-H80dD modal-dialog-message-scroll" tabindex="0" style="padding: 18px 24px; overflow-y: auto !important; overflow-x: hidden !important; flex: 1 1 auto !important; min-height: 0 !important; max-height: 52vh !important; scrollbar-width: thin; scrollbar-color: rgba(255,255,255,0.35) rgba(0,0,0,0.2); box-sizing: border-box !important; overscroll-behavior: contain; outline: none;">\n                <div class="addon-details-container-VdGrt" style="width: 100%; box-sizing: border-box;">\n                    <div class="section-container-N6QHW" style="width: 100%; line-height: 1.6; font-size: 0.95rem; color: #ddd; white-space: pre-wrap; word-break: break-word; user-select: text; -webkit-user-select: text;">{{ message }}</div>\n                </div>\n            </div>\n            \n            <div class="buttons-container-e_JoR" style="padding: 14px 24px 18px 24px; display: flex !important; justify-content: flex-end !important; align-items: center !important; gap: 10px !important; flex-wrap: wrap !important; border-top: 1px solid rgba(255,255,255,0.08); background: rgba(0,0,0,0.25); flex-shrink: 0 !important; box-sizing: border-box !important;">\n                {{ buttonsHtml }}\n            </div>\n        </div>\n    </div>\n    <style>\n        #{{ modalId }} .modal-dialog-message-scroll::-webkit-scrollbar {\n            width: 8px !important;\n        }\n        #{{ modalId }} .modal-dialog-message-scroll::-webkit-scrollbar-track {\n            background: rgba(0, 0, 0, 0.25) !important;\n            border-radius: 4px;\n        }\n        #{{ modalId }} .modal-dialog-message-scroll::-webkit-scrollbar-thumb {\n            background: rgba(255, 255, 255, 0.35) !important;\n            border-radius: 4px;\n        }\n        #{{ modalId }} .modal-dialog-message-scroll::-webkit-scrollbar-thumb:hover {\n            background: rgba(255, 255, 255, 0.6) !important;\n        }\n    </style>\n</div>\n';

  // src/components/modals/toast.html
  var toast_default = '<div tabindex="-1" class="toast-item-container-nG0uk button-container-zVLH6 {{ status }}" id="{{ id }}" style="margin-bottom: 10px; display: flex; align-items: center; padding: 12px 18px; border-radius: 6px; background-color: #1f1d36; color: white; box-shadow: 0 4px 15px rgba(0,0,0,0.4); border-left: 4px solid var(--accent-color, var(--primary-accent-color, #735bf2)); transition: all 0.3s ease;">\n    <div class="icon-container-rjAiH" style="margin-right: 12px; display: flex; align-items: center;">\n        <svg class="icon-Y4I_O" style="width: 20px; height: 20px; fill: none; stroke: currentcolor; stroke-width: 50;" viewBox="0 0 512 512">\n            <path d="M421 128 197 384l-96-96" style="stroke-linecap: round; stroke-linejoin: round;"></path>\n        </svg>\n    </div>\n    <div class="info-container-xD9V6">\n        <div class="title-container-VFReJ" style="font-weight: bold; font-size: 0.95rem;">{{ title }}</div>\n        <div class="message-container-znkCj" style="font-size: 0.85rem; color: #bbb; margin-top: 2px;">{{ message }}</div>\n    </div>\n</div>\n';

  // src/components/modals/modalManager.ts
  var modalManager = {
    openPluginSettingsModal: (pluginFileName, displayNameOrSchema, schemaOrCurrentValues, currentValuesOrOnSave, onSaveCallback) => {
      let displayName;
      let schema;
      let currentValues;
      let onSave;
      if (typeof displayNameOrSchema === "string") {
        displayName = displayNameOrSchema;
        schema = schemaOrCurrentValues || [];
        currentValues = currentValuesOrOnSave || {};
        onSave = onSaveCallback || (() => {
        });
      } else {
        displayName = pluginFileName.replace(/\.plugin\.js$/, "").replace(/\.js$/, "");
        schema = displayNameOrSchema || [];
        currentValues = schemaOrCurrentValues || {};
        onSave = currentValuesOrOnSave || (() => {
        });
      }
      const modalId = `${pluginFileName.replace(/[^a-zA-Z0-9]/g, "")}-settings-modal`;
      const existing = document.getElementById(modalId);
      if (existing) existing.remove();
      let settingsHtml = "";
      schema.forEach((setting) => {
        const currentValue = currentValues[setting.key] ?? setting.defaultValue ?? "";
        if (setting.type === "toggle") {
          settingsHtml += modalManager._buildToggle(setting, currentValue);
        } else if (setting.type === "input") {
          settingsHtml += modalManager._buildInput(setting, currentValue);
        } else if (setting.type === "select") {
          settingsHtml += modalManager._buildSelect(setting, currentValue);
        }
      });
      let cleanDisplayName = displayName.trim();
      if (/settings$/i.test(cleanDisplayName) && cleanDisplayName.length > 8) {
        cleanDisplayName = cleanDisplayName.replace(/\s*settings$/i, "").trim();
      }
      const modalHtml = TemplateCache.render(plugin_settings_modal_default, {
        modalId,
        pluginName: escapeHtml(cleanDisplayName),
        settingsHtml
      });
      document.body.insertAdjacentHTML("beforeend", modalHtml);
      const modalElement = document.getElementById(modalId);
      if (!modalElement) return;
      const toggles = modalElement.querySelectorAll(".plugin-setting-toggle");
      toggles.forEach((toggle) => {
        toggle.addEventListener("click", () => {
          toggle.classList.toggle("checked");
        });
      });
      let isClosed = false;
      const keyHandler = (e) => {
        if (e.key === "Escape") {
          handleCloseAndSave();
        }
      };
      const handleCloseAndSave = () => {
        if (isClosed) return;
        isClosed = true;
        window.removeEventListener("keydown", keyHandler);
        const newValues = {};
        schema.forEach((setting) => {
          const element = modalElement.querySelector(`[data-key="${setting.key}"]`);
          if (!element) return;
          if (setting.type === "toggle") {
            newValues[setting.key] = element.classList.contains("checked");
          } else if (setting.type === "input" || setting.type === "select") {
            newValues[setting.key] = element.value;
          }
        });
        modalElement.remove();
        onSave(newValues);
      };
      modalElement.querySelector(`#${modalId}-close-x`)?.addEventListener("click", handleCloseAndSave);
      modalElement.querySelector(`#${modalId}-close-btn`)?.addEventListener("click", handleCloseAndSave);
      modalElement.addEventListener("click", (e) => {
        if (e.target === modalElement) {
          handleCloseAndSave();
        }
      });
      window.addEventListener("keydown", keyHandler);
    },
    _buildToggle: (setting, currentValue) => {
      const isChecked = currentValue === true || currentValue === "true";
      const checkedClass = isChecked ? "checked" : "";
      const label = setting.title || setting.label || setting.key;
      return `
        <div class="enhanced-option" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; box-sizing: border-box;">
            <div class="enhanced-option-heading" style="flex: 1; padding-right: 20px; min-width: 0;">
                <div class="enhanced-option-label" style="font-size: 1.05rem; font-weight: 600; color: #fff; line-height: 1.4;">${escapeHtml(label)}</div>
                ${setting.description ? `<div style="font-size: 0.85rem; color: #a0a0a0; margin-top: 4px; line-height: 1.4;">${escapeHtml(setting.description)}</div>` : ""}
            </div>
            <div class="enhanced-option-content" style="flex-shrink: 0;">
                <div tabindex="0" class="toggle-container-lZfHP button-container-zVLH6 plugin-setting-toggle ${checkedClass}" data-key="${escapeHtml(setting.key)}" style="outline: none; cursor: pointer;">
                    <div class="toggle-toOWM"></div>
                </div>
            </div>
        </div>`;
    },
    _buildInput: (setting, currentValue) => {
      const label = setting.title || setting.label || setting.key;
      return `
        <div class="enhanced-option" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; box-sizing: border-box;">
            <div class="enhanced-option-heading" style="flex: 1; padding-right: 20px; min-width: 0;">
                <div class="enhanced-option-label" style="font-size: 1.05rem; font-weight: 600; color: #fff; line-height: 1.4;">${escapeHtml(label)}</div>
                ${setting.description ? `<div style="font-size: 0.85rem; color: #a0a0a0; margin-top: 4px; line-height: 1.4;">${escapeHtml(setting.description)}</div>` : ""}
            </div>
            <div class="enhanced-option-content" style="flex-shrink: 0; width: 50%; max-width: 300px;">
                <label class="search-bar-k7MXd search-bar-container-p4tSt" style="width: 100%; padding: 0; margin: 0; display: block;">
                    <input data-key="${escapeHtml(setting.key)}" size="1" autocorrect="off" autocapitalize="off" autocomplete="off" spellcheck="false" tabindex="0" class="search-input-bAgAh text-input-hnLiz plugin-setting-input" type="text" placeholder="${escapeHtml(label)}" value="${escapeHtml(currentValue)}" style="width: 100%; box-sizing: border-box; height: 42px; padding: 0 15px; background-color: rgba(255, 255, 255, 0.08); color: white; border: 1px solid transparent; border-radius: 0.35rem; outline: none;">
                </label>
            </div>
        </div>`;
    },
    _buildSelect: (setting, currentValue) => {
      const label = setting.title || setting.label || setting.key;
      let optionsHtml = "";
      if (setting.options) {
        setting.options.forEach((opt) => {
          const selected = String(opt.value) === String(currentValue) ? "selected" : "";
          optionsHtml += `<option value="${escapeHtml(opt.value)}" ${selected} style="background-color: #1a1a1a; color: white;">${escapeHtml(opt.label)}</option>`;
        });
      }
      return `
        <div class="enhanced-option" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; box-sizing: border-box;">
            <div class="enhanced-option-heading" style="flex: 1; padding-right: 20px; min-width: 0;">
                <div class="enhanced-option-label" style="font-size: 1.05rem; font-weight: 600; color: #fff; line-height: 1.4;">${escapeHtml(label)}</div>
                ${setting.description ? `<div style="font-size: 0.85rem; color: #a0a0a0; margin-top: 4px; line-height: 1.4;">${escapeHtml(setting.description)}</div>` : ""}
            </div>
            <div class="enhanced-option-content" style="flex-shrink: 0; width: 50%; max-width: 300px;">
                <select data-key="${escapeHtml(setting.key)}" class="search-input-bAgAh text-input-hnLiz plugin-setting-select" style="width: 100%; padding: 0 15px; cursor: pointer; background-color: rgba(255, 255, 255, 0.08); color: white; border: 1px solid transparent; border-radius: 0.35rem; outline: none; appearance: auto; box-sizing: border-box; height: 42px;">
                    ${optionsHtml}
                </select>
            </div>
        </div>`;
    },
    showPrompt: (promptId, title, message, defaultValue = "") => {
      return new Promise((resolve) => {
        const modalId = `prompt-modal-${promptId.replace(/[^a-zA-Z0-9]/g, "")}`;
        document.getElementById(modalId)?.remove();
        const html = TemplateCache.render(prompt_modal_default, {
          modalId,
          title: escapeHtml(title),
          message: escapeHtml(message),
          defaultValue: escapeHtml(defaultValue)
        });
        document.body.insertAdjacentHTML("beforeend", html);
        const modal = document.getElementById(modalId);
        const input = document.getElementById(`${modalId}-input`);
        const cancelBtn = document.getElementById(`${modalId}-cancel`);
        const saveBtn = document.getElementById(`${modalId}-save`);
        if (!modal || !input) {
          resolve(null);
          return;
        }
        input.focus();
        const closeAndRespond = (value) => {
          modal.remove();
          resolve(value);
        };
        cancelBtn?.addEventListener("click", () => closeAndRespond(null));
        saveBtn?.addEventListener("click", () => closeAndRespond(input.value));
        input.addEventListener("keydown", (e) => {
          if (e.key === "Enter") closeAndRespond(input.value);
          if (e.key === "Escape") closeAndRespond(null);
        });
      });
    },
    showAlert: (alertType, title, message, buttons = ["OK"]) => {
      return modalManager._openAlertModal(alertType, title, escapeHtml(message), buttons);
    },
    showRichAlert: (alertType, title, bodyHtml, buttons = ["OK"]) => {
      const wrappedHtml = `<div class="enhanced-rich-html" style="white-space: normal; line-height: 1.55;">${bodyHtml}</div>`;
      return modalManager._openAlertModal(alertType, title, wrappedHtml, buttons);
    },
    _openAlertModal: (alertType, title, renderedMessageHtml, buttons = ["OK"]) => {
      return new Promise((resolve) => {
        const modalId = `alert-modal-${Math.random().toString(36).substring(2, 9)}`;
        document.getElementById(modalId)?.remove();
        const btnList = Array.isArray(buttons) && buttons.length > 0 ? buttons : ["OK"];
        let buttonsHtml = "";
        btnList.forEach((btnText, index) => {
          const isPrimary = index === 0;
          const bgStyle = isPrimary ? alertType === "danger" ? "background-color: var(--danger-color, #dc2626); color: white;" : "background-color: var(--accent-color, var(--primary-accent-color, #735bf2)); color: white;" : "background-color: rgba(255,255,255,0.1); color: #ccc;";
          buttonsHtml += `
                    <div tabindex="0" class="button-container-zVLH6 alert-dialog-btn" data-index="${index}" style="cursor: pointer; padding: 10px 22px; border-radius: 4px; font-weight: 600; ${bgStyle}">
                        <div class="label-wbfsE">${escapeHtml(btnText)}</div>
                    </div>
                `;
        });
        const html = TemplateCache.render(alert_modal_default, {
          modalId,
          title: escapeHtml(title),
          message: renderedMessageHtml,
          buttonsHtml
        });
        document.body.insertAdjacentHTML("beforeend", html);
        const modal = document.getElementById(modalId);
        if (!modal) {
          resolve(-1);
          return;
        }
        const scrollContainer = modal.querySelector(".modal-dialog-message-scroll");
        if (scrollContainer) {
          try {
            scrollContainer.focus();
          } catch (_) {
          }
          scrollContainer.addEventListener("wheel", (e) => {
            e.stopPropagation();
          }, { passive: true });
        }
        modal.addEventListener("wheel", (e) => {
          if (scrollContainer && !scrollContainer.contains(e.target)) {
            scrollContainer.scrollTop += e.deltaY;
            e.preventDefault();
            e.stopPropagation();
          }
        }, { passive: false });
        const closeWithResult = (resIndex) => {
          window.removeEventListener("keydown", keyHandler);
          modal.remove();
          resolve(resIndex);
        };
        modal.querySelectorAll(".alert-dialog-btn").forEach((btn) => {
          btn.addEventListener("click", () => {
            const idx = Number(btn.getAttribute("data-index")) || 0;
            closeWithResult(idx);
          });
        });
        const keyHandler = (e) => {
          if (e.key === "Escape") {
            closeWithResult(btnList.length > 1 ? btnList.length - 1 : 0);
          }
        };
        window.addEventListener("keydown", keyHandler);
      });
    },
    openProgressModal: (id, title, initialMessage) => {
      const modalId = `progress-modal-${id.replace(/[^a-zA-Z0-9]/g, "")}`;
      document.getElementById(modalId)?.remove();
      const bodyHtml = `
            <div class="enhanced-rich-html" style="white-space: normal;">
                <div id="${modalId}-msg" style="font-size:0.95rem;color:#f4f4f5;margin-bottom:12px;">${escapeHtml(initialMessage)}</div>
                <div style="width:100%;height:10px;border-radius:999px;background:rgba(255,255,255,0.1);overflow:hidden;">
                    <div id="${modalId}-bar" style="width:0%;height:100%;background:var(--accent-color, var(--primary-accent-color, #735bf2));transition:width 0.18s ease;"></div>
                </div>
                <div id="${modalId}-detail" style="margin-top:8px;font-size:0.82rem;color:rgba(255,255,255,0.65);font-variant-numeric:tabular-nums;">0%</div>
            </div>
        `;
      const html = TemplateCache.render(alert_modal_default, {
        modalId,
        title: escapeHtml(title),
        message: bodyHtml,
        buttonsHtml: ""
      });
      document.body.insertAdjacentHTML("beforeend", html);
      const modal = document.getElementById(modalId);
      const msgEl = document.getElementById(`${modalId}-msg`);
      const barEl = document.getElementById(`${modalId}-bar`);
      const detailEl = document.getElementById(`${modalId}-detail`);
      const btnsContainer = modal?.querySelector(".buttons-container-e_JoR");
      const setButtons = (buttons) => {
        if (!btnsContainer) return;
        btnsContainer.innerHTML = "";
        buttons.forEach((btnDef) => {
          const btn = document.createElement("div");
          btn.setAttribute("tabindex", "0");
          btn.className = "button-container-zVLH6 alert-dialog-btn";
          const bg = btnDef.primary ? "background-color: var(--accent-color, var(--primary-accent-color, #735bf2)); color: white;" : "background-color: rgba(255,255,255,0.1); color: #ccc;";
          btn.setAttribute("style", `cursor: pointer; padding: 10px 22px; border-radius: 4px; font-weight: 600; ${bg}`);
          const label = document.createElement("div");
          label.className = "label-wbfsE";
          label.textContent = btnDef.label;
          btn.appendChild(label);
          btn.addEventListener("click", btnDef.onClick);
          btnsContainer.appendChild(btn);
        });
      };
      return {
        update: (percent, message, detail = "") => {
          const clamped = Math.max(0, Math.min(100, Math.round(percent)));
          if (msgEl) msgEl.textContent = message;
          if (barEl) barEl.style.width = `${clamped}%`;
          if (detailEl) detailEl.textContent = detail || `${clamped}%`;
        },
        setButtons,
        close: () => {
          modal?.remove();
        }
      };
    },
    showToast: (id, title, message, status = "success") => {
      let container = document.querySelector(".toasts-container-oKECy");
      if (!container) {
        container = document.createElement("div");
        container.className = "toasts-container-oKECy";
        Object.assign(container.style, {
          position: "fixed",
          bottom: "24px",
          right: "24px",
          zIndex: "9999999",
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-end",
          pointerEvents: "none"
        });
        document.body.appendChild(container);
      }
      const toastId = `toast-${id || Math.random().toString(36).substring(2, 9)}`;
      document.getElementById(toastId)?.remove();
      const html = TemplateCache.render(toast_default, {
        id: toastId,
        title: escapeHtml(title),
        message: escapeHtml(message),
        status: status === "fail" ? "error-quyOd" : status === "info" ? "info-KEWq8" : "success-eIDTa"
      });
      const temp = document.createElement("div");
      temp.innerHTML = html.trim();
      const toastEl = temp.firstElementChild;
      if (!toastEl) return;
      toastEl.style.pointerEvents = "auto";
      container.appendChild(toastEl);
      setTimeout(() => {
        toastEl.style.opacity = "0";
        toastEl.style.transform = "translateY(10px)";
        setTimeout(() => toastEl.remove(), 300);
      }, 4e3);
    }
  };

  // src/components/theme-item/themeItem.ts
  function createThemeCard(fileName, meta, isApplied, onApply) {
    const buttonClass = isApplied ? "uninstall-button-container-oV4Yo disabled" : "install-button-container-yfcq5";
    const label = isApplied ? "Applied" : "Apply";
    const deleteDisplay = fileName.toLowerCase() === "default" ? "none" : "flex";
    const themeDisplayName = meta && meta.name && meta.name.trim().length > 0 ? meta.name.trim() : fileName;
    const descriptionBlock = meta.description ? `<b>Description:</b> ${escapeHtml(meta.description)}<br>` : "";
    const authorBlock = meta.author ? `<b>Author:</b> ${escapeHtml(meta.author)}` : "";
    const html = TemplateCache.render(theme_item_default, {
      fileName: escapeHtml(fileName),
      name: escapeHtml(meta.name),
      version: escapeHtml(meta.version || ""),
      descriptionBlock,
      authorBlock,
      buttonClass,
      label,
      deleteDisplay
    });
    const wrapper = document.createElement("div");
    wrapper.innerHTML = html.trim();
    const card = wrapper.firstElementChild;
    const applyBtn = card.querySelector(".theme-apply-btn");
    if (applyBtn) {
      applyBtn.onclick = function() {
        if (applyBtn.classList.contains("disabled")) return;
        onApply(fileName);
      };
    }
    const deleteBtn = card.querySelector(".theme-delete-btn");
    if (deleteBtn && fileName.toLowerCase() !== "default") {
      const handleDelete = async (e) => {
        e.stopPropagation();
        const result = await modalManager.showAlert(
          "danger",
          "Delete Theme",
          `Are you sure you want to delete "${themeDisplayName}" (${fileName})?

This will permanently remove the theme file from your themes folder.`,
          ["Delete", "Cancel"]
        );
        if (result !== 0) return;
        if (applyBtn?.classList.contains("disabled")) {
          applyThemeUI("Default");
        }
        postEnhancedMessage("deleteMod", {
          modType: "theme",
          fileName
        });
        card.remove();
        modalManager.showToast(
          "theme-deleted",
          "Theme Deleted",
          `Deleted ${themeDisplayName}.`,
          "info"
        );
      };
      deleteBtn.onclick = handleDelete;
      deleteBtn.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleDelete(e);
        }
      });
    }
    return card;
  }

  // src/components/marketplace-tab/marketplace-tab.html
  var marketplace_tab_default = '<div class="marketplace-inline-view" style="width: 100%; box-sizing: border-box;">\n    <div style="margin-bottom: 1rem;">\n        <label title="Search themes/plugins" style="display: flex; align-items: center; background: var(--surface-background-color, rgba(255, 255, 255, 0.06)); border: 1px solid rgba(255, 255, 255, 0.12); border-radius: var(--border-radius, 0.75rem); padding: 0.65rem 1rem; width: 100%; box-sizing: border-box;">\n            <input id="marketplace-search-input" size="1" autocorrect="off" autocapitalize="off" autocomplete="off" spellcheck="false" tabindex="0" class="search-input-bAgAh" type="text" placeholder="Search themes and plugins..." value="" style="flex: 1; background: transparent; border: none; outline: none; color: var(--foreground-color-primary, #fff); font-size: 1rem;">\n            <svg viewBox="0 0 512 512" style="width: 1.2rem; height: 1.2rem; fill: rgba(255, 255, 255, 0.6); margin-left: 0.5rem; flex-shrink: 0;">\n                <path d="M456.882 415.7999999999997l-93.791-89.45c22.605-28.67 34.784-63.57 34.686-99.44 0-91.54-78.142-166.07-174.125-166.07s-174.125 74.53-174.125 166.17c0 91.54 78.142 166.07 174.125 166.07 37.586 0 74.161-11.61 104.256-33.08l93.79 89.45c3.535 3.04 7.91 5.05 12.604 5.79 4.696 0.74 9.515 0.18 13.887-1.61 4.374-1.79 8.117-4.74 10.788-8.49 2.671-3.76 4.157-8.17 4.284-12.7 0.108-6.11-2.165-12.04-6.379-16.64m-357.62-188.79c-0.01-29.43 11.453-57.8 32.162-79.61 20.709-21.82 49.183-35.49 79.884-38.39 30.7-2.9 61.433 5.2 86.221 22.72 24.787 17.52 41.858 43.2 47.891 72.05 6.034 28.86 0.598 58.83-15.249 84.07s-40.972 43.96-70.489 52.53c-29.518 8.55-61.317 6.33-89.213-6.24s-49.895-34.57-61.718-61.75c-6.258-14.38-9.483-29.81-9.488-45.38" style="fill: currentcolor;"></path>\n            </svg>\n        </label>\n    </div>\n\n    <div tabindex="0" title="Submit your themes and plugins here" style="margin-bottom: 1.25rem; text-align: center;">\n        <a href="https://github.com/REVENGE977/stremio-enhanced-registry" target="_blank" rel="noreferrer" class="enhanced-link" style="display: block; text-decoration: none;">\n            <span class="enhanced-link-label">Submit your themes and plugins here</span>\n        </a>\n    </div>\n\n    <div id="mods-list">\n        <div id="marketplace-loading" style="padding: 2.5rem; text-align: center; color: rgba(255, 255, 255, 0.7); font-size: 1.05rem;">\n            Loading community plugins &amp; themes...\n        </div>\n    </div>\n</div>\n';

  // src/components/marketplace-tab/marketplaceTab.ts
  function getMarketplaceTabHtml() {
    return TemplateCache.render(marketplace_tab_default, {});
  }

  // src/components/marketplace-item/marketplace-item.html
  var marketplace_item_default = '<div name="{{ name }}-box" tabindex="0" class="marketplace-item-card animation-fade-in" style="width: 100%; height: 100%; box-sizing: border-box; margin: 0; display: flex; flex-direction: column; justify-content: space-between; gap: 1rem; padding: 1.15rem 1.25rem; border-radius: 0.5rem; background-color: rgba(255, 255, 255, 0.04); border: 1px solid rgba(255, 255, 255, 0.08); transition: border-color 0.2s, background-color 0.2s;">\n    <div class="marketplace-card-body" style="display: flex; align-items: flex-start; gap: 1rem; min-width: 0;">\n        <div class="marketplace-logo-box" style="width: 4rem; height: 4rem; flex-shrink: 0; display: flex; align-items: center; justify-content: center; background: rgba(0, 0, 0, 0.35); border-radius: 0.4rem; overflow: hidden; padding: 0.25rem; box-sizing: border-box;">\n            {{ logoBlock }}\n        </div>\n\n        <div class="marketplace-info-container" style="flex: 1; min-width: 0; box-sizing: border-box;">\n            <div style="display: flex; align-items: baseline; flex-wrap: wrap; gap: 0.6rem; margin-bottom: 0.4rem;">\n                <span class="marketplace-title" title="{{ name }}" style="font-size: 1.2rem; font-weight: 700; color: #fff; line-height: 1.35; white-space: normal !important; overflow: visible !important; text-overflow: unset !important; word-break: break-word !important;">{{ name }}</span>\n                <span class="marketplace-version" style="font-size: 0.8rem; color: rgba(255, 255, 255, 0.5); font-weight: 500; white-space: nowrap;{{ versionStyle }}">{{ versionLabel }}</span>\n                <span style="font-size: 0.725rem; text-transform: uppercase; font-weight: 600; padding: 0.15rem 0.5rem; border-radius: 0.25rem; background: rgba(115, 91, 242, 0.25); color: #b4a2f8; border: 1px solid rgba(115, 91, 242, 0.4); white-space: nowrap;">{{ type }}</span>\n            </div>\n            <div style="font-size: 0.875rem; color: rgba(255, 255, 255, 0.75); line-height: 1.45; word-break: break-word;">\n                <div style="margin-bottom: 0.25rem;"><b>Description:</b> {{ description }}</div>\n                <div><b>Author:</b> {{ author }}</div>\n            </div>\n        </div>\n    </div>\n    <div class="marketplace-buttons-container" style="width: 100%; display: flex; align-items: center; flex-wrap: wrap; gap: 0.65rem; margin-top: auto; padding-top: 0.75rem; border-top: 1px solid rgba(255, 255, 255, 0.07); box-sizing: border-box;">\n        <div class="action-buttons-container-xMVmz">\n            <div tabindex="-1" title="{{ actionbtnTitle }}" class="{{ actionbtnClass }} modActionBtn" data-link="{{ download }}" data-type="{{ type }}" style="cursor: pointer; user-select: none; min-width: 6.5rem; text-align: center; padding: 0.55rem 1.25rem; border-radius: 0.35rem; font-weight: 700; font-size: 0.9rem; transition: all 0.2s ease;">\n                <div class="label-OnWh2" style="color: white; font-weight: bold;">{{ actionbtnTitle }}</div>\n            </div>\n        </div>\n        {{ repoBlock }}\n    </div>\n</div>\n';

  // src/components/marketplace-item/marketplaceItem.ts
  function createMarketplaceCard(mod, type, isInstalled, onAction, resolvedVersion) {
    let logoBlock = "";
    if (mod.preview) {
      logoBlock = `
            <a href="${escapeHtml(mod.preview)}" target="_blank" rel="noreferrer" style="cursor: zoom-in; display: flex; align-items: center; justify-content: center; width: 100%; height: 100%;">
                <img class="logo-WrsGF" src="${escapeHtml(mod.preview)}" alt="${escapeHtml(mod.name)} Preview" loading="lazy" style="max-width: 100%; max-height: 100%; object-fit: contain; border-radius: 4px;">
            </a>`;
    } else if (type === "Theme") {
      logoBlock = `
            <svg viewBox="0 0 24 24" style="width: 2.2rem; height: 2.2rem; fill: currentcolor;">
                <path d="M4 3h16a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zm2 9h6a1 1 0 0 1 1 1v3h1v6h-4v-6h1v-2H5a1 1 0 0 1-1-1v-2h2v1zm11.732 1.732l1.768-1.768 1.768 1.768a2.5 2.5 0 1 1-3.536 0z"></path>
            </svg>`;
    } else {
      logoBlock = `
            <svg viewBox="0 0 24 24" style="width: 2.2rem; height: 2.2rem; fill: currentcolor;">
                <path d="M20.5 11H19V7c0-1.1-.9-2-2-2h-4V3.5C13 2.12 11.88 1 10.5 1S8 2.12 8 3.5V5H4c-1.1 0-1.99.9-1.99 2v3.8H3.5c1.49 0 2.7 1.21 2.7 2.7s-1.21 2.7-2.7 2.7H2V20c0 1.1.9 2 2 2h3.8v-1.5c0-1.49 1.21-2.7 2.7-2.7 1.49 0 2.7 1.21 2.7 2.7V22H17c1.1 0 2-.9 2-2v-4h1.5c1.49 0 2.7-1.21 2.7-2.7s-1.21-2.7-2.7-2.7z"></path>
            </svg>`;
    }
    let repoBlock = "";
    if (mod.repo) {
      repoBlock = `
            <a href="${escapeHtml(mod.repo)}" target="_blank" rel="noreferrer" class="marketplace-repo-btn" style="cursor: pointer; text-decoration: none; display: inline-flex; align-items: center; padding: 0.55rem 1rem; border-radius: 0.35rem; background: rgba(255, 255, 255, 0.08); color: rgba(255, 255, 255, 0.85); font-size: 0.85rem; font-weight: 500; transition: background 0.2s;">
                <svg viewBox="0 0 24 24" style="width: 1.15rem; height: 1.15rem; fill: currentcolor; margin-right: 0.4rem; flex-shrink: 0;">
                    <path d="M12,2A10,10 0 0,0 2,12C2,16.42 4.87,20.17 8.84,21.5C9.34,21.58 9.5,21.27 9.5,21C9.5,20.77 9.5,20.14 9.5,19.31C6.73,19.91 6.14,17.97 6.14,17.97C5.68,16.81 5.03,16.5 5.03,16.5C4.12,15.88 5.1,15.9 5.1,15.9C6.1,15.97 6.63,16.93 6.63,16.93C7.5,18.45 8.97,18 9.54,17.76C9.63,17.11 9.89,16.67 10.17,16.42C7.95,16.17 5.62,15.31 5.62,11.5C5.62,10.39 6,9.5 6.65,8.79C6.55,8.54 6.2,7.5 6.75,6.15C6.75,6.15 7.59,5.88 9.5,7.17C10.29,6.95 11.15,6.84 12,6.84C12.85,6.84 13.71,6.95 14.5,7.17C16.41,5.88 17.25,6.15 17.25,6.15C17.8,7.5 17.45,8.54 17.35,8.79C18,9.5 18.38,10.39 18.38,11.5C18.38,15.32 16.04,16.16 13.81,16.41C14.17,16.72 14.5,17.33 14.5,18.26C14.5,19.6 14.5,20.68 14.5,21C14.5,21.27 14.66,21.59 15.17,21.5C19.14,20.16 22,16.42 22,12A10,10 0 0,0 12,2Z" />
                </svg>
                <span>Open repository</span>
            </a>`;
    }
    const actionbtnTitle = isInstalled ? "Uninstall" : "Install";
    const actionbtnClass = isInstalled ? "uninstall-button-container-oV4Yo" : "install-button-container-yfcq5";
    let versionLabel = "";
    let versionStyle = "";
    if (type === "Theme") {
      const cleanThemeVersion = resolvedVersion ? resolvedVersion.trim().replace(/^v/i, "") : "";
      if (cleanThemeVersion) {
        versionLabel = `v${escapeHtml(cleanThemeVersion)}`;
      } else {
        versionStyle = " display: none;";
      }
    } else {
      const cleanPluginVersion = (mod.version || "1.0.0").trim().replace(/^v/i, "") || "1.0.0";
      versionLabel = `v${escapeHtml(cleanPluginVersion)}`;
    }
    const html = TemplateCache.render(marketplace_item_default, {
      name: escapeHtml(mod.name),
      versionLabel,
      versionStyle,
      type,
      description: escapeHtml(mod.description),
      author: escapeHtml(mod.author),
      actionbtnTitle,
      actionbtnClass,
      download: escapeHtml(mod.download),
      logoBlock,
      repoBlock
    });
    const wrapper = document.createElement("div");
    wrapper.innerHTML = html.trim();
    const card = wrapper.querySelector(".marketplace-item-card") || wrapper.firstElementChild;
    const btn = card.querySelector(".modActionBtn");
    if (btn) {
      btn.onclick = async () => {
        const currentTitle = btn.getAttribute("title");
        const willInstall = currentTitle === "Install";
        await onAction(mod, type, willInstall, btn);
      };
    }
    return card;
  }

  // src/marketplace/marketplaceManager.ts
  var REGISTRY_URL = "https://raw.githubusercontent.com/REVENGE977/stremio-enhanced-registry/refs/heads/main/registry.json";
  var currentEnhancedData = {
    plugins: [],
    themes: [],
    activeTheme: null
  };
  var cachedRegistry = null;
  var themeVersionCache = /* @__PURE__ */ new Map();
  var themeVersionInFlight = /* @__PURE__ */ new Map();
  function extractVersionFromThemeMetadata(content) {
    if (!content) return null;
    const cleanedContent = content.replace(/^\uFEFF/, "");
    const blocks = [];
    const jsdocMatch = cleanedContent.match(/\/\*\*([\s\S]*?)\*\//);
    if (jsdocMatch) blocks.push(jsdocMatch[1]);
    const leadingMatch = cleanedContent.trimStart().match(/^\/\*([\s\S]*?)\*\//);
    if (leadingMatch && leadingMatch[1] !== jsdocMatch?.[1]) {
      blocks.push(leadingMatch[1]);
    }
    for (const block of blocks) {
      const versionMatch = block.match(/@version\s+([^\n\r*]+)/i);
      if (versionMatch && versionMatch[1]) {
        const version = versionMatch[1].trim().replace(/^v/i, "");
        if (version) return version;
      }
    }
    return null;
  }
  async function fetchThemeVersionFromDownload(downloadUrl, forceRefresh = false) {
    if (!downloadUrl) return null;
    if (!forceRefresh && themeVersionCache.has(downloadUrl)) {
      return themeVersionCache.get(downloadUrl) ?? null;
    }
    if (!forceRefresh && themeVersionInFlight.has(downloadUrl)) {
      return themeVersionInFlight.get(downloadUrl);
    }
    const promise = (async () => {
      try {
        const res = await fetch(downloadUrl, { cache: "no-store" });
        if (!res.ok) return null;
        const text = await res.text();
        const version = extractVersionFromThemeMetadata(text);
        themeVersionCache.set(downloadUrl, version);
        return version;
      } catch (err) {
        console.warn(`[Enhanced Marketplace] Failed to fetch theme metadata from ${downloadUrl}:`, err);
        return null;
      } finally {
        themeVersionInFlight.delete(downloadUrl);
      }
    })();
    themeVersionInFlight.set(downloadUrl, promise);
    return promise;
  }
  function updateMarketplaceData(data) {
    currentEnhancedData = data;
    syncMarketplaceInstalledState();
  }
  function getFileNameFromUrl(url) {
    try {
      const parsed = new URL(url);
      const parts = parsed.pathname.split("/");
      return parts[parts.length - 1] || "";
    } catch (_) {
      const clean = url.split("?")[0].split("#")[0];
      return clean.substring(clean.lastIndexOf("/") + 1);
    }
  }
  function isPluginInstalled(fileName) {
    const fn = fileName.toLowerCase();
    return (currentEnhancedData.plugins || []).some((p) => (p.fileName || "").toLowerCase() === fn);
  }
  function isThemeInstalled(fileName) {
    const fn = fileName.toLowerCase();
    return (currentEnhancedData.themes || []).some((t) => (t.fileName || "").toLowerCase() === fn);
  }
  async function fetchRegistry() {
    if (cachedRegistry) return cachedRegistry;
    console.log("[Enhanced Marketplace] Fetching registry from:", REGISTRY_URL);
    const response = await fetch(REGISTRY_URL);
    if (!response.ok) {
      throw new Error(`Failed to fetch marketplace registry: HTTP ${response.status}`);
    }
    const text = await response.text();
    const data = JSON.parse(text);
    cachedRegistry = {
      plugins: Array.isArray(data.plugins) ? data.plugins : [],
      themes: Array.isArray(data.themes) ? data.themes : []
    };
    console.log(`[Enhanced Marketplace] Loaded registry with ${cachedRegistry.plugins.length} plugins and ${cachedRegistry.themes.length} themes.`);
    return cachedRegistry;
  }
  function setupSearchBar() {
    const searchInput = document.getElementById("marketplace-search-input");
    const modsList = document.getElementById("mods-list");
    if (!searchInput || !modsList) return;
    searchInput.addEventListener("input", () => {
      const query = searchInput.value.trim().toLowerCase();
      const items = modsList.querySelectorAll(".marketplace-item-card, .addon-container-lC5KN");
      items.forEach((item) => {
        const name = (item.querySelector(".marketplace-title") || item.querySelector(".name-container-qIAg8"))?.textContent?.toLowerCase() || "";
        const desc = item.textContent?.toLowerCase() || "";
        const matches = !query || name.includes(query) || desc.includes(query);
        item.style.display = matches ? "" : "none";
      });
    });
  }
  function syncMarketplaceInstalledState() {
    const modsList = document.getElementById("mods-list");
    if (!modsList) return;
    modsList.querySelectorAll(".modActionBtn").forEach((btn) => {
      const link = btn.getAttribute("data-link") || "";
      const type = btn.getAttribute("data-type");
      if (!link || !type) return;
      const fileName = getFileNameFromUrl(link);
      const installed = type === "Plugin" ? isPluginInstalled(fileName) : isThemeInstalled(fileName);
      const label = btn.querySelector(".label-OnWh2") || btn;
      if (installed) {
        btn.classList.remove("install-button-container-yfcq5");
        btn.classList.add("uninstall-button-container-oV4Yo");
        btn.setAttribute("title", "Uninstall");
        label.textContent = "Uninstall";
      } else {
        btn.classList.remove("uninstall-button-container-oV4Yo");
        btn.classList.add("install-button-container-yfcq5");
        btn.setAttribute("title", "Install");
        label.textContent = "Install";
      }
    });
  }
  async function renderMarketplaceInline(forceReload = false) {
    const container = document.getElementById("enhanced-marketplace-content");
    if (!container) return;
    if (!forceReload && container.getAttribute("data-loaded") === "true") {
      syncMarketplaceInstalledState();
      return;
    }
    if (container.getAttribute("data-loading") === "true") return;
    if (forceReload) {
      themeVersionCache.clear();
    }
    container.setAttribute("data-loading", "true");
    container.removeAttribute("data-loaded");
    container.innerHTML = getMarketplaceTabHtml();
    setupSearchBar();
    const modsList = document.getElementById("mods-list");
    if (!modsList) {
      container.removeAttribute("data-loading");
      return;
    }
    try {
      const registry = await fetchRegistry();
      if (!document.body.contains(modsList)) return;
      modsList.innerHTML = "";
      if ((!registry.plugins || registry.plugins.length === 0) && (!registry.themes || registry.themes.length === 0)) {
        modsList.innerHTML = `
                <div style="padding: 2.5rem; text-align: center; color: rgba(255,255,255,0.7); font-size: 1.05rem;">
                    No plugins or themes found in the community registry.
                </div>
            `;
        container.setAttribute("data-loaded", "true");
        return;
      }
      const handleAction = async (mod, type, willInstall, btn) => {
        const fileName = getFileNameFromUrl(mod.download);
        const label = btn.querySelector(".label-OnWh2") || btn;
        if (willInstall) {
          const prevText = label.textContent;
          label.textContent = "Installing...";
          btn.style.pointerEvents = "none";
          try {
            const res = await fetch(mod.download);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const content = await res.text();
            postEnhancedMessage("installMod", {
              modType: type.toLowerCase(),
              fileName,
              content
            });
            btn.classList.remove("install-button-container-yfcq5");
            btn.classList.add("uninstall-button-container-oV4Yo");
            btn.setAttribute("title", "Uninstall");
            label.textContent = "Uninstall";
          } catch (err) {
            console.error("[Enhanced Marketplace] Install failed:", err);
            alert(`Failed to install ${mod.name}: ${err?.message || err}`);
            label.textContent = prevText;
          } finally {
            btn.style.pointerEvents = "";
          }
        } else {
          const prevText = label.textContent;
          label.textContent = "Uninstalling...";
          btn.style.pointerEvents = "none";
          try {
            postEnhancedMessage("deleteMod", {
              modType: type.toLowerCase(),
              fileName
            });
            btn.classList.remove("uninstall-button-container-oV4Yo");
            btn.classList.add("install-button-container-yfcq5");
            btn.setAttribute("title", "Install");
            label.textContent = "Install";
          } catch (err) {
            console.error("[Enhanced Marketplace] Uninstall failed:", err);
            alert(`Failed to uninstall ${mod.name}: ${err?.message || err}`);
            label.textContent = prevText;
          } finally {
            btn.style.pointerEvents = "";
          }
        }
      };
      for (const plugin of registry.plugins) {
        const fileName = getFileNameFromUrl(plugin.download);
        const installed = isPluginInstalled(fileName);
        const card = createMarketplaceCard(plugin, "Plugin", installed, handleAction);
        modsList.appendChild(card);
      }
      for (const theme of registry.themes) {
        const fileName = getFileNameFromUrl(theme.download);
        const installed = isThemeInstalled(fileName);
        const hasCachedVersion = themeVersionCache.has(theme.download);
        const cachedVersion = hasCachedVersion ? themeVersionCache.get(theme.download) ?? null : null;
        const card = createMarketplaceCard(theme, "Theme", installed, handleAction, cachedVersion);
        modsList.appendChild(card);
        if (!hasCachedVersion && theme.download) {
          fetchThemeVersionFromDownload(theme.download).then((version) => {
            if (!version || !document.body.contains(card)) return;
            const versionEl = card.querySelector(".marketplace-version");
            if (versionEl) {
              versionEl.textContent = `v${version}`;
              versionEl.style.display = "";
            }
          });
        }
      }
      container.setAttribute("data-loaded", "true");
    } catch (err) {
      console.error("[Enhanced Marketplace] Failed to load registry:", err);
      if (!document.body.contains(modsList)) return;
      modsList.innerHTML = `
            <div style="padding: 2.5rem; text-align: center; color: #ff6b6b; font-size: 1rem;">
                Failed to load community marketplace: ${err?.message || err}<br><br>
                <button id="marketplace-retry-btn" style="padding: 0.5rem 1rem; border-radius: 4px; background: rgba(255,255,255,0.1); color: #fff; cursor: pointer; border: none;">
                    Retry
                </button>
            </div>
        `;
      document.getElementById("marketplace-retry-btn")?.addEventListener("click", () => {
        cachedRegistry = null;
        renderMarketplaceInline(true);
      });
    } finally {
      container.removeAttribute("data-loading");
    }
  }

  // src/updates/updateManager.ts
  var currentEnhancedData2 = { plugins: [], themes: [], activeTheme: null };
  var DEFAULT_CLIENT_VERSION = "1.2.2-enhanced.3";
  var CLIENT_RELEASES_URL = "https://github.com/REVENGE977/stremio-linux-shell/releases/latest";
  var CLIENT_VERSION_SOURCES = [
    {
      url: "https://raw.githubusercontent.com/REVENGE977/stremio-linux-shell/refs/heads/main/Cargo.toml",
      releaseUrl: "https://github.com/REVENGE977/stremio-linux-shell/releases/latest"
    },
    {
      url: "https://raw.githubusercontent.com/REVENGE977/stremio-linux-shell/refs/heads/main/VERSION",
      releaseUrl: "https://github.com/REVENGE977/stremio-linux-shell/releases/latest"
    },
    {
      url: "https://raw.githubusercontent.com/REVENGE977/stremio-linux-shell-enhanced/refs/heads/main/Cargo.toml",
      releaseUrl: "https://github.com/REVENGE977/stremio-linux-shell-enhanced/releases/latest"
    },
    {
      url: "https://raw.githubusercontent.com/REVENGE977/stremio-linux-shell-enhanced/refs/heads/main/VERSION",
      releaseUrl: "https://github.com/REVENGE977/stremio-linux-shell-enhanced/releases/latest"
    }
  ];
  var CLIENT_RELEASE_SOURCES = [
    {
      apiUrl: "https://api.github.com/repos/REVENGE977/stremio-linux-shell/releases/latest",
      releaseUrl: "https://github.com/REVENGE977/stremio-linux-shell/releases/latest"
    },
    {
      apiUrl: "https://api.github.com/repos/REVENGE977/stremio-linux-shell-enhanced/releases/latest",
      releaseUrl: "https://github.com/REVENGE977/stremio-linux-shell-enhanced/releases/latest"
    }
  ];
  var latestClientVersionCache = null;
  var clientUpdateCheckInProgress = false;
  var selfUpdateInProgress = false;
  function updateUpdateManagerData(data) {
    currentEnhancedData2 = data;
  }
  function getInstallInfo() {
    return currentEnhancedData2.installInfo || window.__INITIAL_ENHANCED_DATA__?.installInfo || {
      installType: "native",
      canSelfUpdate: false,
      appimagePath: null,
      arch: "x86_64"
    };
  }
  function getCurrentClientVersion() {
    return currentEnhancedData2.clientVersion || window.__INITIAL_ENHANCED_DATA__?.clientVersion || DEFAULT_CLIENT_VERSION;
  }
  function getLatestClientVersion() {
    return latestClientVersionCache;
  }
  function canSelfUpdateAppImage(release) {
    const info = getInstallInfo();
    return Boolean(info.installType === "appimage" && info.canSelfUpdate && release?.appimageDownloadUrl);
  }
  function parseClientVersion(version) {
    const cleaned = version.trim().replace(/^v/i, "");
    const [basePart, ...rest] = cleaned.split(/-enhanced\.?/i);
    const base = (basePart || "").split("-")[0].split(".").map((n) => parseInt(n, 10) || 0);
    let enhanced = [0];
    if (rest.length > 0 && rest[0]) {
      enhanced = rest[0].split(".").map((n) => parseInt(n, 10) || 0);
    } else {
      const dashMatch = cleaned.match(/-(\d+(?:\.\d+)*)$/);
      if (dashMatch && dashMatch[1]) {
        enhanced = dashMatch[1].split(".").map((n) => parseInt(n, 10) || 0);
      }
    }
    return { base, enhanced };
  }
  function isNewerVersion(version1, version2) {
    if (!version1 || !version2) return false;
    const v1 = parseClientVersion(version1);
    const v2 = parseClientVersion(version2);
    const maxBaseLength = Math.max(v1.base.length, v2.base.length);
    for (let i = 0; i < maxBaseLength; i++) {
      const a = v1.base[i] ?? 0;
      const b = v2.base[i] ?? 0;
      if (a > b) return true;
      if (a < b) return false;
    }
    const maxEnhancedLength = Math.max(v1.enhanced.length, v2.enhanced.length);
    for (let i = 0; i < maxEnhancedLength; i++) {
      const a = v1.enhanced[i] ?? 0;
      const b = v2.enhanced[i] ?? 0;
      if (a > b) return true;
      if (a < b) return false;
    }
    return false;
  }
  function extractMetadataFromText(content) {
    const blockMatch = content.match(/\/\*\*([\s\S]*?)\*\//);
    if (!blockMatch) return null;
    const result = {};
    const tagRegex = /@(\w+)\s+([^\n\r]+)/g;
    for (const match of blockMatch[1].matchAll(tagRegex)) {
      const rawKey = match[1];
      const rawValue = match[2];
      const keyLower = rawKey.toLowerCase();
      let key = rawKey;
      if (keyLower === "updateurl") key = "updateUrl";
      else if (keyLower === "name") key = "name";
      else if (keyLower === "description") key = "description";
      else if (keyLower === "version") key = "version";
      else if (keyLower === "author") key = "author";
      if (result[key] === void 0) {
        result[key] = rawValue.trim();
      }
    }
    if (!result.name || !result.version) {
      return null;
    }
    return {
      name: result.name,
      description: result.description || "",
      version: result.version || "1.0.0",
      author: result.author || "Unknown",
      updateUrl: result.updateUrl
    };
  }
  async function getRegistryModVersion(itemFile, type) {
    try {
      const registry = await fetchRegistry();
      const list = type === "plugin" ? registry.plugins : registry.themes;
      const fnLower = itemFile.toLowerCase();
      const baseName = fnLower.replace(/\.plugin\.js$/, "").replace(/\.theme\.css$/, "").replace(/\.js$/, "");
      const found = list.find((m) => {
        const dl = (m.download || "").toLowerCase();
        return dl.endsWith(fnLower) || dl.includes(`/${baseName}.`);
      });
      if (found && found.download) {
        if (type === "theme") {
          const themeVersion = await fetchThemeVersionFromDownload(found.download);
          if (themeVersion) {
            return { version: themeVersion, download: found.download };
          }
          return null;
        }
        if (found.version) {
          return { version: found.version, download: found.download };
        }
      }
    } catch (err) {
      console.warn("[Enhanced Update] Failed to check registry version:", err);
    }
    return null;
  }
  async function checkUpdateData(itemFile, type) {
    const plugins = currentEnhancedData2.plugins && currentEnhancedData2.plugins.length > 0 ? currentEnhancedData2.plugins : window.__INITIAL_ENHANCED_DATA__?.plugins || [];
    const themes = currentEnhancedData2.themes && currentEnhancedData2.themes.length > 0 ? currentEnhancedData2.themes : window.__INITIAL_ENHANCED_DATA__?.themes || [];
    const list = type === "plugin" ? plugins : themes;
    const installed = list.find((i) => (i.fileName || "").toLowerCase() === itemFile.toLowerCase());
    if (!installed) return null;
    let installedVersion = installed.version || "1.0.0";
    let updateUrl = installed.updateUrl || installed.update_url;
    const content = type === "plugin" ? installed.content : installed.css;
    if ((!updateUrl || updateUrl === "none") && content) {
      const parsed = extractMetadataFromText(content);
      if (parsed?.updateUrl && parsed.updateUrl !== "none") {
        updateUrl = parsed.updateUrl;
      }
      if (parsed?.version) {
        installedVersion = parsed.version;
      }
    }
    if (updateUrl && updateUrl !== "none") {
      try {
        console.log(`[Enhanced Update] Checking updateUrl for ${itemFile}: ${updateUrl}`);
        const res = await fetch(updateUrl);
        if (res.ok) {
          const responseText = await res.text();
          const newMeta = extractMetadataFromText(responseText);
          if (newMeta && newMeta.version && isNewerVersion(newMeta.version, installedVersion)) {
            console.log(`[Enhanced Update] Found newer version for ${itemFile}: ${installedVersion} -> ${newMeta.version}`);
            const regInfo = await getRegistryModVersion(itemFile, type);
            return {
              hasUpdate: true,
              newContent: responseText,
              newMetaData: newMeta,
              installedMetaData: installed,
              registryVersion: regInfo?.version || null,
              updateUrl
            };
          }
          const trimmed = responseText.trim();
          if (/^v?\d+(\.\d+)+$/.test(trimmed) && isNewerVersion(trimmed, installedVersion)) {
            console.log(`[Enhanced Update] Found newer version text for ${itemFile}: ${installedVersion} -> ${trimmed}`);
            const regInfo = await getRegistryModVersion(itemFile, type);
            if (regInfo?.download) {
              const dlRes = await fetch(regInfo.download);
              if (dlRes.ok) {
                const newContent = await dlRes.text();
                const newMeta2 = extractMetadataFromText(newContent) || {
                  name: installed.name,
                  version: trimmed,
                  description: installed.description,
                  author: installed.author
                };
                return {
                  hasUpdate: true,
                  newContent,
                  newMetaData: newMeta2,
                  installedMetaData: installed,
                  registryVersion: regInfo.version,
                  updateUrl: regInfo.download
                };
              }
            }
          }
        }
      } catch (err) {
        console.warn(`[Enhanced Update] Error checking updateUrl for ${itemFile}:`, err);
      }
    }
    try {
      const regInfo = await getRegistryModVersion(itemFile, type);
      if (regInfo && isNewerVersion(regInfo.version, installedVersion)) {
        console.log(`[Enhanced Update] Found newer version in registry for ${itemFile}: ${installedVersion} -> ${regInfo.version}`);
        const dlRes = await fetch(regInfo.download);
        if (dlRes.ok) {
          const newContent = await dlRes.text();
          const newMeta = extractMetadataFromText(newContent) || {
            name: installed.name,
            version: regInfo.version,
            description: installed.description,
            author: installed.author
          };
          return {
            hasUpdate: true,
            newContent,
            newMetaData: newMeta,
            installedMetaData: installed,
            registryVersion: regInfo.version,
            updateUrl: regInfo.download
          };
        }
      }
    } catch (err) {
      console.warn(`[Enhanced Update] Error checking registry for ${itemFile}:`, err);
    }
    return { hasUpdate: false, installedMetaData: installed };
  }
  var inFlightChecks = /* @__PURE__ */ new Set();
  var UPDATE_CHECK_COOLDOWN_MS = 5 * 60 * 1e3;
  var itemUpdateCache = /* @__PURE__ */ new Map();
  var lastAutoUpdateCheckAt = 0;
  var autoUpdateCheckInFlight = false;
  function bindItemUpdateButton(updateButton, itemFile, type, updateData) {
    if (!updateData || !updateData.hasUpdate || !updateData.newContent || !updateData.newMetaData) {
      updateButton.style.display = "none";
      return false;
    }
    updateButton.style.display = "inline-flex";
    updateButton.setAttribute("title", `Update available: v${updateData.newMetaData.version}`);
    const label = updateButton.querySelector(".label-OnWh2") || updateButton;
    label.textContent = `Update (v${updateData.newMetaData.version})`;
    updateButton.onclick = async (e) => {
      e.stopPropagation();
      if (type === "plugin" && updateData.registryVersion !== updateData.newMetaData.version) {
        const result = await modalManager.showAlert(
          "warning",
          "Confirm Update",
          `This update for ${updateData.installedMetaData?.name || itemFile} (v${updateData.newMetaData.version}) isn't submitted to the registry (Community Marketplace) yet, and thus has not been confirmed safe.

Are you sure you want to update? It's recommended to read the source code of the update before updating.`,
          ["Yes", "No", "View Source Code"]
        );
        if (result === 0) {
          await applyUpdate(type, itemFile, updateData.newContent, updateData.newMetaData);
        } else if (result === 2 && updateData.updateUrl) {
          try {
            window.open(updateData.updateUrl, "_blank");
          } catch (_) {
          }
        }
      } else {
        await applyUpdate(type, itemFile, updateData.newContent, updateData.newMetaData);
      }
    };
    return true;
  }
  async function checkForItemUpdatesUI(itemFile, type, force = false) {
    const updateButton = document.getElementById(`${itemFile}-update`);
    if (!updateButton) return false;
    const cacheKey = `${type}:${itemFile}`;
    const cached = !force ? itemUpdateCache.get(cacheKey) : void 0;
    if (cached && Date.now() - cached.checkedAt < UPDATE_CHECK_COOLDOWN_MS) {
      return bindItemUpdateButton(updateButton, itemFile, type, cached.result);
    }
    if (inFlightChecks.has(itemFile)) return false;
    inFlightChecks.add(itemFile);
    try {
      const updateData = await checkUpdateData(itemFile, type);
      itemUpdateCache.set(cacheKey, { checkedAt: Date.now(), result: updateData });
      return bindItemUpdateButton(updateButton, itemFile, type, updateData);
    } catch (err) {
      console.error(`[Enhanced Update] Error updating UI for ${itemFile}:`, err);
      return false;
    } finally {
      inFlightChecks.delete(itemFile);
    }
  }
  async function applyUpdate(type, itemFile, newContent, newMetaData) {
    const updateButton = document.getElementById(`${itemFile}-update`);
    const label = updateButton?.querySelector(".label-OnWh2") || updateButton;
    if (label) label.textContent = "Updating...";
    if (updateButton) updateButton.style.pointerEvents = "none";
    try {
      itemUpdateCache.delete(`${type}:${itemFile}`);
      postEnhancedMessage("installMod", {
        modType: type,
        fileName: itemFile,
        content: newContent
      });
      if (updateButton) {
        updateButton.style.display = "none";
        updateButton.style.pointerEvents = "";
      }
      const card = document.querySelector(`[name="${itemFile}-box"]`);
      if (card) {
        const versionEl = card.querySelector(".version-container-zdPyN");
        if (versionEl && newMetaData.version) {
          versionEl.textContent = newMetaData.version;
          versionEl.setAttribute("title", newMetaData.version);
        }
      }
      if (type === "theme") {
        const currentActive = currentEnhancedData2.activeTheme ? currentEnhancedData2.activeTheme.toLowerCase() : null;
        if (currentActive === itemFile.toLowerCase()) {
          window.StremioEnhancedAPI?.applyTheme(itemFile);
        }
      }
      modalManager.showToast(
        "update-success",
        "Update Successful",
        `Updated ${newMetaData.name || itemFile} to v${newMetaData.version || ""}${type === "plugin" ? ". Reload may be required for some plugin changes." : ""}`,
        "success"
      );
    } catch (err) {
      console.error(`[Enhanced Update] Failed to apply update for ${itemFile}:`, err);
      if (label) label.textContent = "Update";
      if (updateButton) updateButton.style.pointerEvents = "";
      alert(`Failed to update ${itemFile}: ${err?.message || err}`);
    }
  }
  async function checkForAllUpdates(isManual = false) {
    const now = Date.now();
    if (!isManual) {
      if (autoUpdateCheckInFlight || now - lastAutoUpdateCheckAt < UPDATE_CHECK_COOLDOWN_MS) {
        return;
      }
      autoUpdateCheckInFlight = true;
      lastAutoUpdateCheckAt = now;
    }
    if (isManual) {
      modalManager.showToast(
        "check-updates-progress",
        "Checking for Updates",
        "Checking for plugin and theme updates...",
        "info"
      );
    }
    const checkBtn = document.getElementById("checkforupdatesBtn");
    if (checkBtn) {
      checkBtn.style.pointerEvents = "none";
      checkBtn.textContent = "Checking...";
    }
    let updateCount = 0;
    try {
      const plugins = currentEnhancedData2.plugins && currentEnhancedData2.plugins.length > 0 ? currentEnhancedData2.plugins : window.__INITIAL_ENHANCED_DATA__?.plugins || [];
      for (const p of plugins) {
        const hasUp = await checkForItemUpdatesUI(p.fileName, "plugin", isManual);
        if (hasUp) updateCount++;
      }
      const themes = currentEnhancedData2.themes && currentEnhancedData2.themes.length > 0 ? currentEnhancedData2.themes : window.__INITIAL_ENHANCED_DATA__?.themes || [];
      for (const t of themes) {
        const hasUp = await checkForItemUpdatesUI(t.fileName, "theme", isManual);
        if (hasUp) updateCount++;
      }
      if (isManual) {
        if (updateCount > 0) {
          modalManager.showToast(
            "check-updates-result",
            "Updates Available",
            `Found ${updateCount} update(s). Look for the yellow Update buttons.`,
            "success"
          );
        } else {
          modalManager.showToast(
            "check-updates-result",
            "Up to Date",
            "All installed plugins and themes are up to date.",
            "info"
          );
        }
      }
    } finally {
      if (!isManual) {
        autoUpdateCheckInFlight = false;
      }
      if (checkBtn) {
        checkBtn.style.pointerEvents = "";
        checkBtn.textContent = "Check for Updates";
      }
    }
  }
  function extractVersionToken(raw) {
    if (!raw) return null;
    const match = raw.trim().match(/\bv?(\d+\.\d+(?:\.\d+)?(?:-[a-zA-Z0-9._-]+)?)\b/i);
    return match && match[1] ? match[1] : null;
  }
  function extractClientVersionFromRemote(content) {
    const trimmed = content.trim();
    if (!trimmed) return null;
    const pkgSectionMatch = trimmed.match(/\[package\]([\s\S]*?)(?:\r?\n\s*\[|$)/);
    if (pkgSectionMatch) {
      const verMatch = pkgSectionMatch[1].match(/^\s*version\s*=\s*"([^"]+)"/m);
      if (verMatch && verMatch[1]) {
        return verMatch[1].trim().replace(/^v/i, "");
      }
    }
    if (trimmed.startsWith("{")) {
      try {
        const parsed = JSON.parse(trimmed);
        const fromVersion = extractVersionToken(typeof parsed.version === "string" ? parsed.version : null);
        if (fromVersion) return fromVersion;
        const fromReleaseName = extractVersionToken(typeof parsed.name === "string" ? parsed.name : null);
        if (fromReleaseName) return fromReleaseName;
        const fromTagName = extractVersionToken(typeof parsed.tag_name === "string" ? parsed.tag_name : null);
        if (fromTagName) return fromTagName;
      } catch (_) {
      }
    }
    for (const line of trimmed.split(/\r?\n/)) {
      const l = line.trim();
      if (!l || l.startsWith("#")) continue;
      if (/^v?\d+\.\d+(?:\.\d+)?(?:-[a-zA-Z0-9._-]+)?$/.test(l)) {
        return l.replace(/^v/i, "");
      }
    }
    return null;
  }
  function selectAppImageAsset(assets, arch) {
    if (!Array.isArray(assets)) return null;
    const isArm = arch.includes("aarch64") || arch.includes("arm64");
    const archTokens = isArm ? ["aarch64", "arm64"] : ["x86_64", "amd64"];
    const currentIsDevel = /-devel\b/i.test(getCurrentClientVersion());
    const candidates = assets.filter((asset) => {
      const name = String(asset?.name || "");
      const url = String(asset?.browser_download_url || "");
      if (!name.toLowerCase().endsWith(".appimage") || !url) return false;
      if (!currentIsDevel && /-devel-/i.test(name)) return false;
      return true;
    });
    const archMatched = candidates.find((asset) => {
      const lower = String(asset.name || "").toLowerCase();
      return archTokens.some((token) => lower.includes(token));
    });
    const chosen = archMatched || (candidates.length === 1 && !isArm ? candidates[0] : null);
    if (!chosen) return null;
    return {
      url: String(chosen.browser_download_url),
      name: String(chosen.name),
      size: typeof chosen.size === "number" ? chosen.size : void 0
    };
  }
  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
    if (bytes >= 1048576) return `${(bytes / 1048576).toFixed(1)} MiB`;
    if (bytes >= 1024) return `${(bytes / 1024).toFixed(0)} KiB`;
    return `${bytes} B`;
  }
  function formatInlineMarkdown(escapedLine) {
    return escapedLine.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_m, text, url) => {
      return `<a href="${url}" target="_blank" rel="noopener noreferrer" style="color:#a78bfa;text-decoration:underline;">${text}</a>`;
    }).replace(/`([^`]+)`/g, '<code style="background:rgba(255,255,255,0.1);padding:1px 5px;border-radius:4px;font-size:0.86em;">$1</code>').replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  }
  function renderPatchNotesMarkdown(markdown) {
    if (!markdown || !markdown.trim()) {
      return '<div style="color:rgba(255,255,255,0.55);font-style:italic;">No release notes provided for this release.</div>';
    }
    const lines = escapeHtml(markdown).split(/\r?\n/);
    const out = [];
    let inList = false;
    const closeList = () => {
      if (inList) {
        out.push("</ul>");
        inList = false;
      }
    };
    for (const raw of lines) {
      const trimmed = raw.trim();
      if (!trimmed) {
        closeList();
        continue;
      }
      if (/^---+$/.test(trimmed)) {
        closeList();
        out.push('<hr style="border:none;border-top:1px solid rgba(255,255,255,0.12);margin:10px 0;">');
        continue;
      }
      const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
      if (headingMatch) {
        closeList();
        const level = headingMatch[1].length;
        const size = level === 1 ? "1.08rem" : level === 2 ? "0.98rem" : "0.9rem";
        out.push(`<div style="font-weight:700;font-size:${size};color:#fff;margin:10px 0 4px;">${formatInlineMarkdown(headingMatch[2])}</div>`);
        continue;
      }
      const bulletMatch = trimmed.match(/^[-*+]\s+(.+)$/);
      if (bulletMatch) {
        if (!inList) {
          out.push('<ul style="margin:4px 0 8px 18px;padding:0;list-style:disc;">');
          inList = true;
        }
        out.push(`<li style="margin:3px 0;color:#e4e4e7;">${formatInlineMarkdown(bulletMatch[1])}</li>`);
        continue;
      }
      closeList();
      out.push(`<p style="margin:4px 0;color:#d4d4d8;">${formatInlineMarkdown(trimmed)}</p>`);
    }
    closeList();
    return out.join("");
  }
  async function fetchLatestClientVersion(currentVersion) {
    let bestCandidate = null;
    let releaseCandidate = null;
    const compareAgainst = currentVersion || getCurrentClientVersion();
    const arch = getInstallInfo().arch || "x86_64";
    for (const source of CLIENT_RELEASE_SOURCES) {
      try {
        const res = await fetch(source.apiUrl, { cache: "no-store" });
        if (!res.ok) continue;
        const data = await res.json();
        if (!data || data.draft) continue;
        const version = extractVersionToken(typeof data.name === "string" ? data.name : null) || extractVersionToken(typeof data.tag_name === "string" ? data.tag_name : null);
        if (version) {
          const releaseUrl = typeof data.html_url === "string" && data.html_url.trim() ? data.html_url.trim() : source.releaseUrl;
          const asset = selectAppImageAsset(data.assets, arch);
          releaseCandidate = {
            version,
            releaseUrl,
            tagName: typeof data.tag_name === "string" ? data.tag_name : void 0,
            releaseName: typeof data.name === "string" ? data.name : void 0,
            publishedAt: typeof data.published_at === "string" ? data.published_at : void 0,
            body: typeof data.body === "string" ? data.body : void 0,
            appimageDownloadUrl: asset?.url,
            appimageAssetName: asset?.name,
            appimageSize: asset?.size
          };
          bestCandidate = releaseCandidate;
          break;
        }
      } catch (err) {
        console.warn(`[Enhanced Client Update] Failed to fetch latest release from ${source.apiUrl}:`, err);
      }
    }
    for (const source of CLIENT_VERSION_SOURCES) {
      try {
        const res = await fetch(source.url, { cache: "no-store" });
        if (!res.ok) continue;
        const text = await res.text();
        const version = extractClientVersionFromRemote(text);
        if (version) {
          if (!bestCandidate || isNewerVersion(version, bestCandidate.version)) {
            bestCandidate = {
              version,
              releaseUrl: releaseCandidate?.releaseUrl || source.releaseUrl,
              tagName: releaseCandidate?.tagName,
              releaseName: releaseCandidate?.releaseName,
              publishedAt: releaseCandidate?.publishedAt,
              body: releaseCandidate?.body
            };
          }
          if (isNewerVersion(version, compareAgainst)) {
            latestClientVersionCache = bestCandidate;
            return latestClientVersionCache;
          }
          break;
        }
      } catch (err) {
        console.warn(`[Enhanced Client Update] Failed to fetch ${source.url}:`, err);
      }
    }
    if (bestCandidate) {
      latestClientVersionCache = bestCandidate;
    }
    return bestCandidate;
  }
  async function startAppImageSelfUpdate(release) {
    if (selfUpdateInProgress) return;
    if (!release.appimageDownloadUrl) {
      try {
        window.open(release.releaseUrl, "_blank");
      } catch (_) {
      }
      return;
    }
    selfUpdateInProgress = true;
    const reqId = "appupd_" + Math.random().toString(36).substring(2, 9);
    const modal = modalManager.openProgressModal(
      reqId,
      `Updating to v${release.version}`,
      `Preparing download (${release.appimageAssetName || "AppImage"})...`
    );
    const prevHandler = window.__receiveAppImageUpdateProgress;
    const cleanup = () => {
      selfUpdateInProgress = false;
      if (prevHandler) {
        window.__receiveAppImageUpdateProgress = prevHandler;
      } else {
        delete window.__receiveAppImageUpdateProgress;
      }
    };
    window.__receiveAppImageUpdateProgress = function(id, evt) {
      if (id !== reqId) {
        if (typeof prevHandler === "function") prevHandler(id, evt);
        return;
      }
      const total = evt.totalBytes || release.appimageSize || 0;
      const detail = total > 0 ? `${evt.percent}% (${formatBytes(evt.downloadedBytes)} / ${formatBytes(total)})` : evt.downloadedBytes > 0 ? `${formatBytes(evt.downloadedBytes)} downloaded` : `${evt.percent}%`;
      modal.update(evt.percent, evt.message, detail);
      if (evt.phase === "ready") {
        cleanup();
        modal.setButtons([
          {
            label: "Restart Now",
            primary: true,
            onClick: () => {
              modal.close();
              postEnhancedMessage("restartApp");
            }
          },
          {
            label: "Restart Later",
            onClick: () => modal.close()
          }
        ]);
      } else if (evt.phase === "error") {
        cleanup();
        modal.update(0, `Update failed: ${evt.error || evt.message}`, "You can download the update manually from GitHub Releases.");
        modal.setButtons([
          {
            label: "Open Release Page",
            primary: true,
            onClick: () => {
              modal.close();
              try {
                window.open(release.releaseUrl, "_blank");
              } catch (_) {
              }
            }
          },
          {
            label: "Close",
            onClick: () => modal.close()
          }
        ]);
      }
    };
    postEnhancedMessage("selfUpdateAppImage", {
      id: reqId,
      downloadUrl: release.appimageDownloadUrl,
      expectedVersion: release.version
    });
  }
  async function showPatchNotesModal(release) {
    const target = release || getLatestClientVersion() || await fetchLatestClientVersion();
    if (!target) {
      modalManager.showToast("patch-notes-err", "Release Notes Unavailable", "Could not fetch release notes from GitHub.", "fail");
      return;
    }
    const currentVersion = getCurrentClientVersion();
    const hasUpdate = isNewerVersion(target.version, currentVersion);
    const selfUpdateReady = hasUpdate && canSelfUpdateAppImage(target);
    const dateLine = target.publishedAt ? `Published ${new Date(target.publishedAt).toLocaleDateString()}` : "";
    const html = `
        <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-bottom:12px;">
            <span style="padding:3px 9px;border-radius:999px;background:rgba(123,91,245,0.28);color:#dcd4ff;font-weight:700;font-size:0.82rem;">v${escapeHtml(target.version)}</span>
            ${dateLine ? `<span style="font-size:0.82rem;color:rgba(255,255,255,0.6);">${escapeHtml(dateLine)}</span>` : ""}
        </div>
        <div style="padding:12px 14px;border-radius:8px;background:rgba(0,0,0,0.28);border:1px solid rgba(255,255,255,0.08);">
            ${renderPatchNotesMarkdown(target.body)}
        </div>
    `;
    const buttons = selfUpdateReady ? ["Download & Install Update", "Open Release Page", "Close"] : ["Open Release Page", "Close"];
    const choice = await modalManager.showRichAlert(
      "info",
      target.releaseName || `Release Notes (v${target.version})`,
      html,
      buttons
    );
    if (selfUpdateReady) {
      if (choice === 0) await startAppImageSelfUpdate(target);
      else if (choice === 1) try {
        window.open(target.releaseUrl, "_blank");
      } catch (_) {
      }
    } else if (choice === 0) {
      try {
        window.open(target.releaseUrl, "_blank");
      } catch (_) {
      }
    }
  }
  async function checkClientUpdate(isManual = false) {
    if (clientUpdateCheckInProgress) return false;
    clientUpdateCheckInProgress = true;
    const checkBtn = document.getElementById("checkclientupdatesBtn");
    if (checkBtn) {
      checkBtn.style.pointerEvents = "none";
      checkBtn.textContent = "Checking...";
    }
    try {
      const currentVersion = getCurrentClientVersion();
      const skippedVersion = currentEnhancedData2.skippedClientVersion ?? window.__INITIAL_ENHANCED_DATA__?.skippedClientVersion ?? null;
      const remote = await fetchLatestClientVersion(currentVersion);
      if (!remote) {
        if (isManual) {
          modalManager.showToast(
            "client-update-error",
            "Update Check Failed",
            "Could not fetch the latest client version from GitHub.",
            "fail"
          );
        }
        return false;
      }
      const hasUpdate = isNewerVersion(remote.version, currentVersion);
      if (!hasUpdate) {
        if (isManual) {
          modalManager.showToast(
            "client-up-to-date",
            "Client Up to Date",
            `You are running the latest version (v${currentVersion}).`,
            "info"
          );
        }
        return false;
      }
      if (!isManual && skippedVersion === remote.version) {
        console.log(`[Enhanced Client Update] Skipping v${remote.version} (marked as skipped by user).`);
        return true;
      }
      const curParsed = parseClientVersion(currentVersion);
      const remParsed = parseClientVersion(remote.version);
      const curBaseStr = curParsed.base.join(".");
      const remBaseStr = remParsed.base.join(".");
      const curEnhNum = curParsed.enhanced.length > 0 ? curParsed.enhanced.join(".") : "0";
      const remEnhNum = remParsed.enhanced.length > 0 ? remParsed.enhanced.join(".") : "0";
      const info = getInstallInfo();
      const selfUpdateReady = canSelfUpdateAppImage(remote);
      const installHint = selfUpdateReady ? `Running as AppImage (${escapeHtml(remote.appimageAssetName || "ready")}). One-click update will download and replace the AppImage automatically.` : info.installType === "flatpak" ? "Running as Flatpak. Update automatically via GNOME Software / KDE Discover or <code>flatpak update</code>, or grab the release below." : "Install or update from the GitHub Releases page (or your distro/AUR package).";
      const detailsHtml = `
            <div style="margin-bottom:10px;color:#e4e4e7;">A new version of <strong>Stremio Linux Shell Enhanced</strong> is available!</div>
            <div style="display:grid;grid-template-columns:auto 1fr;gap:4px 12px;font-size:0.88rem;padding:10px 12px;border-radius:8px;background:rgba(255,255,255,0.05);margin-bottom:12px;">
                <div style="color:rgba(255,255,255,0.6);">Installed:</div>
                <div>v${escapeHtml(currentVersion)} (Base ${escapeHtml(curBaseStr)}, Enhanced #${escapeHtml(curEnhNum)})</div>
                <div style="color:rgba(255,255,255,0.6);">Latest:</div>
                <div style="color:#a78bfa;font-weight:700;">v${escapeHtml(remote.version)} (Base ${escapeHtml(remBaseStr)}, Enhanced #${escapeHtml(remEnhNum)})</div>
            </div>
            <div style="font-size:0.84rem;color:rgba(255,255,255,0.7);margin-bottom:12px;">${installHint}</div>
            ${remote.body ? `
                <div style="font-size:0.82rem;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:rgba(255,255,255,0.58);margin-bottom:6px;">What's New</div>
                <div style="padding:10px 12px;border-radius:8px;background:rgba(0,0,0,0.28);border:1px solid rgba(255,255,255,0.08);">
                    ${renderPatchNotesMarkdown(remote.body)}
                </div>
            ` : ""}
        `;
      const buttons = selfUpdateReady ? ["Download & Install Update", "Open Release Page", "Skip This Version", "Later"] : ["Download / Open Release Page", "Skip This Version", "Later"];
      const choice = await modalManager.showRichAlert(
        "info",
        "Client Update Available",
        detailsHtml,
        buttons
      );
      if (selfUpdateReady) {
        if (choice === 0) {
          await startAppImageSelfUpdate(remote);
        } else if (choice === 1) {
          try {
            window.open(remote.releaseUrl, "_blank");
          } catch (_) {
          }
        } else if (choice === 2) {
          currentEnhancedData2.skippedClientVersion = remote.version;
          postEnhancedMessage("skipClientVersion", { version: remote.version });
          modalManager.showToast(
            "client-update-skipped",
            "Version Skipped",
            `Skipped client update v${remote.version}.`,
            "info"
          );
        }
      } else {
        if (choice === 0) {
          try {
            window.open(remote.releaseUrl, "_blank");
          } catch (_) {
          }
        } else if (choice === 1) {
          currentEnhancedData2.skippedClientVersion = remote.version;
          postEnhancedMessage("skipClientVersion", { version: remote.version });
          modalManager.showToast(
            "client-update-skipped",
            "Version Skipped",
            `Skipped client update v${remote.version}.`,
            "info"
          );
        }
      }
      return true;
    } catch (err) {
      console.error("[Enhanced Client Update] Error checking for client updates:", err);
      if (isManual) {
        modalManager.showToast(
          "client-update-error",
          "Update Check Failed",
          "An unexpected error occurred while checking for client updates.",
          "fail"
        );
      }
      return false;
    } finally {
      clientUpdateCheckInProgress = false;
      if (checkBtn) {
        checkBtn.style.pointerEvents = "";
        checkBtn.textContent = "Check for Client Updates";
      }
    }
  }

  // src/themes/themeManager.ts
  var headMutationObserver = null;
  var currentEnhancedData3 = { plugins: [], themes: [], activeTheme: null };
  function updateThemeManagerData(data) {
    currentEnhancedData3 = data;
  }
  function applyThemeCSS(fileName) {
    let activeStyle = document.getElementById("activeTheme");
    if (fileName === "Default" || !fileName) {
      if (headMutationObserver) {
        headMutationObserver.disconnect();
        headMutationObserver = null;
      }
      if (activeStyle) activeStyle.remove();
      try {
        localStorage.setItem("currentTheme", "Default");
      } catch (_) {
      }
      return;
    }
    const targetName = fileName.toLowerCase();
    const themesList = currentEnhancedData3.themes && currentEnhancedData3.themes.length > 0 ? currentEnhancedData3.themes : window.__INITIAL_ENHANCED_DATA__?.themes || [];
    const foundTheme = themesList.find((t) => (t.fileName || "").toLowerCase() === targetName);
    if (!foundTheme || !foundTheme.css) {
      console.warn("[Enhanced] Theme CSS not found for:", fileName);
      return;
    }
    try {
      localStorage.setItem("currentTheme", foundTheme.fileName);
    } catch (_) {
    }
    if (!activeStyle) {
      activeStyle = document.createElement("style");
      activeStyle.id = "activeTheme";
    }
    if (activeStyle.textContent !== foundTheme.css) {
      activeStyle.textContent = foundTheme.css;
    }
    attachThemeToHead(activeStyle);
  }
  function attachThemeToHead(styleEl) {
    const activeStyle = styleEl || document.getElementById("activeTheme");
    if (!activeStyle) return;
    if (document.head) {
      if (activeStyle.parentElement !== document.head || document.head.lastElementChild !== activeStyle) {
        document.head.appendChild(activeStyle);
      }
      setupHeadObserver();
    } else if (document.documentElement) {
      if (activeStyle.parentElement !== document.documentElement) {
        document.documentElement.appendChild(activeStyle);
      }
      setupDocObserver();
    }
  }
  function setupDocObserver() {
    if (window.__enhancedDocObserver) return;
    window.__enhancedDocObserver = new MutationObserver(() => {
      if (document.head) {
        window.__enhancedDocObserver.disconnect();
        window.__enhancedDocObserver = null;
        attachThemeToHead();
      }
    });
    window.__enhancedDocObserver.observe(document.documentElement, { childList: true });
  }
  function setupHeadObserver() {
    if (headMutationObserver) return;
    if (!document.head) return;
    headMutationObserver = new MutationObserver(() => {
      const activeStyle = document.getElementById("activeTheme");
      if (!activeStyle) return;
      if (document.head.lastElementChild !== activeStyle) {
        headMutationObserver?.disconnect();
        document.head.appendChild(activeStyle);
        headMutationObserver?.observe(document.head, { childList: true });
      }
    });
    headMutationObserver.observe(document.head, { childList: true });
  }
  function ensureActiveTheme() {
    if (!currentEnhancedData3.activeTheme || currentEnhancedData3.activeTheme === "Default") return;
    applyThemeCSS(currentEnhancedData3.activeTheme);
  }
  function applyThemeUI(fileName) {
    currentEnhancedData3.activeTheme = fileName === "Default" ? null : fileName;
    const listContainer = document.getElementById("enhanced-themes-list");
    if (listContainer) {
      const currentActive = currentEnhancedData3.activeTheme ? currentEnhancedData3.activeTheme.toLowerCase() : null;
      listContainer.querySelectorAll(".theme-apply-btn").forEach((btn) => {
        const targetTheme = (btn.getAttribute("data-theme") || "").toLowerCase();
        const isThisApplied = !currentActive && targetTheme === "default" || currentActive && targetTheme === currentActive;
        const nextClass = isThisApplied ? "uninstall-button-container-oV4Yo disabled button-container-zVLH6 theme-apply-btn" : "install-button-container-yfcq5 button-container-zVLH6 theme-apply-btn";
        const nextLabel = isThisApplied ? "Applied" : "Apply";
        if (btn.className !== nextClass) {
          btn.className = nextClass;
        }
        const lbl = btn.querySelector(".label-OnWh2");
        if (lbl && lbl.textContent !== nextLabel) {
          lbl.textContent = nextLabel;
        }
      });
    }
    applyThemeCSS(fileName);
    try {
      localStorage.setItem("currentTheme", fileName);
    } catch (_) {
    }
  }
  function renderThemesList(onApplyTheme) {
    const listContainer = document.getElementById("enhanced-themes-list");
    if (!listContainer) return;
    const currentActive = currentEnhancedData3.activeTheme ? currentEnhancedData3.activeTheme.toLowerCase() : null;
    const existingBtns = listContainer.querySelectorAll(".theme-apply-btn");
    const expectedCount = (currentEnhancedData3.themes ? currentEnhancedData3.themes.length : 0) + 1;
    if (existingBtns.length > 0 && existingBtns.length === expectedCount) {
      currentEnhancedData3.themes?.forEach((theme) => {
        const card = listContainer.querySelector(`[name="${theme.fileName}-box"]`);
        if (card) {
          const versionEl = card.querySelector(".version-container-zdPyN");
          if (versionEl && theme.version) {
            versionEl.textContent = theme.version;
            versionEl.setAttribute("title", theme.version);
          }
        }
        checkForItemUpdatesUI(theme.fileName, "theme");
      });
      existingBtns.forEach((btn) => {
        const targetTheme = (btn.getAttribute("data-theme") || "").toLowerCase();
        const isThisApplied = !currentActive && targetTheme === "default" || currentActive && targetTheme === currentActive;
        const nextClass = isThisApplied ? "uninstall-button-container-oV4Yo disabled button-container-zVLH6 theme-apply-btn" : "install-button-container-yfcq5 button-container-zVLH6 theme-apply-btn";
        const nextLabel = isThisApplied ? "Applied" : "Apply";
        if (btn.className !== nextClass) {
          btn.className = nextClass;
        }
        const lbl = btn.querySelector(".label-OnWh2");
        if (lbl && lbl.textContent !== nextLabel) {
          lbl.textContent = nextLabel;
        }
      });
      return;
    }
    listContainer.innerHTML = "";
    const isDefaultActive = !currentActive || currentActive === "default";
    listContainer.appendChild(createThemeCard("Default", {
      name: "Default",
      version: "Built-in",
      author: "Stremio",
      description: "Default Stremio theme"
    }, isDefaultActive, onApplyTheme));
    if (currentEnhancedData3.themes && currentEnhancedData3.themes.length > 0) {
      currentEnhancedData3.themes.forEach((theme) => {
        const isApplied = currentActive === (theme.fileName || "").toLowerCase();
        listContainer.appendChild(createThemeCard(theme.fileName, theme, isApplied, onApplyTheme));
        checkForItemUpdatesUI(theme.fileName, "theme");
      });
    }
  }

  // src/components/plugin-item/plugin-item.html
  var plugin_item_default = '<div name="{{ fileName }}-box" tabindex="0" class="addon-whmdO animation-fade-in addon-container-lC5KN button-container-zVLH6" style="width: 100%; height: 100%; box-sizing: border-box; margin: 0; display: flex; flex-direction: column; justify-content: space-between; gap: 1rem; padding: 1.15rem 1.25rem; border-radius: 0.5rem; background-color: rgba(255, 255, 255, 0.04); border: 1px solid rgba(255, 255, 255, 0.08); transition: border-color 0.2s;">\n    <div class="info-container-AdMB6" style="flex: 1; min-width: 0; width: 100%; box-sizing: border-box;">\n        <div class="name-container-qIAg8" title="{{ name }}" style="font-size: 1.15rem; font-weight: 700; color: #fff; margin-bottom: 0.2rem; word-break: break-word;">{{ name }}</div>\n        <div class="version-container-zdPyN" title="{{ version }}" style="font-size: 0.8rem; color: rgba(255, 255, 255, 0.5); margin-bottom: 0.4rem;">{{ version }}</div>\n        <div class="description-container-v7Jhe" style="font-size: 0.85rem; color: rgba(255, 255, 255, 0.7); line-height: 1.4; word-break: break-word;">\n            {{ descriptionBlock }}\n            {{ authorBlock }}\n        </div>\n    </div>\n    <div class="buttons-container-g0xXr" style="width: 100%; margin-top: auto; padding-top: 0.75rem; border-top: 1px solid rgba(255, 255, 255, 0.07); box-sizing: border-box;">\n        <div class="action-buttons-container-xMVmz" style="display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: 0.65rem;">\n            <div tabindex="-1" class="install-button-container-yfcq5 button-container-zVLH6 plugin-update-btn" style="background-color: #f5bf42; color: #16152b; display: none; cursor: pointer; user-select: none; padding: 0.5rem 1.1rem; border-radius: 0.35rem; font-weight: 700;" id="{{ fileName }}-update" title="Update available">\n                <div class="label-OnWh2" style="color: #16152b; font-weight: bold;">Update</div>\n            </div>\n\n            <div tabindex="-1" id="{{ fileName }}-settings" title="Plugin settings" class="nav-tab-button-tW6qT nav-tab-button-container-dYhs0 button-container-zVLH6 plugin-settings-btn" style="display: {{ settingsDisplay }}; cursor: pointer; align-items: center; justify-content: center; width: 2.2rem; height: 2.2rem; border-radius: 50%; background-color: rgba(255, 255, 255, 0.08); transition: background-color 0.2s;">\n                <svg class="icon-TzPrK" style="width: 1.15rem; height: 1.15rem; fill: currentcolor;" viewBox="0 0 512 512">\n                    <path d="M464 250c0-2.7-1-5-3-7l-6-3-26-4-3-2-2-3-1-9v-4l2-2 23-13 5-5v-8l-4-11c-.7-2-2.3-3.7-5-5-2-1.3-4.3-1.7-7-.7l-25 5-4-1-2-2-5-8c-.6-1.1-.8-2.4-.6-3.7.2-1.3.7-2.4 1.6-3.3l17-19 2-7c.7-2.7 0-5-2-7l-7-9c-1.6-2.1-4-3.5-6.6-3.9-2.6-.4-5.3.3-7.4 1.9l-22 13c-.9.9-2.2 1.4-3.5 1.4s-2.6-.5-3.5-1.4l-7-7-2-2v-4l9-24c1.1-2.3 1.3-4.9.6-7.3-.8-2.4-2.4-4.4-4.6-5.7l-10-6c-2-2-4.3-2.3-7-1-2.7.7-5 2-7 4l-16 20-2 2h-4l-9-4-3-2-1-3v-26c.7-2.7 0-5-2-7-1.3-2.7-3.3-4-6-4l-12-2c-2-.7-4.3-.4-7 1l-4 6-9 25-2 3h-13c-1.3.7-2.3.4-3-1l-2-2-9-25c0-2-1.3-4-4-6l-7-1-12 2c-2.7 0-4.7 1.3-6 4-2 2-2.7 4.3-2 7v26l-1 3-3 2-9 4c-2.7.7-4.7 0-6-2l-17-20c-.7-2-2.7-3.3-6-4-2-.7-4.3-.3-7 1l-10 6-5 5v8l10 24v3c0 2-.7 3-2 3l-7 6c-.4.5-.9 1-1.5 1.3-.6.3-1.2.6-1.8.7-.7.1-1.3.1-2-.1-.6-.2-1.2-.5-1.7-.8l-22-14-7-1-7 3-7 9c-1.8 1.9-2.9 4.4-2.9 7s1 5.1 2.9 7l18 20 1 3-1 3-5 9-2 2h-4l-25-4c-2.4-.7-4.9-.4-7.2.7s-3.9 3.1-4.8 5.3l-4 11v7c1.3 3.3 3 5.3 5 6l23 13 2 2v5l-2 8-1 3-3 2-26 4c-2.5.2-4.8 1.4-6.4 3.3-1.7 1.8-2.6 4.3-2.6 6.7v12c0 2.5.9 4.9 2.6 6.7s3.9 3.1 6.4 3.3l26 4 3 2 1 3 2 9v4l-2 2-23 13-5 5v8l4 11c.7 2 2.3 3.7 5 5 2 1.3 4.3 1.7 7 .7l25-5 4 1 2 2 5 8c.7 1.1 1.1 2.3 1.1 3.6 0 1.3-.4 2.5-1.1 3.5l-17 20c-1.7 1.7-2.7 3.9-2.9 6.3-.2 2.4.5 4.8 1.9 6.7l7 9c1.6 2.1 4 3.5 6.6 3.9 2.6.4 5.3-.4 7.4-2l22-13c1.1-.8 2.4-1.1 3.7-.9 1.3.2 2.5.9 3.3 1.9l7 6 2 3v3l-9 24c-1.1 2.3-1.3 4.9-.5 7.3.7 2.4 2.4 4.4 4.5 5.7l10 6c1.1.7 2.4 1.2 3.7 1.5 1.3.2 2.7.2 4-.1 1.3-.3 2.6-.8 3.6-1.6 1.1-.8 2-1.7 2.7-2.8l16-20 5-2 10 4 3 2 1 3v26c-.7 2.7 0 5 2 7 1.3 2.7 3.3 4 6 4l12 2c2.3.2 4.7-.4 6.6-1.7 2-1.3 3.5-3.1 4.4-5.3l9-25 2-2c1.3-1.3 2.3-1.7 3-1.3h10l3 1 2 2 9 25c.7 2 2 3.7 4 5 1.9 1.3 4.3 1.9 6.7 1.7l12-2c2.7-.7 4.7-2 6-4.7.7-2.7.7-5.3.7-7.3v-26l1-3 3-2 9-3c3.3-.7 5.3-.3 6 1.3l17 20c1.4 2 3.5 3.4 5.9 4 2.4.6 4.9.2 7.1-1l10-6 5-5v-8l-10-24v-3l2-3 7-6 4-2 3 1 22 13c2.7 1.3 5 1 7-1l7-9c1-1.3 1.7-2.7 2-4.3.3-1.6.2-3.3-.4-4.8l-17-20-2-3 1-4 5-9 3-2 3-1 25 5c1.2.5 2.6.7 3.9.7 1.3 0 2.6-.4 3.8-1 1.2-.6 2.3-1.4 3.2-2.3.9-1 1.6-2.1 2.1-3.4l3-11v-8l-5-5-23-13-3-2v-5l2-8 1-3 3-2 26-4c2.5-.2 4.8-1.4 6.5-3.3 1.6-1.8 2.5-4.3 2.5-6.7v-12zm-282 94c-1.3 2-3.3 3.7-6 5-2 1.4-4.3 2.3-6.8 2.6-2.4.3-4.9 0-7.2-.8l-6-4c-22.7-24.9-35.3-57.3-35.3-91s12.6-66.1 35.3-91l7-4 7-1c2.5.3 4.9 1.2 7 2.6 2.1 1.4 3.8 3.3 4.9 5.4l46 80c1.4 2.4 2.1 5.2 2.1 8s-.7 5.6-2.1 8l-46 80zm74 47c-10 0-19.3-1-28-3-3.7-.7-7-2.7-9.4-5.6-2.4-2.9-3.7-6.6-3.6-10.3l2-7 46-80 6-6 8-2h92c2.5-.1 5 .4 7.2 1.5s4.2 2.6 5.8 4.6l3 7 1 7c-17 55-68 94-128 94zm7-164l-45-80-2-7c-1.1-3.6 0-7.2 2.2-10.1 2.2-2.9 5.3-5 8.8-5.9 32.7-6.8 66.7-1.2 95.5 15.6 28.8 16.8 50.4 43.7 60.5 75.5l1 7c-.7 3.7-2.7 7-5.6 9.4-2.9 2.4-6.6 3.7-10.4 3.7h-92c-2.7.7-5.3 0-8-2l-6-6.2z"></path>\n                </svg>\n            </div>\n\n            <div tabindex="0" id="{{ fileName }}-delete" title="Delete plugin" class="button-container-zVLH6 plugin-delete-btn" style="display: flex; cursor: pointer; align-items: center; justify-content: center; width: 2.2rem; height: 2.2rem; border-radius: 50%; background-color: rgba(255, 255, 255, 0.08); color: rgba(255, 255, 255, 0.75); transition: background-color 0.2s, color 0.2s;">\n                <svg style="width: 1.05rem; height: 1.05rem; fill: currentcolor;" viewBox="0 0 24 24">\n                    <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"></path>\n                </svg>\n            </div>\n\n            <div tabindex="-1" class="toggle-container-lZfHP button-container-zVLH6 plugin-toggle {{ checkedClass }}" data-plugin="{{ fileName }}" style="outline: none; cursor: pointer;">\n                <div class="toggle-toOWM"></div>\n            </div>\n        </div>\n    </div>\n</div>\n';

  // src/components/plugin-item/pluginItem.ts
  function createPluginCard(fileName, meta, isEnabled, onToggle) {
    const checkedClass = isEnabled ? "checked" : "";
    const pluginBaseName = fileName.replace(/\.plugin\.js$/, "").replace(/\.js$/, "");
    const pluginDisplayName = meta && meta.name && meta.name.trim().length > 0 ? meta.name.trim() : pluginBaseName;
    const schemas = window.__pluginSchemas || {};
    const schema = schemas[fileName] || schemas[pluginBaseName] || null;
    const settingsDisplay = schema && Array.isArray(schema) && schema.length > 0 ? "flex" : "none";
    const descriptionBlock = meta.description ? `<b>Description:</b> ${escapeHtml(meta.description)}<br>` : "";
    const authorBlock = meta.author ? `<b>Author:</b> ${escapeHtml(meta.author)}` : "";
    const html = TemplateCache.render(plugin_item_default, {
      fileName: escapeHtml(fileName),
      name: escapeHtml(meta.name),
      version: escapeHtml(meta.version || ""),
      descriptionBlock,
      authorBlock,
      checkedClass,
      settingsDisplay
    });
    const wrapper = document.createElement("div");
    wrapper.innerHTML = html.trim();
    const card = wrapper.firstElementChild;
    const toggle = card.querySelector(".plugin-toggle");
    if (toggle) {
      toggle.onclick = function() {
        toggle.classList.toggle("checked");
        const newEnabled = toggle.classList.contains("checked");
        onToggle(fileName, newEnabled);
      };
    }
    const settingsBtn = card.querySelector(".plugin-settings-btn");
    if (settingsBtn) {
      settingsBtn.onclick = async function(e) {
        e.stopPropagation();
        const activeSchema = window.__pluginSchemas?.[fileName] || window.__pluginSchemas?.[pluginBaseName];
        if (!activeSchema || !Array.isArray(activeSchema)) return;
        const currentValues = {};
        for (const item of activeSchema) {
          const storageKey = `plugin_setting:${pluginBaseName}:${item.key}`;
          const rawVal = localStorage.getItem(storageKey);
          if (rawVal !== null && rawVal !== void 0) {
            try {
              currentValues[item.key] = JSON.parse(rawVal);
            } catch (_) {
              currentValues[item.key] = rawVal;
            }
          } else {
            currentValues[item.key] = item.defaultValue;
          }
        }
        modalManager.openPluginSettingsModal(fileName, pluginDisplayName, activeSchema, currentValues, (newValues) => {
          for (const [key, val] of Object.entries(newValues)) {
            const storageKey = `plugin_setting:${pluginBaseName}:${key}`;
            try {
              localStorage.setItem(storageKey, JSON.stringify(val));
            } catch (_) {
              localStorage.setItem(storageKey, String(val));
            }
          }
          const listeners2 = window.__pluginSettingListeners?.[fileName] || window.__pluginSettingListeners?.[pluginBaseName] || [];
          listeners2.forEach((cb) => {
            try {
              cb(newValues);
            } catch (err) {
              console.error("[Enhanced] Error in onSettingsSaved:", err);
            }
          });
        });
      };
    }
    const deleteBtn = card.querySelector(".plugin-delete-btn");
    if (deleteBtn) {
      const handleDelete = async (e) => {
        e.stopPropagation();
        const result = await modalManager.showAlert(
          "danger",
          "Delete Plugin",
          `Are you sure you want to delete "${pluginDisplayName}" (${fileName})?

This will permanently remove the plugin file from your plugins folder.`,
          ["Delete", "Cancel"]
        );
        if (result !== 0) return;
        const wasEnabled = toggle?.classList.contains("checked") ?? isEnabled;
        unloadPlugin(fileName);
        window.StremioEnhancedAPI?.clearRegisteredSettings?.(fileName);
        if (wasEnabled) {
          showReloadWarning();
        }
        postEnhancedMessage("deleteMod", {
          modType: "plugin",
          fileName
        });
        card.remove();
        modalManager.showToast(
          "plugin-deleted",
          "Plugin Deleted",
          `Deleted ${pluginDisplayName}.`,
          "info"
        );
      };
      deleteBtn.onclick = handleDelete;
      deleteBtn.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleDelete(e);
        }
      });
    }
    return card;
  }

  // src/plugins/pluginManager.ts
  var currentEnhancedData4 = { plugins: [], themes: [], activeTheme: null };
  function updatePluginManagerData(data) {
    currentEnhancedData4 = data;
  }
  function loadPlugin(fileName) {
    const scriptId = `plugin-${fileName}`;
    if (document.getElementById(scriptId)) return;
    if (!document.body) {
      if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", () => loadPlugin(fileName), { once: true });
      } else {
        window.addEventListener("load", () => loadPlugin(fileName), { once: true });
      }
      return;
    }
    const pluginsList = currentEnhancedData4.plugins && currentEnhancedData4.plugins.length > 0 ? currentEnhancedData4.plugins : window.__INITIAL_ENHANCED_DATA__?.plugins || [];
    const plugin = pluginsList.find((p) => p.fileName === fileName);
    if (!plugin || !plugin.content) {
      console.warn("[Enhanced] Cannot load plugin, content missing for:", fileName);
      return;
    }
    const pluginBaseName = fileName.replace(/\.plugin\.js$/, "").replace(/\.js$/, "");
    const scopedScript = `
(function() {
    const StremioEnhancedAPI = window.__createScopedPluginAPI ? window.__createScopedPluginAPI('${pluginBaseName}') : window.StremioEnhancedAPI;
    try {
        ${plugin.content}
        console.log('[Enhanced] Plugin loaded successfully: ${fileName}');
    } catch (err) {
        console.error('[Enhanced] Plugin crashed: ${fileName}', err);
        const badScript = document.getElementById('${scriptId}');
        if (badScript) badScript.remove();
    }
})();
    `;
    const script = document.createElement("script");
    script.id = scriptId;
    script.textContent = scopedScript;
    document.body.appendChild(script);
    console.log("[Enhanced] Injected plugin script: " + fileName);
  }
  function unloadPlugin(fileName) {
    const scriptId = `plugin-${fileName}`;
    const el = document.getElementById(scriptId);
    if (el) {
      el.remove();
      console.log("[Enhanced] Removed plugin script element: " + fileName);
    }
  }
  function loadEnabledPlugins() {
    const pluginsList = currentEnhancedData4.plugins && currentEnhancedData4.plugins.length > 0 ? currentEnhancedData4.plugins : window.__INITIAL_ENHANCED_DATA__?.plugins || [];
    pluginsList.forEach((plugin) => {
      if (plugin.enabled) {
        loadPlugin(plugin.fileName);
      }
    });
  }
  function showReloadWarning() {
    if (document.getElementById("plugin-reload-warning")) return;
    const pluginsCat = document.getElementById("enhanced-plugins-category");
    if (!pluginsCat) return;
    const p = document.createElement("p");
    p.id = "plugin-reload-warning";
    p.style.cssText = "color: white; margin-top: 1rem; font-size: 0.95rem; line-height: 1.4;";
    p.appendChild(document.createTextNode("Reload is required to disable plugins. Click "));
    const link = document.createElement("a");
    link.style.cssText = "color: var(--accent-color, var(--primary-accent-color, #735bf2)); cursor: pointer; font-weight: bold; text-decoration: underline;";
    link.textContent = "here";
    link.onclick = function() {
      location.reload();
    };
    p.appendChild(link);
    p.appendChild(document.createTextNode(" to reload."));
    pluginsCat.appendChild(p);
  }
  function toggleAllPlugins() {
    const pluginsList = currentEnhancedData4.plugins && currentEnhancedData4.plugins.length > 0 ? currentEnhancedData4.plugins : window.__INITIAL_ENHANCED_DATA__?.plugins || [];
    if (pluginsList.length === 0) return;
    const anyEnabled = pluginsList.some((p) => !!p.enabled);
    const shouldEnableAll = !anyEnabled;
    const api = window.StremioEnhancedAPI;
    pluginsList.forEach((plugin) => {
      if (!!plugin.enabled === shouldEnableAll) return;
      if (api && typeof api.togglePlugin === "function") {
        api.togglePlugin(plugin.fileName, shouldEnableAll);
      }
      if (!shouldEnableAll && api && typeof api.clearRegisteredSettings === "function") {
        api.clearRegisteredSettings(plugin.fileName);
      }
    });
    document.querySelectorAll("#enhanced-plugins-list .plugin-toggle").forEach((toggle) => {
      toggle.classList.toggle("checked", shouldEnableAll);
    });
  }
  function renderPluginsList(onTogglePlugin) {
    const listContainer = document.getElementById("enhanced-plugins-list");
    if (!listContainer) return;
    const existingToggles = listContainer.querySelectorAll(".plugin-toggle");
    const expectedCount = currentEnhancedData4.plugins ? currentEnhancedData4.plugins.length : 0;
    if (existingToggles.length > 0 && expectedCount > 0 && existingToggles.length === expectedCount) {
      currentEnhancedData4.plugins.forEach((plugin) => {
        const pluginBaseName = plugin.fileName.replace(/\.plugin\.js$/, "").replace(/\.js$/, "");
        const schemas = window.__pluginSchemas || {};
        const schema = schemas[plugin.fileName] || schemas[pluginBaseName];
        const settingsBtn = document.getElementById(`${plugin.fileName}-settings`);
        if (settingsBtn) {
          settingsBtn.style.display = schema && Array.isArray(schema) && schema.length > 0 ? "flex" : "none";
        }
        const card = listContainer.querySelector(`[name="${plugin.fileName}-box"]`);
        if (card) {
          const versionEl = card.querySelector(".version-container-zdPyN");
          if (versionEl && plugin.version) {
            versionEl.textContent = plugin.version;
            versionEl.setAttribute("title", plugin.version);
          }
        }
        existingToggles.forEach((toggle) => {
          if (toggle.getAttribute("data-plugin") === plugin.fileName) {
            if (plugin.enabled) {
              toggle.classList.add("checked");
            } else {
              toggle.classList.remove("checked");
            }
          }
        });
        checkForItemUpdatesUI(plugin.fileName, "plugin");
      });
      return;
    }
    listContainer.innerHTML = "";
    if (currentEnhancedData4.plugins && currentEnhancedData4.plugins.length > 0) {
      currentEnhancedData4.plugins.forEach((plugin) => {
        listContainer.appendChild(createPluginCard(plugin.fileName, plugin, !!plugin.enabled, onTogglePlugin));
        checkForItemUpdatesUI(plugin.fileName, "plugin");
      });
    } else {
      const emptyMsg = document.createElement("div");
      emptyMsg.style.cssText = "color: rgba(255, 255, 255, 0.5); padding: 1rem 0; font-style: italic;";
      emptyMsg.textContent = "No plugins installed yet. Click 'Open Plugins Folder' to add plugins.";
      listContainer.appendChild(emptyMsg);
    }
  }

  // src/server/serverManager.ts
  var DEFAULT_SERVER_JS_URL = "https://dl.strem.io/server/v4.21.1/desktop/server.js";
  var CARGO_TOML_URL = "https://raw.githubusercontent.com/Stremio/stremio-service/refs/heads/master/Cargo.toml";
  var currentServerStatus = {
    exists: false,
    running: false,
    serverDir: "",
    serverPath: "",
    currentVersion: null,
    skippedVersion: null
  };
  var isCheckingServer = false;
  var hasPromptedInitialSetup = false;
  var latestServerJsUrl = DEFAULT_SERVER_JS_URL;
  var pendingServerStatusRequests = /* @__PURE__ */ new Map();
  var pendingServerStartRequests = /* @__PURE__ */ new Map();
  var pendingFfmpegRequests = /* @__PURE__ */ new Map();
  function setupServerManager() {
    window.__receiveServerStatus = function(id, status) {
      if (status) {
        currentServerStatus = status;
      }
      const resolver = pendingServerStatusRequests.get(id);
      if (resolver) {
        pendingServerStatusRequests.delete(id);
        resolver(status);
      }
    };
    window.__receiveServerStartResult = function(id, success) {
      if (currentServerStatus) {
        currentServerStatus.running = !!success;
      }
      const resolver = pendingServerStartRequests.get(id);
      if (resolver) {
        pendingServerStartRequests.delete(id);
        resolver(success);
      }
    };
    window.__receiveFfmpegResult = function(id, success) {
      if (currentServerStatus && success) {
        currentServerStatus.ffmpegInstalled = true;
      }
      const resolver = pendingFfmpegRequests.get(id);
      if (resolver) {
        pendingFfmpegRequests.delete(id);
        resolver(success);
      }
    };
    if (window.__INITIAL_ENHANCED_DATA__?.serverStatus) {
      currentServerStatus = window.__INITIAL_ENHANCED_DATA__.serverStatus;
    }
  }
  function updateServerManagerData(status) {
    if (status) {
      currentServerStatus = status;
    }
  }
  function getCurrentServerStatus() {
    return currentServerStatus;
  }
  function getServerStatus() {
    return new Promise((resolve) => {
      const id = "srv_" + Math.random().toString(36).substring(2, 9);
      const timer = setTimeout(() => {
        if (pendingServerStatusRequests.has(id)) {
          pendingServerStatusRequests.delete(id);
          resolve(currentServerStatus);
        }
      }, 1e4);
      pendingServerStatusRequests.set(id, (status) => {
        clearTimeout(timer);
        resolve(status);
      });
      postEnhancedMessage("getServerStatus", { id });
    });
  }
  var isReloadingToLocal = false;
  function reloadToLocalStreamingServer() {
    if (isReloadingToLocal) return;
    if (window.location.hostname === "127.0.0.1") {
      try {
        window.core?.dispatch?.({ action: "StreamingServer", args: { action: "Reload" } });
      } catch (_) {
      }
      return;
    }
    isReloadingToLocal = true;
    const hash = window.location.hash || "#/";
    const targetUrl = `http://127.0.0.1:11470/proxy/d=https%3A%2F%2Fweb.stremio.com/${hash}`;
    console.log("[Enhanced Server] Streaming server running. Reloading from web.stremio.com to local proxy:", targetUrl);
    setTimeout(() => {
      postEnhancedMessage("loadUrl", { url: targetUrl });
      try {
        window.location.replace(targetUrl);
      } catch (_) {
        window.location.href = targetUrl;
      }
    }, 500);
  }
  function startStreamingServer(autoReload = true) {
    return new Promise((resolve) => {
      const id = "start_" + Math.random().toString(36).substring(2, 9);
      const timer = setTimeout(() => {
        if (pendingServerStartRequests.has(id)) {
          pendingServerStartRequests.delete(id);
          resolve(false);
        }
      }, 15e3);
      pendingServerStartRequests.set(id, (success) => {
        clearTimeout(timer);
        if (autoReload && success && window.location.hostname !== "127.0.0.1") {
          reloadToLocalStreamingServer();
        }
        resolve(success);
      });
      postEnhancedMessage("startStreamingServer", { id });
    });
  }
  function openStreamingServerFolder() {
    postEnhancedMessage("openStreamingServerFolder");
  }
  async function fetchLatestServerVersion() {
    try {
      const res = await window.fetch(CARGO_TOML_URL);
      if (!res.ok) {
        console.warn("[Enhanced Server] Failed to fetch Cargo.toml:", res.status);
        return null;
      }
      const text = await res.text();
      const match = text.match(/\[package\.metadata\.server\][\s\S]*?version\s*=\s*"([^"]+)"/);
      if (!match || !match[1]) {
        console.warn("[Enhanced Server] Could not find server version in Cargo.toml");
        return null;
      }
      let ver = match[1].trim();
      if (!ver.startsWith("v")) {
        ver = "v" + ver;
      }
      const downloadUrl = `https://dl.strem.io/server/${ver}/desktop/server.js`;
      return { version: ver, downloadUrl };
    } catch (e) {
      console.warn("[Enhanced Server] Error fetching latest server version:", e);
      return null;
    }
  }
  var activeFfmpegDownload = null;
  function downloadFfmpeg() {
    if (activeFfmpegDownload) return activeFfmpegDownload;
    modalManager.showToast(
      "ffmpeg-downloading",
      "FFmpeg Setup",
      "Downloading and extracting FFmpeg for streaming server. Please wait...",
      "info"
    );
    activeFfmpegDownload = new Promise((resolve) => {
      const id = "ff_" + Math.random().toString(36).substring(2, 9);
      const timer = setTimeout(() => {
        activeFfmpegDownload = null;
        pendingFfmpegRequests.delete(id);
        resolve(false);
      }, 3e5);
      pendingFfmpegRequests.set(id, (success) => {
        clearTimeout(timer);
        activeFfmpegDownload = null;
        if (success) {
          if (currentServerStatus) {
            currentServerStatus.ffmpegInstalled = true;
          }
          modalManager.showToast(
            "ffmpeg-ready",
            "FFmpeg Ready",
            "FFmpeg was installed successfully into the streaming server folder.",
            "info"
          );
        } else {
          modalManager.showToast(
            "ffmpeg-failed",
            "FFmpeg Error",
            "Failed to download FFmpeg automatically.",
            "fail"
          );
        }
        resolve(success);
      });
      postEnhancedMessage("downloadFfmpeg", { id });
    });
    return activeFfmpegDownload;
  }
  async function showMissingServerInstructions(downloadUrl, serverDir) {
    let serverReady = false;
    while (!serverReady) {
      const result = await modalManager.showAlert(
        "info",
        "Streaming Server Setup Required",
        `To enable video playback and add-on streaming, a local streaming server is required.
(Note: Due to licensing restrictions, server.js cannot be redistributed directly with this shell).

You can choose either of the following setup options:

OPTION 1: Use server.js directly (Standalone)
1. Click "Download server.js" (or download from: ${downloadUrl}).
2. Save the file as "server.js" and place it in:
   ${serverDir}
   (Click "Open Folder" below to open this directory).

OPTION 2: Use Stremio Service
If you already have Stremio Service installed, simply start Stremio Service so port 11470 is active. You can also download it from the official Stremio website.

When ready, click "Done / Check".`,
        ["Open Folder", "Download server.js", "Stremio Service", "Done / Check"]
      );
      if (result === 0) {
        openStreamingServerFolder();
      } else if (result === 1) {
        window.open(downloadUrl, "_blank");
        if (!currentServerStatus?.ffmpegInstalled) {
          downloadFfmpeg();
        }
      } else if (result === 2) {
        window.open("https://www.stremio.com/download-service", "_blank");
      } else {
        const freshStatus = await getServerStatus();
        if (freshStatus && (freshStatus.running || freshStatus.exists)) {
          serverReady = true;
          if (!freshStatus.running && freshStatus.exists) {
            if (!freshStatus.ffmpegInstalled) {
              modalManager.showToast(
                "ffmpeg-setup",
                "FFmpeg Setup",
                "Ensuring FFmpeg is installed before starting...",
                "info"
              );
              await downloadFfmpeg();
            }
            console.log("[Enhanced Server] server.js found. Starting streaming server...");
            const started = await startStreamingServer(false);
            if (started) {
              await modalManager.showAlert(
                "info",
                "Streaming Server Setup Complete",
                "The streaming server has started successfully. The application will now connect to the local streaming server.",
                ["OK"]
              );
              reloadToLocalStreamingServer();
              return true;
            }
          } else if (freshStatus.running) {
            await modalManager.showAlert(
              "info",
              "Streaming Server Connected",
              "Local streaming server (Stremio Service) is online! The application will now connect to the local server.",
              ["OK"]
            );
            reloadToLocalStreamingServer();
            return true;
          }
        } else {
          const warnResult = await modalManager.showAlert(
            "warning",
            "Streaming Server Not Detected",
            `Neither server.js was found in:
${serverDir}

nor is Stremio Service running on port 11470.

Please place server.js in the folder or start Stremio Service. Would you like to try again?`,
            ["Try Again", "Cancel"]
          );
          if (warnResult === 1) {
            serverReady = true;
            return false;
          }
        }
      }
    }
    return false;
  }
  async function checkServerJsUpdateAndSetup(isManual = false) {
    if (isCheckingServer) return;
    isCheckingServer = true;
    if (isManual) {
      modalManager.showToast(
        "checking-server-update",
        "Checking Server",
        "Checking for streaming server updates...",
        "info"
      );
    }
    try {
      const status = await getServerStatus();
      const serverDir = status.serverDir;
      const remote = await fetchLatestServerVersion();
      const latestVersion = remote?.version || "v4.21.1";
      const downloadUrl = remote?.downloadUrl || DEFAULT_SERVER_JS_URL;
      latestServerJsUrl = downloadUrl;
      if (!status.exists && !status.running) {
        console.log("[Enhanced Server] Neither server.js nor Stremio Service found running. Showing setup instructions...");
        hasPromptedInitialSetup = true;
        await showMissingServerInstructions(downloadUrl, serverDir);
      } else {
        if (status.running) {
          if (window.location.hostname !== "127.0.0.1") {
            console.log("[Enhanced Server] Streaming server is running. Switching from web.stremio.com to 127.0.0.1...");
            reloadToLocalStreamingServer();
            return;
          }
        } else if (status.exists) {
          if (!status.ffmpegInstalled) {
            console.log("[Enhanced Server] FFmpeg not installed in streamingserver folder. Downloading FFmpeg first...");
            await downloadFfmpeg();
          }
          console.log("[Enhanced Server] server.js exists. Starting streaming server...");
          const started = await startStreamingServer(false);
          if (started && window.location.hostname !== "127.0.0.1") {
            reloadToLocalStreamingServer();
            return;
          }
        }
        const currentVer = status.currentVersion;
        const skippedVer = status.skippedVersion;
        const isDifferent = remote && currentVer && (isNewerVersion(latestVersion, currentVer) || latestVersion !== currentVer);
        if (isDifferent && latestVersion !== skippedVer) {
          const promptMessage = `A new version of the Stremio local server (${latestVersion}) is available. Do you want to update it now?`;
          const response = await modalManager.showAlert(
            "question",
            "Server Update",
            promptMessage,
            ["Yes", "No", "No and don't ask again"]
          );
          if (response === 0) {
            postEnhancedMessage("prepareServerUpdate", { version: latestVersion });
            await showMissingServerInstructions(downloadUrl, serverDir);
          } else if (response === 2) {
            postEnhancedMessage("skipServerVersion", { version: latestVersion });
          }
        } else if (isManual) {
          modalManager.showToast(
            "server-up-to-date",
            "Server Up to Date",
            `Streaming server is up to date (${currentVer || latestVersion}).`,
            "info"
          );
        }
      }
    } catch (e) {
      console.error("[Enhanced Server] Error during server check:", e);
      if (isManual) {
        modalManager.showToast(
          "server-check-error",
          "Check Failed",
          `Failed to check for server updates: ${e?.message || e}`,
          "fail"
        );
      }
    } finally {
      isCheckingServer = false;
    }
  }

  // src/api/mpvApi.ts
  var propListeners = /* @__PURE__ */ new Map();
  var observedInSession = /* @__PURE__ */ new Set();
  var rawListeners = /* @__PURE__ */ new Set();
  var initialized = false;
  function postMpvIpc(args) {
    try {
      const json = JSON.stringify({ type: 6, args });
      if (window.ipc?.postMessage) {
        window.ipc.postMessage(json);
      } else if (window.chrome?.webview?.postMessage) {
        window.chrome.webview.postMessage(json);
      }
    } catch (err) {
      console.warn("[Enhanced] Failed to post mpv IPC message:", err);
    }
  }
  function ensureObservedProp(prop) {
    if (typeof prop !== "string" || !prop) return;
    if (!observedInSession.has(prop)) {
      observedInSession.add(prop);
      postMpvIpc(["mpv-observe-prop", prop]);
    }
  }
  function addRawMpvListener(fn) {
    rawListeners.add(fn);
    return () => {
      rawListeners.delete(fn);
    };
  }
  function setupMpvApi() {
    if (initialized) return;
    initialized = true;
    const ipc = window.ipc;
    if (!ipc || typeof ipc.addEventListener !== "function") return;
    ipc.addEventListener("message", (event) => {
      try {
        let msg = event?.data;
        if (typeof msg === "string") {
          msg = JSON.parse(msg);
        }
        if (!msg || !Array.isArray(msg.args)) return;
        const [action, payload] = msg.args;
        if (action === "mpv-prop-change" && payload && typeof payload.name === "string") {
          const listeners2 = propListeners.get(payload.name);
          if (listeners2 && listeners2.size > 0) {
            for (const cb of Array.from(listeners2)) {
              try {
                cb(payload.data, payload.name);
              } catch (err) {
                console.error(`[Enhanced] Error in mpv.observe('${payload.name}') callback:`, err);
              }
            }
          }
          for (const fn of Array.from(rawListeners)) {
            try {
              fn("mpv-prop-change", payload);
            } catch (err) {
              console.error("[Enhanced] Error in raw mpv listener:", err);
            }
          }
        } else if (action === "mpv-event-ended") {
          for (const fn of Array.from(rawListeners)) {
            try {
              fn("mpv-event-ended", payload || {});
            } catch (err) {
              console.error("[Enhanced] Error in raw mpv listener:", err);
            }
          }
        }
      } catch (_) {
      }
    });
  }
  var mpvApi = {
    set(prop, value) {
      if (typeof prop !== "string" || !prop) return;
      postMpvIpc(["mpv-set-prop", [prop, value]]);
    },
    command(name, ...args) {
      if (typeof name !== "string" || !name) return;
      postMpvIpc(["mpv-command", [name, ...args]]);
    },
    observe(prop, cb) {
      if (typeof prop !== "string" || !prop || typeof cb !== "function") {
        return () => {
        };
      }
      let set = propListeners.get(prop);
      if (!set) {
        set = /* @__PURE__ */ new Set();
        propListeners.set(prop, set);
      }
      set.add(cb);
      if (!observedInSession.has(prop)) {
        observedInSession.add(prop);
        postMpvIpc(["mpv-observe-prop", prop]);
      }
      return () => {
        const current = propListeners.get(prop);
        if (!current) return;
        current.delete(cb);
        if (current.size === 0) {
          propListeners.delete(prop);
        }
      };
    }
  };

  // src/api/playerBus.ts
  var listeners = /* @__PURE__ */ new Map();
  var initialized2 = false;
  var paused = false;
  var hasPauseState = false;
  var time = 0;
  var duration = 0;
  var seeking = false;
  var wasSeeking = false;
  var ended = false;
  var path = "";
  var tracks = [];
  var sid = null;
  var aid = null;
  var vid = null;
  var secondarySid = null;
  function emit(event, payload) {
    const set = listeners.get(event);
    if (!set || set.size === 0) return;
    for (const cb of Array.from(set)) {
      try {
        cb(payload);
      } catch (err) {
        console.error(`[Enhanced] Error in player.on('${event}') listener:`, err);
      }
    }
  }
  function ensurePropsForEvent(event) {
    switch (event) {
      case "play":
      case "pause":
        ensureObservedProp("pause");
        break;
      case "seeked":
        ensureObservedProp("seeking");
        ensureObservedProp("time-pos");
        break;
      case "timeupdate":
        ensureObservedProp("time-pos");
        ensureObservedProp("duration");
        break;
      case "trackchange":
        ensureObservedProp("track-list");
        ensureObservedProp("sid");
        ensureObservedProp("aid");
        ensureObservedProp("vid");
        ensureObservedProp("secondary-sid");
        break;
      case "ended":
        break;
    }
  }
  function parseTrackList(data) {
    if (Array.isArray(data)) return data;
    if (typeof data === "string") {
      try {
        const parsed = JSON.parse(data);
        return Array.isArray(parsed) ? parsed : null;
      } catch (_) {
        return null;
      }
    }
    return null;
  }
  function setupPlayerBus() {
    if (initialized2) return;
    initialized2 = true;
    addRawMpvListener((action, payload) => {
      if (action === "mpv-prop-change" && payload) {
        const { name, data } = payload;
        if (name === "path") {
          if (data) {
            path = String(data);
            ended = false;
            wasSeeking = false;
            hasPauseState = false;
          }
        } else if (name === "duration") {
          const newDuration = Number(data);
          if (Number.isFinite(newDuration) && newDuration > 0) {
            duration = newDuration;
          }
        } else if (name === "time-pos") {
          const newTime = Number(data);
          if (Number.isFinite(newTime) && Math.abs(newTime - time) > 0.01) {
            time = newTime;
            emit("timeupdate", { time, duration });
          }
        } else if (name === "pause") {
          const newPaused = Boolean(data);
          if (!hasPauseState || paused !== newPaused) {
            paused = newPaused;
            hasPauseState = true;
            if (newPaused) {
              emit("pause", { time, duration, paused: true });
            } else {
              emit("play", { time, duration, paused: false });
            }
          }
        } else if (name === "seeking") {
          const newSeeking = Boolean(data);
          if (newSeeking) {
            wasSeeking = true;
          } else if (wasSeeking) {
            wasSeeking = false;
            emit("seeked", { time, duration });
          }
          seeking = newSeeking;
        } else if (name === "track-list") {
          const parsed = parseTrackList(data);
          if (parsed) {
            tracks = parsed;
            emit("trackchange", {
              property: "track-list",
              value: tracks,
              tracks: [...tracks],
              sid,
              aid,
              vid,
              secondarySid
            });
          }
        } else if (name === "sid" || name === "aid" || name === "vid" || name === "secondary-sid") {
          const next = data ?? null;
          const prev = name === "sid" ? sid : name === "aid" ? aid : name === "vid" ? vid : secondarySid;
          if (prev !== next) {
            if (name === "sid") sid = next;
            else if (name === "aid") aid = next;
            else if (name === "vid") vid = next;
            else secondarySid = next;
            emit("trackchange", {
              property: name,
              value: next,
              tracks: [...tracks],
              sid,
              aid,
              vid,
              secondarySid
            });
          }
        }
      } else if (action === "mpv-event-ended") {
        ended = true;
        wasSeeking = false;
        hasPauseState = false;
        seeking = false;
        emit("ended", {
          reason: String(payload?.reason || "unknown"),
          error: payload?.error ?? null
        });
      }
    });
  }
  var playerBus = {
    on(event, cb) {
      if (typeof event !== "string" || typeof cb !== "function") {
        return () => {
        };
      }
      let set = listeners.get(event);
      if (!set) {
        set = /* @__PURE__ */ new Set();
        listeners.set(event, set);
      }
      set.add(cb);
      ensurePropsForEvent(event);
      return () => {
        playerBus.off(event, cb);
      };
    },
    once(event, cb) {
      if (typeof event !== "string" || typeof cb !== "function") {
        return () => {
        };
      }
      let unsub = () => {
      };
      const wrapper = (payload) => {
        unsub();
        cb(payload);
      };
      unsub = playerBus.on(event, wrapper);
      return unsub;
    },
    off(event, cb) {
      const set = listeners.get(event);
      if (!set) return;
      set.delete(cb);
      if (set.size === 0) {
        listeners.delete(event);
      }
    },
    getState() {
      return {
        paused,
        time,
        duration,
        seeking,
        ended,
        path,
        tracks: [...tracks],
        sid,
        aid,
        vid,
        secondarySid
      };
    }
  };

  // src/player/shaderControls.ts
  var currentShaderPreset = "off";
  var shaderPresets = [];
  var applyingPresetId = null;
  var initialized3 = false;
  var popoverEl = null;
  var osdEl = null;
  var osdTimer = null;
  var pendingShaderRequests = /* @__PURE__ */ new Map();
  function isPlayerRoute() {
    const hash = window.location.hash || "";
    if (hash.startsWith("#/player") || hash.includes("/player/")) return true;
    return document.querySelector('[class*="player-container"]') !== null;
  }
  function isEditableTarget(target) {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName.toLowerCase();
    return tag === "input" || tag === "textarea" || tag === "select" || target.isContentEditable;
  }
  function getActiveShaderPresetName() {
    const found = shaderPresets.find((p) => p.id === currentShaderPreset);
    return found ? found.name : currentShaderPreset === "off" ? "Off (Default)" : currentShaderPreset;
  }
  function updateShaderControlsData(data) {
    if (typeof data.shaderPreset === "string" && data.shaderPreset) {
      currentShaderPreset = data.shaderPreset;
    }
    if (Array.isArray(data.shaderPresets)) {
      shaderPresets = data.shaderPresets;
    }
    syncShaderSettingsUI();
    renderShaderPopover();
  }
  function showPlayerOsd(text) {
    const container = document.querySelector('[class*="player-container"]') || document.body;
    if (!container) return;
    if (!osdEl) {
      osdEl = document.createElement("div");
      osdEl.id = "stremio-enhanced-shader-osd";
      Object.assign(osdEl.style, {
        position: "fixed",
        top: "20px",
        right: "24px",
        zIndex: "2147483200",
        padding: "8px 14px",
        borderRadius: "10px",
        backgroundColor: "rgba(14, 13, 22, 0.88)",
        border: "1px solid rgba(255, 255, 255, 0.16)",
        color: "#fff",
        fontSize: "0.88rem",
        fontWeight: "600",
        boxShadow: "0 8px 28px rgba(0, 0, 0, 0.5)",
        backdropFilter: "blur(12px)",
        pointerEvents: "none",
        opacity: "0",
        transition: "opacity 0.18s ease"
      });
    }
    if (osdEl.parentElement !== container) {
      container.appendChild(osdEl);
    }
    osdEl.textContent = text;
    osdEl.style.opacity = "1";
    if (osdTimer) clearTimeout(osdTimer);
    osdTimer = setTimeout(() => {
      if (osdEl) osdEl.style.opacity = "0";
    }, 2400);
  }
  async function applyShaderPreset(presetId) {
    if (applyingPresetId) return false;
    applyingPresetId = presetId;
    syncShaderSettingsUI();
    renderShaderPopover();
    const preset = shaderPresets.find((p) => p.id === presetId);
    if (preset && preset.id !== "off" && !preset.installed) {
      modalManager.showToast(
        "shader-downloading",
        "Downloading Shaders",
        `Installing ${preset.name} GLSL shader(s)...`,
        "info"
      );
      if (isPlayerRoute()) {
        showPlayerOsd(`Downloading ${preset.name}...`);
      }
    }
    const result = await new Promise((resolve) => {
      const id = "sh_" + Math.random().toString(36).substring(2, 9);
      const timer = setTimeout(() => {
        if (pendingShaderRequests.has(id)) {
          pendingShaderRequests.delete(id);
          resolve({ success: false, preset: presetId, error: "Timed out while applying shader preset." });
        }
      }, 12e4);
      pendingShaderRequests.set(id, (res) => {
        clearTimeout(timer);
        resolve(res);
      });
      postEnhancedMessage("setShaderPreset", { id, preset: presetId });
    });
    applyingPresetId = null;
    if (result.success) {
      currentShaderPreset = result.preset;
      const name = getActiveShaderPresetName();
      if (isPlayerRoute()) {
        showPlayerOsd(`Shader: ${name}`);
      } else {
        modalManager.showToast("shader-applied", "Shader Applied", `Active upscaling preset: ${name}`, "success");
      }
    } else {
      modalManager.showToast(
        "shader-error",
        "Shader Error",
        result.error || "Failed to download or apply shader preset.",
        "fail"
      );
    }
    syncShaderSettingsUI();
    renderShaderPopover();
    return result.success;
  }
  function syncShaderSettingsUI() {
    const container = document.getElementById("enhanced-shaders-grid");
    if (!container) return;
    if (shaderPresets.length === 0) {
      container.innerHTML = `<div class="enhanced-option-description">Loading shader presets...</div>`;
      return;
    }
    const categoryOrder = ["Default", "Sharpening (1:1)", "Anime4K", "FSRCNNX", "ArtCNN"];
    const grouped = /* @__PURE__ */ new Map();
    for (const cat of categoryOrder) grouped.set(cat, []);
    for (const preset of shaderPresets) {
      if (!grouped.has(preset.category)) grouped.set(preset.category, []);
      grouped.get(preset.category).push(preset);
    }
    let html = "";
    for (const [category, list] of grouped.entries()) {
      if (list.length === 0) continue;
      html += `<div class="enhanced-shader-group-title">${escapeHtml(category)}</div>`;
      html += `<div class="enhanced-shader-grid">`;
      for (const preset of list) {
        const isActive = preset.id === currentShaderPreset;
        const isLoading = preset.id === applyingPresetId;
        const badgeText = isLoading ? "Installing..." : preset.id === "off" ? "Bypass" : preset.installed ? "Ready" : "Download";
        const badgeClass = isLoading ? "loading" : preset.installed || preset.id === "off" ? "ready" : "download";
        html += `
                <button type="button"
                    class="enhanced-shader-card${isActive ? " active" : ""}${isLoading ? " loading" : ""}"
                    data-shader-preset="${escapeHtml(preset.id)}"
                    ${applyingPresetId ? "disabled" : ""}>
                    <div class="enhanced-shader-card-top">
                        <span class="enhanced-shader-card-name">${escapeHtml(preset.name)}</span>
                        <span class="enhanced-shader-badge ${badgeClass}">${escapeHtml(badgeText)}</span>
                    </div>
                    <div class="enhanced-shader-card-desc">${escapeHtml(preset.description)}</div>
                </button>
            `;
      }
      html += `</div>`;
    }
    container.innerHTML = html;
    container.querySelectorAll("[data-shader-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-shader-preset");
        if (id) applyShaderPreset(id);
      });
    });
  }
  function renderShaderPopover() {
    if (!popoverEl || popoverEl.style.display === "none") return;
    const categoryOrder = ["Default", "Sharpening (1:1)", "Anime4K", "FSRCNNX", "ArtCNN"];
    const grouped = /* @__PURE__ */ new Map();
    for (const cat of categoryOrder) grouped.set(cat, []);
    for (const p of shaderPresets) {
      if (!grouped.has(p.category)) grouped.set(p.category, []);
      grouped.get(p.category).push(p);
    }
    let itemsHtml = "";
    for (const [cat, list] of grouped.entries()) {
      if (list.length === 0) continue;
      itemsHtml += `<div style="font-size:0.7rem;font-weight:700;letter-spacing:0.07em;text-transform:uppercase;color:rgba(255,255,255,0.5);margin:10px 4px 4px;">${escapeHtml(cat)}</div>`;
      for (const preset of list) {
        const active = preset.id === currentShaderPreset;
        const loading = preset.id === applyingPresetId;
        const tag = loading ? "Installing..." : preset.id === "off" ? "Bypass" : preset.installed ? "Ready" : "Download";
        itemsHtml += `
                <button type="button" data-popover-shader="${escapeHtml(preset.id)}" ${applyingPresetId ? "disabled" : ""}
                    style="width:100%;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 10px;margin-bottom:4px;border-radius:8px;border:1px solid ${active ? "var(--accent-color, #7b5bf5)" : "rgba(255,255,255,0.08)"};background:${active ? "rgba(123,91,245,0.25)" : "rgba(255,255,255,0.04)"};color:#fff;cursor:${applyingPresetId ? "wait" : "pointer"};text-align:left;font-size:0.86rem;">
                    <span style="font-weight:${active ? "700" : "500"};overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(preset.name)}</span>
                    <span style="font-size:0.72rem;padding:2px 7px;border-radius:999px;background:${active ? "rgba(123,91,245,0.45)" : "rgba(255,255,255,0.1)"};color:rgba(255,255,255,0.88);flex-shrink:0;">${escapeHtml(tag)}</span>
                </button>
            `;
      }
    }
    const bodyEl = popoverEl.querySelector("#stremio-enhanced-shader-popover-body");
    if (bodyEl) {
      bodyEl.innerHTML = itemsHtml;
      bodyEl.querySelectorAll("[data-popover-shader]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const id = btn.getAttribute("data-popover-shader");
          if (id) applyShaderPreset(id);
        });
      });
    }
  }
  function closeShaderPopover() {
    if (popoverEl) {
      popoverEl.style.display = "none";
    }
  }
  function toggleShaderPopover(force) {
    const show = force !== void 0 ? force : !(popoverEl && popoverEl.style.display !== "none");
    if (!show) {
      closeShaderPopover();
      return;
    }
    if (!popoverEl) {
      popoverEl = document.createElement("div");
      popoverEl.id = "stremio-enhanced-shader-popover";
      Object.assign(popoverEl.style, {
        position: "fixed",
        top: "64px",
        right: "20px",
        width: "330px",
        maxHeight: "72vh",
        display: "none",
        flexDirection: "column",
        zIndex: "2147483150",
        backgroundColor: "rgba(13, 12, 22, 0.94)",
        border: "1px solid rgba(255, 255, 255, 0.16)",
        borderRadius: "12px",
        boxShadow: "0 16px 40px rgba(0, 0, 0, 0.72)",
        backdropFilter: "blur(16px)",
        color: "#fff",
        overflow: "hidden",
        userSelect: "none"
      });
      popoverEl.innerHTML = `
            <div style="display:flex;align-items:center;justify-content:space-between;padding:12px 14px;border-bottom:1px solid rgba(255,255,255,0.1);">
                <div>
                    <div style="font-weight:700;font-size:0.95rem;">Upscaling &amp; GLSL Shaders</div>
                    <div style="font-size:0.74rem;color:rgba(255,255,255,0.55);margin-top:2px;">Shortcut: Ctrl+Shift+U</div>
                </div>
                <button type="button" id="stremio-enhanced-shader-popover-close"
                    style="background:rgba(255,255,255,0.08);border:none;color:#fff;width:26px;height:26px;border-radius:999px;cursor:pointer;font-size:1rem;line-height:1;">&times;</button>
            </div>
            <div id="stremio-enhanced-shader-popover-body" style="padding:8px 12px 12px;overflow-y:auto;"></div>
        `;
      popoverEl.querySelector("#stremio-enhanced-shader-popover-close")?.addEventListener("click", (e) => {
        e.stopPropagation();
        closeShaderPopover();
      });
    }
    const parent = document.querySelector('[class*="player-container"]') || document.body;
    if (parent && popoverEl.parentElement !== parent) {
      parent.appendChild(popoverEl);
    }
    popoverEl.style.display = "flex";
    renderShaderPopover();
  }
  function setupShaderControls() {
    if (initialized3) return;
    initialized3 = true;
    window.__receiveShaderPresetResult = function(id, success, preset, error) {
      const resolver = pendingShaderRequests.get(id);
      if (resolver) {
        pendingShaderRequests.delete(id);
        resolver({ success, preset, error });
      }
    };
    window.addEventListener(
      "keydown",
      (e) => {
        if (!isPlayerRoute() || isEditableTarget(e.target)) return;
        if (e.key === "Escape" && popoverEl && popoverEl.style.display !== "none") {
          e.preventDefault();
          e.stopPropagation();
          closeShaderPopover();
          return;
        }
        if (e.ctrlKey && e.shiftKey && !e.altKey && !e.metaKey && e.key.toLowerCase() === "u") {
          e.preventDefault();
          e.stopPropagation();
          toggleShaderPopover();
        }
      },
      true
    );
    document.addEventListener("pointerdown", (e) => {
      if (!popoverEl || popoverEl.style.display === "none") return;
      const target = e.target;
      if (target && !popoverEl.contains(target)) {
        closeShaderPopover();
      }
    });
    const onRoute = () => {
      if (!isPlayerRoute()) {
        closeShaderPopover();
      }
    };
    window.addEventListener("hashchange", onRoute);
    window.addEventListener("popstate", onRoute);
  }

  // src/bridge/transparencyBridge.ts
  var isTransparent = false;
  var isEnforcing = false;
  var modifiedElements = /* @__PURE__ */ new Set();
  var observer = null;
  var rafId = null;
  function isPlayerHash() {
    const hash = window.location.hash || "";
    return hash.startsWith("#/player") || hash.includes("/player/");
  }
  function stopTransparencyObserver() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (observer) {
      observer.disconnect();
      observer = null;
    }
  }
  function startTransparencyObserver() {
    if (observer) return;
    const target = document.getElementById("app") || document.body;
    if (!target) return;
    observer = new MutationObserver(() => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        if (isPlayerHash() || isTransparent) {
          enforceTransparency();
        }
      });
    });
    observer.observe(target, {
      childList: true,
      subtree: true
    });
  }
  function enforceTransparency(force) {
    if (isEnforcing) return;
    isEnforcing = true;
    try {
      const shouldBeTransparent = force !== void 0 ? force : isPlayerHash();
      const html = document.documentElement;
      const body = document.body;
      const app = document.getElementById("app");
      if (html && html.classList.contains("stremio-player-active") !== shouldBeTransparent) {
        html.classList.toggle("stremio-player-active", shouldBeTransparent);
      }
      setPlayerFallbackStyles(shouldBeTransparent);
      if (shouldBeTransparent) {
        if (!html || !body) return;
        isTransparent = true;
        const makeTransparent = (el) => {
          if (el.style.getPropertyValue("background-color") !== "transparent") {
            el.style.setProperty("background", "transparent", "important");
            el.style.setProperty("background-color", "transparent", "important");
          }
          modifiedElements.add(el);
        };
        makeTransparent(html);
        makeTransparent(body);
        if (app) makeTransparent(app);
        const playerContainer = document.querySelector('[class*="player-container"]');
        if (playerContainer) {
          makeTransparent(playerContainer);
          let curr = playerContainer.parentElement;
          while (curr && curr !== body && curr !== html) {
            makeTransparent(curr);
            curr = curr.parentElement;
          }
        }
        startTransparencyObserver();
      } else {
        stopTransparencyObserver();
        if (isTransparent) {
          isTransparent = false;
          modifiedElements.forEach((el) => {
            try {
              el.style.removeProperty("background");
              el.style.removeProperty("background-color");
            } catch (_) {
            }
          });
          modifiedElements.clear();
          html?.style.removeProperty("background");
          html?.style.removeProperty("background-color");
          body?.style.removeProperty("background");
          body?.style.removeProperty("background-color");
          app?.style.removeProperty("background");
          app?.style.removeProperty("background-color");
        }
      }
    } finally {
      isEnforcing = false;
    }
  }
  function setupTransparencyBridge() {
    enforceTransparency();
    const onRouteChange = () => enforceTransparency();
    window.addEventListener("hashchange", onRouteChange);
    window.addEventListener("popstate", onRouteChange);
    if (!document.body) {
      document.addEventListener("DOMContentLoaded", onRouteChange, { once: true });
    }
  }

  // src/bridge/videoBridge.ts
  var bridgeHost = null;
  var bridgeVideo = null;
  var pipActive = false;
  var pipListenersInitialized = false;
  var playbackTimer = null;
  var playerMountObserver = null;
  var lastPlayerHash = "";
  function isPlayerHash2() {
    const hash = window.location.hash || "";
    return hash.startsWith("#/player") || hash.includes("/player/");
  }
  function stopPlayerMountObserver() {
    if (playerMountObserver) {
      playerMountObserver.disconnect();
      playerMountObserver = null;
    }
  }
  function ensureMountedIntoPlayerContainer() {
    if (!bridgeHost) return;
    if (!isPlayerHash2()) {
      stopPlayerMountObserver();
      return;
    }
    const playerContainer = document.querySelector('[class*="player-container"]');
    if (playerContainer && playerContainer !== bridgeVideo && !bridgeHost.contains(playerContainer)) {
      if (bridgeHost.parentElement !== playerContainer) {
        playerContainer.appendChild(bridgeHost);
        console.log("[Enhanced] Mounted bridge video host to player-container");
      }
      stopPlayerMountObserver();
      return;
    }
    if (playerMountObserver) return;
    const target = document.getElementById("app") || document.body;
    if (!target) return;
    playerMountObserver = new MutationObserver(() => {
      if (!isPlayerHash2()) {
        stopPlayerMountObserver();
        return;
      }
      const container = document.querySelector('[class*="player-container"]');
      if (container && bridgeHost && container !== bridgeVideo && !bridgeHost.contains(container)) {
        if (bridgeHost.parentElement !== container) {
          container.appendChild(bridgeHost);
          console.log("[Enhanced] Mounted bridge video host to player-container");
        }
        stopPlayerMountObserver();
      }
    });
    playerMountObserver.observe(target, { childList: true, subtree: true });
  }
  var currentTimeVal = 0;
  var durationVal = 0;
  var pausedVal = false;
  var seekingVal = false;
  var endedVal = false;
  var speedVal = 1;
  var volumeVal = 1;
  var mutedVal = false;
  var srcVal = "";
  var videoWidthVal = 1920;
  var videoHeightVal = 1080;
  function setPipState(enabled, notifyRust = true) {
    const next = Boolean(enabled);
    if (pipActive === next && !notifyRust) return;
    pipActive = next;
    if (pipActive) {
      document.documentElement.classList.add("stremio-pip-mode");
      setPipFallbackStyles(true);
    } else {
      document.documentElement.classList.remove("stremio-pip-mode");
      setPipFallbackStyles(false);
      document.documentElement.style.cursor = "";
      delete document.documentElement.dataset.pipCursor;
    }
    if (notifyRust) {
      postEnhancedMessage("setPictureInPicture", { enabled: pipActive });
    }
    if (bridgeVideo) {
      bridgeVideo.dispatchEvent(new Event(pipActive ? "enterpictureinpicture" : "leavepictureinpicture", { bubbles: true }));
    }
    syncPlaybackTimer();
  }
  function setPictureInPicture(enabled) {
    setPipState(Boolean(enabled), true);
  }
  function syncPlaybackTimer() {
    const shouldRun = isPlayerHash2() && !pausedVal && !endedVal || pipActive;
    if (shouldRun && !playbackTimer) {
      playbackTimer = setInterval(() => {
        if (!isPlayerHash2() && !pipActive) {
          syncPlaybackTimer();
          return;
        }
        mountBridgeHost();
        if (pipActive && !isPlayerHash2()) {
          setPipState(false, true);
        }
        const dur = durationVal > 0 ? durationVal : PermanentCore.getState?.("player")?.duration / 1e3 || 0;
        const cur = currentTimeVal > 0 ? currentTimeVal : PermanentCore.getState?.("player")?.time / 1e3 || 0;
        if (!pausedVal && (dur > 0 || cur > 0) && bridgeVideo) {
          bridgeVideo.dispatchEvent(new Event("timeupdate"));
        }
      }, 250);
    } else if (!shouldRun && playbackTimer) {
      clearInterval(playbackTimer);
      playbackTimer = null;
    }
  }
  function setupPipWindowInteractions() {
    if (pipListenersInitialized) return;
    pipListenersInitialized = true;
    window.__syncPipState = function(enabled) {
      setPipState(Boolean(enabled), false);
    };
    const RESIZE_BORDER = 8;
    let dragCandidate = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let suppressNextClick = false;
    function getResizeDirection(e) {
      const x = e.clientX;
      const y = e.clientY;
      const w = window.innerWidth;
      const h = window.innerHeight;
      const left = x < RESIZE_BORDER;
      const right = x >= w - RESIZE_BORDER;
      const top = y < RESIZE_BORDER;
      const bottom = y >= h - RESIZE_BORDER;
      if (top && left) return 13;
      if (top && right) return 14;
      if (bottom && left) return 16;
      if (bottom && right) return 17;
      if (left) return 10;
      if (right) return 11;
      if (top) return 12;
      if (bottom) return 15;
      return 0;
    }
    function cursorForDirection(dir) {
      switch (dir) {
        case 13:
        case 17:
          return "nwse-resize";
        case 14:
        case 16:
          return "nesw-resize";
        case 10:
        case 11:
          return "ew-resize";
        case 12:
        case 15:
          return "ns-resize";
        default:
          return "";
      }
    }
    const INTERACTIVE_SELECTOR = 'input, select, textarea, button, a, .pip-plugin-button, [class*="slider"], [class*="seek"], [class*="thumb"], [class*="track"], [class*="button-container"], [class*="control-bar-button"], [class*="menu-container"], [class*="popup"]';
    window.addEventListener("pointerdown", (e) => {
      if (!pipActive || e.button !== 0) return;
      const resizeDir = getResizeDirection(e);
      if (resizeDir !== 0) {
        e.stopPropagation();
        e.stopImmediatePropagation();
        return;
      }
      const target = e.target;
      if (target?.closest(INTERACTIVE_SELECTOR)) {
        return;
      }
      e.stopPropagation();
      e.stopImmediatePropagation();
    }, true);
    window.addEventListener("mousedown", (e) => {
      if (!pipActive || e.button !== 0) return;
      const resizeDir = getResizeDirection(e);
      if (resizeDir !== 0) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        dragCandidate = false;
        postEnhancedMessage("startPipResize", { direction: resizeDir });
        return;
      }
      const target = e.target;
      if (target?.closest(INTERACTIVE_SELECTOR)) {
        dragCandidate = false;
        return;
      }
      e.stopPropagation();
      e.stopImmediatePropagation();
      dragCandidate = true;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      suppressNextClick = false;
    }, true);
    window.addEventListener("mousemove", (e) => {
      if (!pipActive) return;
      if (e.buttons === 0) {
        dragCandidate = false;
        const dir = getResizeDirection(e);
        const cursor = cursorForDirection(dir);
        document.documentElement.style.cursor = cursor;
        if (cursor) {
          document.documentElement.dataset.pipCursor = cursor;
        } else {
          delete document.documentElement.dataset.pipCursor;
        }
        return;
      }
      if ((e.buttons & 1) === 1 && dragCandidate) {
        const dist = Math.hypot(e.clientX - dragStartX, e.clientY - dragStartY);
        if (dist > 4) {
          dragCandidate = false;
          suppressNextClick = true;
          postEnhancedMessage("startPipDrag");
        }
      }
    }, true);
    window.addEventListener("mouseup", () => {
      dragCandidate = false;
    }, true);
    window.addEventListener("click", (e) => {
      if (suppressNextClick) {
        suppressNextClick = false;
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
      }
    }, true);
  }
  function createTimeRanges(start, end) {
    return {
      length: end > start ? 1 : 0,
      start(i) {
        if (i === 0 && end > start) return start;
        throw new DOMException("IndexSizeError");
      },
      end(i) {
        if (i === 0 && end > start) return end;
        throw new DOMException("IndexSizeError");
      }
    };
  }
  function mountBridgeHost() {
    if (!bridgeHost) return;
    if (isPlayerHash2()) {
      ensureMountedIntoPlayerContainer();
      if (bridgeHost.parentElement) return;
    } else {
      stopPlayerMountObserver();
    }
    const targetParent = document.body;
    if (targetParent && bridgeHost.parentElement !== targetParent) {
      targetParent.appendChild(bridgeHost);
      console.log("[Enhanced] Mounted bridge video host to document.body");
    }
  }
  function ensureBridgeVideo() {
    const hash = window.location.hash || "";
    const inPlayer = isPlayerHash2();
    if (inPlayer && hash !== lastPlayerHash) {
      endedVal = false;
      lastPlayerHash = hash;
    } else if (!inPlayer) {
      lastPlayerHash = "";
    }
    mountBridgeHost();
    enforceTransparency();
    if (pipActive && !inPlayer) {
      setPipState(false, true);
    }
    syncPlaybackTimer();
    if (!inPlayer) return;
    const dur = durationVal > 0 ? durationVal : PermanentCore.getState?.("player")?.duration / 1e3 || 0;
    if (dur > 0 && bridgeVideo) {
      bridgeVideo.dispatchEvent(new Event("loadedmetadata"));
      bridgeVideo.dispatchEvent(new Event("durationchange"));
    }
  }
  function setupVideoBridge() {
    window.__STREMIO_SHELL__ = true;
    setupPipWindowInteractions();
    bridgeHost = document.getElementById("stremio-enhanced-bridge-host");
    if (!bridgeHost) {
      bridgeHost = document.createElement("div");
      bridgeHost.id = "stremio-enhanced-bridge-host";
      Object.assign(bridgeHost.style, {
        position: "fixed",
        top: "0px",
        left: "0px",
        width: "0px",
        height: "0px",
        opacity: "0",
        pointerEvents: "none",
        zIndex: "-9999",
        overflow: "hidden"
      });
    }
    bridgeVideo = document.getElementById("stremio-shell-bridge-video");
    if (!bridgeVideo) {
      bridgeVideo = document.createElement("video");
      bridgeVideo.id = "stremio-shell-bridge-video";
      bridgeVideo.className = "stremio-shell-bridge-video";
      bridgeVideo.setAttribute("playsinline", "");
      bridgeVideo.setAttribute("muted", "");
      bridgeHost.appendChild(bridgeVideo);
    }
    try {
      const origDocQS = Document.prototype.querySelector;
      const origDocQSA = Document.prototype.querySelectorAll;
      const origElemQS = Element.prototype.querySelector;
      Document.prototype.querySelector = function(selectors) {
        const result = origDocQS.call(this, selectors);
        if (!result && bridgeVideo && typeof selectors === "string" && isPlayerHash2()) {
          const asksForVideoTag = selectors === "video" || selectors.endsWith(" video") || selectors.includes("player-container") && /(?:^|[\s>+~])video(?=$|[\s.#[:>+~,])/i.test(selectors);
          if (asksForVideoTag) {
            if (origDocQS.call(document, '[class*="player-container"]') || window.location.hash.includes("player")) {
              return bridgeVideo;
            }
          }
        }
        return result;
      };
      Document.prototype.querySelectorAll = function(selectors) {
        if (typeof selectors === "string" && selectors.includes("video") && isPlayerHash2()) {
          mountBridgeHost();
        }
        return origDocQSA.call(this, selectors);
      };
      Element.prototype.querySelector = function(selectors) {
        const result = origElemQS.call(this, selectors);
        if (!result && bridgeVideo && typeof selectors === "string" && isPlayerHash2()) {
          if (selectors === "video" || selectors.endsWith(" video")) {
            if (this.matches?.('[class*="player-container"]') || this.closest?.('[class*="player-container"]')) {
              return bridgeVideo;
            }
          }
        }
        return result;
      };
    } catch (e) {
      console.warn("[Enhanced] Could not patch querySelector:", e);
    }
    try {
      const origPipElemDesc = Object.getOwnPropertyDescriptor(Document.prototype, "pictureInPictureElement") || Object.getOwnPropertyDescriptor(ShadowRoot.prototype, "pictureInPictureElement");
      Object.defineProperty(Document.prototype, "pictureInPictureElement", {
        get() {
          if (pipActive && bridgeVideo) return bridgeVideo;
          return origPipElemDesc?.get ? origPipElemDesc.get.call(this) : null;
        },
        configurable: true
      });
      Object.defineProperty(Document.prototype, "pictureInPictureEnabled", {
        get() {
          return true;
        },
        configurable: true
      });
      const origExitPip = Document.prototype.exitPictureInPicture;
      Document.prototype.exitPictureInPicture = function() {
        if (pipActive) {
          setPipState(false, true);
          return Promise.resolve();
        }
        if (typeof origExitPip === "function") {
          return origExitPip.call(this);
        }
        return Promise.resolve();
      };
    } catch (e) {
      console.warn("[Enhanced] Could not patch Document PiP API:", e);
    }
    bridgeVideo.closest = function(selector) {
      if (typeof selector === "string" && selector.includes("player-container")) {
        return document.querySelector('[class*="player-container"]') || document.querySelector(".player-container") || document.body;
      }
      return Element.prototype.closest.call(this, selector);
    };
    bridgeVideo.getBoundingClientRect = function() {
      const playerContainer = document.querySelector('[class*="player-container"]');
      if (playerContainer) {
        return playerContainer.getBoundingClientRect();
      }
      const w = window.innerWidth || 1280;
      const h = window.innerHeight || 720;
      return new DOMRect(0, 0, w, h);
    };
    bridgeVideo.requestPictureInPicture = function() {
      setPipState(true, true);
      return Promise.resolve({
        width: window.innerWidth || 480,
        height: window.innerHeight || 270,
        onresize: null,
        addEventListener() {
        },
        removeEventListener() {
        },
        dispatchEvent() {
          return true;
        }
      });
    };
    Object.defineProperty(bridgeVideo, "webkitPresentationMode", {
      get() {
        return pipActive ? "picture-in-picture" : "inline";
      },
      configurable: true
    });
    bridgeVideo.webkitSupportsPresentationMode = function(mode) {
      return mode === "picture-in-picture" || mode === "inline";
    };
    bridgeVideo.webkitSetPresentationMode = function(mode) {
      setPipState(mode === "picture-in-picture", true);
    };
    try {
      Object.defineProperty(bridgeVideo, "currentTime", {
        get() {
          if (currentTimeVal > 0) return currentTimeVal;
          const coreTime = PermanentCore.getState?.("player")?.time;
          if (coreTime && coreTime > 0) return coreTime / 1e3;
          return 0;
        },
        set(val) {
          const targetTime = Math.max(0, Number(val) || 0);
          currentTimeVal = targetTime;
          console.log(`[Enhanced BridgeVideo] Seeking to ${targetTime}s`);
          try {
            const postIpc = (data) => {
              const json = typeof data === "string" ? data : JSON.stringify(data);
              if (window.ipc?.postMessage) {
                window.ipc.postMessage(json);
              } else if (window.chrome?.webview?.postMessage) {
                window.chrome.webview.postMessage(json);
              }
            };
            postIpc({
              id: 1,
              type: 6,
              args: ["mpv-command", ["seek", String(targetTime), "absolute"]]
            });
            postIpc({
              id: 1,
              type: 6,
              args: ["mpv-set-prop", ["time-pos", targetTime]]
            });
            const coreDispatch = window.core?.dispatch || window.PermanentCore?.dispatch;
            if (typeof coreDispatch === "function") {
              coreDispatch({
                action: "Player",
                args: { action: "Seek", time: Math.round(targetTime * 1e3) }
              });
            }
          } catch (e) {
            console.error("[Enhanced BridgeVideo] Failed to post seek IPC:", e);
          }
          bridgeVideo.dispatchEvent(new Event("seeking"));
          bridgeVideo.dispatchEvent(new Event("timeupdate"));
          setTimeout(() => {
            bridgeVideo?.dispatchEvent(new Event("seeked"));
            bridgeVideo?.dispatchEvent(new Event("timeupdate"));
          }, 50);
        },
        configurable: true
      });
      Object.defineProperty(bridgeVideo, "duration", {
        get() {
          if (durationVal > 0) return durationVal;
          const coreDur = PermanentCore.getState?.("player")?.duration;
          if (coreDur && coreDur > 0) return coreDur / 1e3;
          return 0;
        },
        set(val) {
          const newDuration = Math.max(0, Number(val) || 0);
          if (durationVal !== newDuration) {
            durationVal = newDuration;
            bridgeVideo.dispatchEvent(new Event("durationchange"));
            bridgeVideo.dispatchEvent(new Event("loadedmetadata"));
          }
        },
        configurable: true
      });
      Object.defineProperty(bridgeVideo, "paused", {
        get() {
          return pausedVal;
        },
        set(val) {
          pausedVal = Boolean(val);
          try {
            if (window.ipc?.postMessage) {
              window.ipc.postMessage(JSON.stringify({
                type: 6,
                args: ["mpv-set-prop", ["pause", pausedVal]]
              }));
            }
          } catch (_) {
          }
          bridgeVideo.dispatchEvent(new Event(pausedVal ? "pause" : "play"));
        },
        configurable: true
      });
      Object.defineProperty(bridgeVideo, "seeking", {
        get() {
          return seekingVal;
        },
        configurable: true
      });
      Object.defineProperty(bridgeVideo, "ended", {
        get() {
          return endedVal;
        },
        configurable: true
      });
      Object.defineProperty(bridgeVideo, "playbackRate", {
        get() {
          return speedVal;
        },
        set(val) {
          speedVal = Number(val) || 1;
          try {
            if (window.ipc?.postMessage) {
              window.ipc.postMessage(JSON.stringify({
                type: 6,
                args: ["mpv-set-prop", ["speed", speedVal]]
              }));
            }
          } catch (_) {
          }
          bridgeVideo.dispatchEvent(new Event("ratechange"));
        },
        configurable: true
      });
      Object.defineProperty(bridgeVideo, "volume", {
        get() {
          return volumeVal;
        },
        set(val) {
          volumeVal = Number(val) || 1;
          try {
            if (window.ipc?.postMessage) {
              window.ipc.postMessage(JSON.stringify({
                type: 6,
                args: ["mpv-set-prop", ["volume", volumeVal * 100]]
              }));
            }
          } catch (_) {
          }
          bridgeVideo.dispatchEvent(new Event("volumechange"));
        },
        configurable: true
      });
      Object.defineProperty(bridgeVideo, "muted", {
        get() {
          return mutedVal;
        },
        set(val) {
          mutedVal = Boolean(val);
          try {
            if (window.ipc?.postMessage) {
              window.ipc.postMessage(JSON.stringify({
                type: 6,
                args: ["mpv-set-prop", ["mute", mutedVal]]
              }));
            }
          } catch (_) {
          }
          bridgeVideo.dispatchEvent(new Event("volumechange"));
        },
        configurable: true
      });
      Object.defineProperty(bridgeVideo, "src", {
        get() {
          const s = srcVal || PermanentCore.getState?.("player")?.selected?.stream?.url || "";
          if (s && bridgeVideo.getAttribute("src") !== s) {
            bridgeVideo.setAttribute("src", s);
          }
          return s;
        },
        set(val) {
          srcVal = String(val || "");
          bridgeVideo.setAttribute("src", srcVal);
        },
        configurable: true
      });
      Object.defineProperty(bridgeVideo, "currentSrc", {
        get() {
          const s = srcVal || PermanentCore.getState?.("player")?.selected?.stream?.url || "";
          if (s && bridgeVideo.getAttribute("src") !== s) {
            bridgeVideo.setAttribute("src", s);
          }
          return s;
        },
        configurable: true
      });
      Object.defineProperty(bridgeVideo, "readyState", {
        get() {
          const dur = durationVal > 0 ? durationVal : PermanentCore.getState?.("player")?.duration / 1e3 || 0;
          const s = srcVal || PermanentCore.getState?.("player")?.selected?.stream?.url || "";
          const inPlayer = window.location.hash.startsWith("#/player") || Boolean(document.querySelector('[class*="player-container"]'));
          return dur > 0 || s !== "" || inPlayer ? 4 : 0;
        },
        configurable: true
      });
      Object.defineProperty(bridgeVideo, "videoWidth", {
        get() {
          return videoWidthVal;
        },
        configurable: true
      });
      Object.defineProperty(bridgeVideo, "videoHeight", {
        get() {
          return videoHeightVal;
        },
        configurable: true
      });
      Object.defineProperty(bridgeVideo, "buffered", {
        get() {
          const dur = durationVal > 0 ? durationVal : PermanentCore.getState?.("player")?.duration / 1e3 || 0;
          return createTimeRanges(0, dur);
        },
        configurable: true
      });
      Object.defineProperty(bridgeVideo, "seekable", {
        get() {
          const dur = durationVal > 0 ? durationVal : PermanentCore.getState?.("player")?.duration / 1e3 || 0;
          return createTimeRanges(0, dur);
        },
        configurable: true
      });
      bridgeVideo.play = function() {
        pausedVal = false;
        try {
          if (window.ipc?.postMessage) {
            window.ipc.postMessage(JSON.stringify({ type: 6, args: ["mpv-set-prop", ["pause", false]] }));
          }
        } catch (_) {
        }
        bridgeVideo.dispatchEvent(new Event("play"));
        return Promise.resolve();
      };
      bridgeVideo.pause = function() {
        pausedVal = true;
        try {
          if (window.ipc?.postMessage) {
            window.ipc.postMessage(JSON.stringify({ type: 6, args: ["mpv-set-prop", ["pause", true]] }));
          }
        } catch (_) {
        }
        bridgeVideo.dispatchEvent(new Event("pause"));
      };
    } catch (e) {
      console.warn("[Enhanced] Failed to define bridgeVideo properties:", e);
    }
    if (window.ipc?.addEventListener) {
      window.ipc.addEventListener("message", (event) => {
        try {
          let msg = event.data;
          if (typeof msg === "string") {
            msg = JSON.parse(msg);
          }
          if (!msg || !msg.args || !Array.isArray(msg.args)) return;
          const [action, payload] = msg.args;
          if (action === "mpv-prop-change" && payload) {
            const { name, data } = payload;
            if (name === "time-pos") {
              const newTime = Number(data);
              if (Number.isFinite(newTime) && Math.abs(currentTimeVal - newTime) > 0.01) {
                currentTimeVal = newTime;
                bridgeVideo.dispatchEvent(new Event("timeupdate"));
              }
            } else if (name === "duration") {
              const newDuration = Number(data);
              if (Number.isFinite(newDuration) && newDuration > 0 && durationVal !== newDuration) {
                durationVal = newDuration;
                bridgeVideo.dispatchEvent(new Event("durationchange"));
                bridgeVideo.dispatchEvent(new Event("loadedmetadata"));
              }
            } else if (name === "pause") {
              const newPaused = Boolean(data);
              if (pausedVal !== newPaused) {
                pausedVal = newPaused;
                bridgeVideo.dispatchEvent(new Event(pausedVal ? "pause" : "play"));
              }
              syncPlaybackTimer();
            } else if (name === "seeking") {
              seekingVal = Boolean(data);
              if (seekingVal) {
                bridgeVideo.dispatchEvent(new Event("seeking"));
              } else {
                bridgeVideo.dispatchEvent(new Event("seeked"));
                bridgeVideo.dispatchEvent(new Event("timeupdate"));
              }
            } else if (name === "path") {
              if (data) {
                srcVal = String(data);
                endedVal = false;
                bridgeVideo.setAttribute("src", srcVal);
                mountBridgeHost();
                bridgeVideo.dispatchEvent(new Event("loadstart"));
                bridgeVideo.dispatchEvent(new Event("loadedmetadata"));
                if (isPlayerHash2()) {
                  enforceTransparency(true);
                }
                syncPlaybackTimer();
              }
            } else if (name === "speed") {
              speedVal = Number(data) || 1;
              bridgeVideo.dispatchEvent(new Event("ratechange"));
            } else if (name === "volume") {
              volumeVal = (Number(data) || 100) / 100;
              bridgeVideo.dispatchEvent(new Event("volumechange"));
            } else if (name === "mute") {
              mutedVal = Boolean(data);
              bridgeVideo.dispatchEvent(new Event("volumechange"));
            } else if (name === "video-params") {
              try {
                const params = typeof data === "string" ? JSON.parse(data) : data;
                if (params && params.w && params.h) {
                  videoWidthVal = Number(params.w) || 1920;
                  videoHeightVal = Number(params.h) || 1080;
                }
              } catch (_) {
              }
            }
          } else if (action === "mpv-event-ended") {
            endedVal = true;
            syncPlaybackTimer();
            bridgeVideo.dispatchEvent(new Event("ended"));
          }
        } catch (_) {
        }
      });
    }
    if (document.body) {
      mountBridgeHost();
    } else {
      document.addEventListener("DOMContentLoaded", mountBridgeHost, { once: true });
      window.addEventListener("load", mountBridgeHost, { once: true });
    }
    window.addEventListener("hashchange", syncPlaybackTimer);
    window.addEventListener("popstate", syncPlaybackTimer);
    syncPlaybackTimer();
    return bridgeVideo;
  }

  // src/player/statsOverlay.ts
  var POLL_INTERVAL_MS = 500;
  var MAX_SPEED_SAMPLES = 30;
  var statsVisible = false;
  var initialized4 = false;
  var pollTimer = null;
  var hudEl = null;
  var lastStats = null;
  var lastServerStats = null;
  var speedHistory = [];
  var pendingStatsRequests = /* @__PURE__ */ new Map();
  function isPlayerRoute2() {
    const hash = window.location.hash || "";
    if (hash.startsWith("#/player") || hash.includes("/player/")) return true;
    return document.querySelector('[class*="player-container"]') !== null;
  }
  function isEditableTarget2(target) {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName.toLowerCase();
    return tag === "input" || tag === "textarea" || tag === "select" || target.isContentEditable;
  }
  function formatBitrate(bps) {
    if (!bps || !Number.isFinite(bps) || bps <= 0) return "N/A";
    if (bps >= 1e6) return `${(bps / 1e6).toFixed(2)} Mbps`;
    return `${Math.round(bps / 1e3)} kbps`;
  }
  function formatRate(bytesPerSec) {
    if (!bytesPerSec || !Number.isFinite(bytesPerSec) || bytesPerSec <= 0) return "0 B/s";
    if (bytesPerSec >= 1048576) return `${(bytesPerSec / 1048576).toFixed(2)} MiB/s`;
    if (bytesPerSec >= 1024) return `${(bytesPerSec / 1024).toFixed(0)} KiB/s`;
    return `${Math.round(bytesPerSec)} B/s`;
  }
  function formatFps(fps) {
    if (!fps || !Number.isFinite(fps) || fps <= 0) return "\u2014";
    return fps.toFixed(2);
  }
  function getResolutionBadge(w, h) {
    if (!w || !h) return "VIDEO";
    if (h >= 2100 || w >= 3800) return "4K UHD";
    if (h >= 1400 || w >= 2500) return "1440p";
    if (h >= 1050 || w >= 1900) return "1080p";
    if (h >= 700 || w >= 1200) return "720p";
    return `${w}x${h}`;
  }
  function isHdrStream(stats) {
    const gamma = (stats.colorGamma || "").toLowerCase();
    const primaries = (stats.colorPrimaries || "").toLowerCase();
    return gamma === "pq" || gamma === "hlg" || gamma.includes("2084") || primaries.includes("2020");
  }
  function buildSparklineSvg(samples) {
    const width = 260;
    const height = 28;
    if (samples.length < 2) {
      return `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" style="display:block;opacity:0.35;"><line x1="0" y1="${height - 4}" x2="${width}" y2="${height - 4}" stroke="rgba(255,255,255,0.25)" stroke-width="1"/></svg>`;
    }
    const maxVal = Math.max(1024, ...samples);
    const points = samples.map((val, idx) => {
      const x = idx / (MAX_SPEED_SAMPLES - 1) * width;
      const y = height - 3 - Math.max(0, val) / maxVal * (height - 6);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    return `
        <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" style="display:block;">
            <polyline fill="none" stroke="#8b74ff" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" points="${points.join(" ")}" />
        </svg>
    `;
  }
  function computeVideoScaleFactor(stats) {
    const srcW = stats.dwidth || stats.width;
    const srcH = stats.dheight || stats.height;
    const outW = stats.outputWidth;
    const outH = stats.outputHeight;
    if (!srcW || !srcH || !outW || !outH || srcW <= 0 || srcH <= 0 || outW <= 0 || outH <= 0) {
      return null;
    }
    return Math.min(outW / srcW, outH / srcH);
  }
  function getShaderActivityStatus(stats, scale) {
    const shaders = stats.activeShaders || [];
    if (shaders.length === 0) return null;
    let alwaysOnCount = 0;
    let upscalerCount = 0;
    let firingUpscalers = 0;
    let minUpscalerThreshold = Infinity;
    for (const file of shaders) {
      const lower = file.toLowerCase();
      if (lower.includes("fsrcnnx") || lower.includes("artcnn")) {
        upscalerCount++;
        minUpscalerThreshold = Math.min(minUpscalerThreshold, 1.3);
        if (scale !== null && scale > 1.3) firingUpscalers++;
      } else if (lower.includes("anime4k_upscale")) {
        upscalerCount++;
        minUpscalerThreshold = Math.min(minUpscalerThreshold, 1.2);
        if (scale !== null && scale > 1.2) firingUpscalers++;
      } else if (lower.includes("autodownscale")) {
      } else {
        alwaysOnCount++;
      }
    }
    const scaleStr = scale !== null ? `${scale.toFixed(2)}x` : "?";
    if (upscalerCount > 0 && scale !== null) {
      if (firingUpscalers > 0) {
        return {
          badgeText: `Firing (${scaleStr})`,
          badgeBg: "rgba(34,197,94,0.22)",
          badgeColor: "#86efac",
          detail: `Upscaler active at ${scaleStr} scale`
        };
      }
      if (alwaysOnCount > 0) {
        return {
          badgeText: `1:1 Active (${scaleStr})`,
          badgeBg: "rgba(56,189,248,0.22)",
          badgeColor: "#7dd3fc",
          detail: `1:1 restore/sharpen pass active; upscaler needs >${minUpscalerThreshold.toFixed(1)}x scale`
        };
      }
      return {
        badgeText: `Bypassed (${scaleStr} <= ${minUpscalerThreshold.toFixed(1)}x)`,
        badgeBg: "rgba(245,158,11,0.24)",
        badgeColor: "#fcd34d",
        detail: `Upscaler skipped until output exceeds ${minUpscalerThreshold.toFixed(1)}x source size`
      };
    }
    return {
      badgeText: alwaysOnCount > 0 ? `Active (${scaleStr})` : "Loaded",
      badgeBg: "rgba(34,197,94,0.22)",
      badgeColor: "#86efac",
      detail: "Running at native resolution"
    };
  }
  function formatPlainDiagnostics(stats) {
    const res = stats.width && stats.height ? `${stats.width}x${stats.height}` : "Unknown";
    const outRes = stats.outputWidth && stats.outputHeight ? `${stats.outputWidth}x${stats.outputHeight}` : stats.dwidth && stats.dheight ? `${stats.dwidth}x${stats.dheight}` : res;
    const scale = computeVideoScaleFactor(stats);
    const scaleLabel = scale !== null ? ` (${scale.toFixed(2)}x)` : "";
    const hdr = isHdrStream(stats) ? "HDR" : "SDR";
    const shaders = stats.activeShaders && stats.activeShaders.length > 0 ? stats.activeShaders.join(", ") : "None";
    const shaderStatus = getShaderActivityStatus(stats, scale);
    return [
      `Title: ${stats.mediaTitle || "N/A"}`,
      `Video: ${stats.videoCodec || "N/A"} | ${res} -> ${outRes}${scaleLabel} | ${formatFps(stats.estimatedVfFps || stats.containerFps)} fps | ${formatBitrate(stats.videoBitrate)}`,
      `Color/HDR: ${hdr} (${stats.colorPrimaries || "?"} / ${stats.colorGamma || "?"} / ${stats.pixelFormat || "?"})`,
      `HWDEC: ${stats.hwdecCurrent || "software"} | Display FPS: ${formatFps(stats.displayFps)}`,
      `Audio: ${stats.audioCodec || "N/A"} | ${stats.audioChannels || "?"} | ${stats.audioSampleRate ? `${(stats.audioSampleRate / 1e3).toFixed(1)} kHz` : "?"} | ${formatBitrate(stats.audioBitrate)}`,
      `Sync/Drops: A/V ${stats.avsync !== null && stats.avsync !== void 0 ? `${(stats.avsync * 1e3).toFixed(1)} ms` : "N/A"} | Dropped ${stats.droppedFrames ?? 0} (dec ${stats.decoderDroppedFrames ?? 0})`,
      `Buffer: ${stats.cacheDuration !== null && stats.cacheDuration !== void 0 ? `${stats.cacheDuration.toFixed(1)}s` : "N/A"} | Speed ${formatRate(stats.cacheSpeed)}`,
      `Shaders (${getActiveShaderPresetName()}${shaderStatus ? ` - ${shaderStatus.badgeText}` : ""}): ${shaders}`
    ].join("\n");
  }
  function renderHud(stats) {
    if (!hudEl || !statsVisible) return;
    const hdr = isHdrStream(stats);
    const resBadge = getResolutionBadge(stats.width, stats.height);
    const resText = stats.width && stats.height ? `${stats.width}x${stats.height}` : "\u2014";
    const outText = stats.outputWidth && stats.outputHeight ? `${stats.outputWidth}x${stats.outputHeight}` : stats.dwidth && stats.dheight ? `${stats.dwidth}x${stats.dheight}` : resText;
    const scale = computeVideoScaleFactor(stats);
    const scaleText = scale !== null ? ` (${scale.toFixed(2)}x)` : "";
    const hwdec = stats.hwdecCurrent || "sw (none)";
    const shaderLabel = stats.activeShaders && stats.activeShaders.length > 0 ? `${getActiveShaderPresetName()} (${stats.activeShaders.length})` : "Off";
    const shaderStatus = getShaderActivityStatus(stats, scale);
    const shaderBadgeHtml = shaderStatus ? `<span style="margin-left:6px;padding:1px 6px;border-radius:999px;font-size:0.68rem;font-weight:700;background:${shaderStatus.badgeBg};color:${shaderStatus.badgeColor};white-space:nowrap;" title="${escapeHtml(shaderStatus.detail)}">${escapeHtml(shaderStatus.badgeText)}</span>` : "";
    const cacheSec = stats.cacheDuration !== null && stats.cacheDuration !== void 0 ? `${stats.cacheDuration.toFixed(1)} s` : "\u2014";
    const cacheRate = formatRate(lastServerStats?.downloadSpeed ?? stats.cacheSpeed);
    const peersInfo = lastServerStats && typeof lastServerStats.peers === "number" ? ` \u2022 ${lastServerStats.peers} peers` : "";
    const avsync = stats.avsync !== null && stats.avsync !== void 0 ? `${(stats.avsync * 1e3).toFixed(1)} ms` : "\u2014";
    const bodyEl = hudEl.querySelector("#stremio-enhanced-stats-body");
    if (!bodyEl) return;
    bodyEl.innerHTML = `
        <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;">
            <span style="padding:2px 8px;border-radius:999px;font-size:0.72rem;font-weight:700;background:rgba(123,91,245,0.28);border:1px solid rgba(139,116,255,0.45);color:#d8cfff;">${escapeHtml(resBadge)}</span>
            <span style="padding:2px 8px;border-radius:999px;font-size:0.72rem;font-weight:700;background:${hdr ? "rgba(245,158,11,0.25)" : "rgba(255,255,255,0.09)"};color:${hdr ? "#fcd34d" : "#d4d4d8"};">${hdr ? "HDR" : "SDR"}</span>
            <span style="padding:2px 8px;border-radius:999px;font-size:0.72rem;font-weight:700;background:rgba(255,255,255,0.09);color:#e4e4e7;">${escapeHtml((stats.videoCodec || "unknown").toUpperCase())}</span>
            <span style="padding:2px 8px;border-radius:999px;font-size:0.72rem;font-weight:700;background:${stats.hwdecCurrent ? "rgba(34,197,94,0.22)" : "rgba(255,255,255,0.09)"};color:${stats.hwdecCurrent ? "#86efac" : "#d4d4d8"};">HWDEC: ${escapeHtml(hwdec)}</span>
        </div>

        <div style="display:grid;grid-template-columns:88px 1fr;gap:4px 10px;font-size:0.79rem;line-height:1.45;font-variant-numeric:tabular-nums;">
            <div style="color:rgba(255,255,255,0.52);">Video</div>
            <div>${escapeHtml(resText)} &rarr; ${escapeHtml(outText)}${escapeHtml(scaleText)} &bull; ${formatFps(stats.estimatedVfFps || stats.containerFps)}/${formatFps(stats.displayFps)} fps &bull; ${escapeHtml(formatBitrate(stats.videoBitrate))}</div>

            <div style="color:rgba(255,255,255,0.52);">Color</div>
            <div>${escapeHtml(stats.colorPrimaries || "\u2014")} / ${escapeHtml(stats.colorGamma || "\u2014")} / ${escapeHtml(stats.pixelFormat || "\u2014")}${stats.sigPeak ? ` (${stats.sigPeak.toFixed(1)}x)` : ""}</div>

            <div style="color:rgba(255,255,255,0.52);">Audio</div>
            <div>${escapeHtml(stats.audioCodec || "\u2014")} &bull; ${escapeHtml(stats.audioChannels || "\u2014")}${stats.audioSampleRate ? ` &bull; ${(stats.audioSampleRate / 1e3).toFixed(1)} kHz` : ""} &bull; ${escapeHtml(formatBitrate(stats.audioBitrate))}</div>

            <div style="color:rgba(255,255,255,0.52);">Drops / Sync</div>
            <div>VO: ${stats.droppedFrames ?? 0} &bull; Dec: ${stats.decoderDroppedFrames ?? 0} &bull; Mistimed: ${stats.mistimedFrames ?? 0} &bull; A/V: ${escapeHtml(avsync)}</div>

            <div style="color:rgba(255,255,255,0.52);">Shaders</div>
            <div style="display:flex;align-items:center;min-width:0;" title="${escapeHtml((stats.activeShaders || []).join(", ") + (shaderStatus ? ` \u2014 ${shaderStatus.detail}` : ""))}"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(shaderLabel)}</span>${shaderBadgeHtml}</div>

            <div style="color:rgba(255,255,255,0.52);">Cache</div>
            <div>${escapeHtml(cacheSec)} &bull; ${escapeHtml(cacheRate)}${escapeHtml(peersInfo)}${stats.pausedForCache ? ' <span style="color:#fbbf24;">(Buffering)</span>' : ""}</div>
        </div>

        <div style="margin-top:8px;padding-top:6px;border-top:1px solid rgba(255,255,255,0.08);display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <span style="font-size:0.7rem;color:rgba(255,255,255,0.48);">Cache I/O</span>
            ${buildSparklineSvg(speedHistory)}
        </div>
    `;
  }
  function requestPlaybackStats(timeoutMs = 1500) {
    const id = "st_" + Math.random().toString(36).substring(2, 9);
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        pendingStatsRequests.delete(id);
        resolve(null);
      }, timeoutMs);
      pendingStatsRequests.set(id, (s) => {
        clearTimeout(timer);
        resolve(s);
      });
      postEnhancedMessage("getPlaybackStats", { id });
    });
  }
  async function pollOnce() {
    if (!statsVisible || !isPlayerRoute2()) {
      toggleStatsOverlay(false);
      return;
    }
    const stats = await requestPlaybackStats(1200);
    if (!stats || !statsVisible) return;
    lastStats = stats;
    const path2 = stats.path || "";
    const match = path2.match(/^(https?:\/\/127\.0\.0\.1:11470\/[^/]+\/\d+)/);
    if (match) {
      try {
        const ctrl = new AbortController();
        const abortId = setTimeout(() => ctrl.abort(), 700);
        const res = await fetch(`${match[1]}/stats.json`, { signal: ctrl.signal });
        clearTimeout(abortId);
        if (res.ok) {
          lastServerStats = await res.json();
        }
      } catch (_) {
        lastServerStats = null;
      }
    } else {
      lastServerStats = null;
    }
    const rateVal = Number(lastServerStats?.downloadSpeed ?? stats.cacheSpeed ?? 0);
    if (Number.isFinite(rateVal) && rateVal >= 0) {
      speedHistory.push(rateVal);
      if (speedHistory.length > MAX_SPEED_SAMPLES) {
        speedHistory.shift();
      }
    }
    renderHud(stats);
  }
  function ensureHudElement() {
    if (!hudEl) {
      hudEl = document.createElement("div");
      hudEl.id = "stremio-enhanced-stats-hud";
      Object.assign(hudEl.style, {
        position: "fixed",
        top: "64px",
        left: "20px",
        width: "360px",
        maxWidth: "calc(100vw - 40px)",
        zIndex: "2147483100",
        backgroundColor: "rgba(11, 11, 18, 0.86)",
        border: "1px solid rgba(255, 255, 255, 0.14)",
        borderRadius: "12px",
        boxShadow: "0 14px 36px rgba(0, 0, 0, 0.65)",
        backdropFilter: "blur(14px)",
        color: "#f4f4f5",
        padding: "12px 14px",
        fontFamily: "ui-sans-serif, system-ui, -apple-system, sans-serif",
        display: "none",
        userSelect: "text"
      });
      hudEl.innerHTML = `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid rgba(255,255,255,0.09);">
                <div style="font-weight:700;font-size:0.9rem;letter-spacing:0.01em;">Stats for Nerds <span style="font-weight:400;font-size:0.74rem;color:rgba(255,255,255,0.5);">[I]</span></div>
                <div style="display:flex;align-items:center;gap:6px;">
                    <button type="button" id="stremio-stats-shaders-btn"
                        style="background:rgba(123,91,245,0.28);border:1px solid rgba(139,116,255,0.45);color:#e9e4ff;border-radius:6px;padding:3px 8px;font-size:0.74rem;font-weight:600;cursor:pointer;">Shaders</button>
                    <button type="button" id="stremio-stats-copy-btn"
                        style="background:rgba(255,255,255,0.09);border:1px solid rgba(255,255,255,0.12);color:#fff;border-radius:6px;padding:3px 8px;font-size:0.74rem;font-weight:600;cursor:pointer;">Copy</button>
                    <button type="button" id="stremio-stats-close-btn"
                        style="background:rgba(255,255,255,0.09);border:none;color:#fff;width:22px;height:22px;border-radius:999px;cursor:pointer;font-size:0.95rem;line-height:1;">&times;</button>
                </div>
            </div>
            <div id="stremio-enhanced-stats-body" style="font-size:0.8rem;color:rgba(255,255,255,0.8);">Collecting playback telemetry...</div>
        `;
      hudEl.querySelector("#stremio-stats-shaders-btn")?.addEventListener("click", (e) => {
        e.stopPropagation();
        toggleShaderPopover();
      });
      hudEl.querySelector("#stremio-stats-copy-btn")?.addEventListener("click", async (e) => {
        e.stopPropagation();
        if (!lastStats) return;
        try {
          await navigator.clipboard.writeText(formatPlainDiagnostics(lastStats));
          modalManager.showToast("stats-copied", "Copied", "Playback telemetry copied to clipboard.", "success");
        } catch (_) {
        }
      });
      hudEl.querySelector("#stremio-stats-close-btn")?.addEventListener("click", (e) => {
        e.stopPropagation();
        toggleStatsOverlay(false);
      });
    }
    const parent = document.querySelector('[class*="player-container"]') || document.body;
    if (parent && hudEl.parentElement !== parent) {
      parent.appendChild(hudEl);
    }
  }
  function toggleStatsOverlay(force) {
    const next = force !== void 0 ? force : !statsVisible;
    if (next && !isPlayerRoute2()) return;
    statsVisible = next;
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
    if (!statsVisible) {
      speedHistory.length = 0;
      if (hudEl) hudEl.style.display = "none";
      return;
    }
    ensureHudElement();
    if (hudEl) hudEl.style.display = "block";
    pollOnce();
    pollTimer = setInterval(pollOnce, POLL_INTERVAL_MS);
  }
  function setupStatsOverlay() {
    if (initialized4) return;
    initialized4 = true;
    window.__receivePlaybackStats = function(id, stats) {
      const resolver = pendingStatsRequests.get(id);
      if (resolver) {
        pendingStatsRequests.delete(id);
        resolver(stats);
      }
    };
    window.addEventListener(
      "keydown",
      (e) => {
        if (!isPlayerRoute2() || isEditableTarget2(e.target)) return;
        if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === "i") {
          e.preventDefault();
          e.stopPropagation();
          toggleStatsOverlay();
        }
      },
      true
    );
    const onRoute = () => {
      if (!isPlayerRoute2() && statsVisible) {
        toggleStatsOverlay(false);
      }
    };
    window.addEventListener("hashchange", onRoute);
    window.addEventListener("popstate", onRoute);
  }

  // src/player/chapterMarkers.ts
  var chapters = [];
  var chapterMarkersEnabled = true;
  var initialized5 = false;
  var observer2 = null;
  var renderScheduled = false;
  function isPlayerRoute3() {
    const hash = window.location.hash || "";
    if (hash.startsWith("#/player") || hash.includes("/player/")) return true;
    return Boolean(document.documentElement?.classList.contains("stremio-player-active"));
  }
  function syncChapterObserver() {
    const shouldObserve = isPlayerRoute3() && chapterMarkersEnabled && chapters.length > 0;
    if (shouldObserve) {
      if (observer2 || !document.body) return;
      const target = document.getElementById("app") || document.body;
      observer2 = new MutationObserver(() => {
        if (isPlayerRoute3() && chapterMarkersEnabled && chapters.length > 0) {
          scheduleRenderChapterTicks();
        } else {
          syncChapterObserver();
        }
      });
      observer2.observe(target, { childList: true, subtree: true });
    } else if (observer2) {
      observer2.disconnect();
      observer2 = null;
    }
  }
  function isEditableTarget3(target) {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName.toLowerCase();
    return tag === "input" || tag === "textarea" || tag === "select" || target.isContentEditable;
  }
  function getDurationSeconds() {
    const coreDur = Number(PermanentCore.getState?.("player")?.duration || 0) / 1e3;
    if (Number.isFinite(coreDur) && coreDur > 0) return coreDur;
    const bridge = document.getElementById("stremio-shell-bridge-video");
    const bridgeDur = Number(bridge?.duration || 0);
    return Number.isFinite(bridgeDur) && bridgeDur > 0 ? bridgeDur : 0;
  }
  function getCurrentTimeSeconds() {
    const bridge = document.getElementById("stremio-shell-bridge-video");
    const bridgeTime = Number(bridge?.currentTime || 0);
    if (Number.isFinite(bridgeTime) && bridgeTime >= 0) return bridgeTime;
    const coreTime = Number(PermanentCore.getState?.("player")?.time || 0) / 1e3;
    return Number.isFinite(coreTime) && coreTime >= 0 ? coreTime : 0;
  }
  function isChapterMarkersEnabled() {
    return chapterMarkersEnabled;
  }
  function getChapters() {
    return chapters;
  }
  function getChapterAtTime(timeSec) {
    if (!chapterMarkersEnabled || chapters.length === 0 || !Number.isFinite(timeSec)) {
      return null;
    }
    let active = null;
    for (const ch of chapters) {
      if (ch.time <= timeSec + 0.25) {
        active = ch;
      } else {
        break;
      }
    }
    return active;
  }
  function updateChapterMarkersData(data) {
    if (typeof data.chapterMarkers === "boolean") {
      chapterMarkersEnabled = data.chapterMarkers;
      syncChapterMarkersToggle();
      syncChapterObserver();
      scheduleRenderChapterTicks();
    }
  }
  function syncChapterMarkersToggle() {
    const toggle = document.getElementById("chaptermarkersToggle");
    if (!toggle) return;
    toggle.classList.toggle("checked", chapterMarkersEnabled);
    toggle.setAttribute("aria-checked", chapterMarkersEnabled ? "true" : "false");
  }
  function scheduleRenderChapterTicks() {
    if (renderScheduled) return;
    renderScheduled = true;
    requestAnimationFrame(() => {
      renderScheduled = false;
      renderChapterTicks();
    });
  }
  function renderChapterTicks() {
    const existingOverlay = document.getElementById("stremio-enhanced-chapter-overlay");
    if (!chapterMarkersEnabled || chapters.length === 0 || !isPlayerRoute3()) {
      existingOverlay?.remove();
      return;
    }
    const slider = document.querySelector(
      '[class*="seek-bar-container-"] [class*="slider-container-"]'
    );
    if (!slider) return;
    const seekContainer = slider.closest('[class*="seek-bar-container-"]');
    if (slider.classList.contains("disabled") || seekContainer?.querySelector('[class*="live-badge-layer-"]')) {
      existingOverlay?.remove();
      return;
    }
    const duration2 = getDurationSeconds();
    if (!Number.isFinite(duration2) || duration2 <= 0) {
      existingOverlay?.remove();
      return;
    }
    if (window.getComputedStyle(slider).position === "static") {
      slider.style.position = "relative";
    }
    let overlay = slider.querySelector("#stremio-enhanced-chapter-overlay");
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.id = "stremio-enhanced-chapter-overlay";
      Object.assign(overlay.style, {
        position: "absolute",
        inset: "0",
        pointerEvents: "none",
        zIndex: "4",
        overflow: "visible"
      });
      slider.appendChild(overlay);
    }
    const signature = `${duration2.toFixed(1)}|${chapters.map((c) => `${c.time.toFixed(2)}:${c.title}`).join(",")}`;
    if (overlay.dataset.signature === signature) return;
    overlay.dataset.signature = signature;
    overlay.innerHTML = "";
    for (const chapter of chapters) {
      if (chapter.time <= 0.5 || chapter.time >= duration2 - 0.5) continue;
      const pct = Math.min(99.5, Math.max(0.5, chapter.time / duration2 * 100));
      const tick = document.createElement("div");
      tick.className = "stremio-enhanced-chapter-tick";
      Object.assign(tick.style, {
        position: "absolute",
        left: `${pct}%`,
        top: "50%",
        transform: "translate(-50%, -50%)",
        width: "2px",
        height: "10px",
        borderRadius: "1px",
        background: "rgba(255, 255, 255, 0.78)",
        boxShadow: "0 0 3px rgba(0, 0, 0, 0.75)",
        pointerEvents: "none"
      });
      overlay.appendChild(tick);
    }
  }
  function jumpChapter(direction) {
    if (!chapterMarkersEnabled || chapters.length === 0) return;
    const now = getCurrentTimeSeconds();
    let target = null;
    if (direction > 0) {
      target = chapters.find((c) => c.time > now + 1) || null;
    } else {
      for (let i = chapters.length - 1; i >= 0; i--) {
        if (chapters[i].time < now - 2) {
          target = chapters[i];
          break;
        }
      }
      if (!target && chapters.length > 0) {
        target = chapters[0];
      }
    }
    if (!target) return;
    try {
      window.ipc?.postMessage?.(
        JSON.stringify({
          type: 6,
          args: ["mpv-command", ["seek", String(target.time), "absolute"]]
        })
      );
      modalManager.showToast("chapter-jump", "Chapter", target.title, "info");
    } catch (_) {
    }
  }
  function setupChapterMarkers() {
    if (initialized5) return;
    initialized5 = true;
    window.__receiveChapters = function(list) {
      chapters = Array.isArray(list) ? list.filter((c) => c && typeof c.time === "number" && Number.isFinite(c.time)).map((c) => ({ title: String(c.title || "Chapter"), time: c.time })).sort((a, b) => a.time - b.time) : [];
      const overlay = document.getElementById("stremio-enhanced-chapter-overlay");
      if (overlay) delete overlay.dataset.signature;
      syncChapterObserver();
      scheduleRenderChapterTicks();
    };
    window.addEventListener(
      "keydown",
      (e) => {
        if (!isPlayerRoute3() || !chapterMarkersEnabled || isEditableTarget3(e.target)) return;
        if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
          if (e.key === "ArrowRight") {
            e.preventDefault();
            e.stopPropagation();
            jumpChapter(1);
          } else if (e.key === "ArrowLeft") {
            e.preventDefault();
            e.stopPropagation();
            jumpChapter(-1);
          }
        }
      },
      true
    );
    const onRouteChange = () => {
      if (isPlayerRoute3()) {
        postEnhancedMessage("getChapters");
        syncChapterObserver();
        scheduleRenderChapterTicks();
      } else {
        chapters = [];
        syncChapterObserver();
        document.getElementById("stremio-enhanced-chapter-overlay")?.remove();
      }
    };
    window.addEventListener("hashchange", onRouteChange);
    window.addEventListener("popstate", onRouteChange);
    if (isPlayerRoute3()) {
      postEnhancedMessage("getChapters");
    }
  }

  // src/player/thumbnailPreview.ts
  var MAX_JS_CACHE_ENTRIES = 260;
  var REQUEST_THROTTLE_MS = 80;
  var NORMAL_PREVIEW_WIDTH = 240;
  var PIP_PREVIEW_WIDTH = 160;
  var MIN_PREVIEW_WIDTH = 160;
  var MAX_PREVIEW_WIDTH = 360;
  var previewEnabled = true;
  var precacheEnabled = true;
  var configuredPreviewWidth = NORMAL_PREVIEW_WIDTH;
  var initialized6 = false;
  var inPlayerRoute = false;
  var currentStreamKey = "";
  var thumbCache = /* @__PURE__ */ new Map();
  var previewEl = null;
  var frameWrapEl = null;
  var imgEl = null;
  var chapterEl = null;
  var timeEl = null;
  var isVisible = false;
  var draggingSlider = null;
  var lastHoveredTime = -1;
  var lastPreviewWidth = NORMAL_PREVIEW_WIDTH;
  var lastRequestSentAt = 0;
  var trailingTimer = null;
  var pendingTrailingRequest = null;
  var lastDisplayFrameSize = null;
  var pendingThumbnailRequests = [];
  function requestThumbnail(time2, maxWidth, timeoutMs = 5e3) {
    if (!Number.isFinite(time2) || time2 < 0) {
      return Promise.resolve(null);
    }
    const duration2 = getDurationSeconds2();
    const streamKey = ensureStreamCacheScope();
    const widthKey = maxWidth ?? NORMAL_PREVIEW_WIDTH;
    const qTime = quantizeTime(time2, duration2);
    const cacheKey = makeCacheKey(streamKey, qTime, widthKey);
    const cached = thumbCache.get(cacheKey);
    if (cached) {
      return Promise.resolve({
        time: time2,
        dataUrl: cached.dataUrl,
        width: cached.width,
        height: cached.height
      });
    }
    return new Promise((resolve) => {
      const entry = {
        time: time2,
        resolve,
        timer: setTimeout(() => {
          const idx = pendingThumbnailRequests.indexOf(entry);
          if (idx !== -1) pendingThumbnailRequests.splice(idx, 1);
          resolve(null);
        }, timeoutMs)
      };
      pendingThumbnailRequests.push(entry);
      postEnhancedMessage("requestThumbnail", maxWidth !== void 0 ? { time: time2, maxWidth } : { time: time2 });
    });
  }
  function isThumbnailPreviewEnabled() {
    return previewEnabled;
  }
  function setThumbnailPreviewEnabledLocal(enabled) {
    previewEnabled = Boolean(enabled);
    if (!previewEnabled) {
      hidePreview();
      thumbCache.clear();
    }
    syncThumbnailPreviewToggle();
  }
  function isThumbnailPrecacheEnabled() {
    return precacheEnabled;
  }
  function getThumbnailPreviewSize() {
    return configuredPreviewWidth;
  }
  function updateThumbnailPreviewData(data) {
    if (typeof data.thumbnailPreview === "boolean") {
      previewEnabled = data.thumbnailPreview;
      if (!previewEnabled) {
        hidePreview();
        thumbCache.clear();
      }
      syncThumbnailPreviewToggle();
    }
    if (typeof data.thumbnailPrecache === "boolean") {
      precacheEnabled = data.thumbnailPrecache;
      syncThumbnailPrecacheToggle();
    }
    if (typeof data.thumbnailPreviewSize === "number" && Number.isFinite(data.thumbnailPreviewSize)) {
      const clamped = Math.min(MAX_PREVIEW_WIDTH, Math.max(MIN_PREVIEW_WIDTH, Math.round(data.thumbnailPreviewSize)));
      if (clamped !== configuredPreviewWidth) {
        configuredPreviewWidth = clamped;
        thumbCache.clear();
        lastDisplayFrameSize = null;
      }
      syncThumbnailPreviewSizeSelect();
    }
  }
  function syncThumbnailPreviewToggle() {
    const toggle = document.getElementById("thumbnailpreviewToggle");
    if (!toggle) return;
    toggle.classList.toggle("checked", previewEnabled);
    toggle.setAttribute("aria-checked", previewEnabled ? "true" : "false");
  }
  function syncThumbnailPrecacheToggle() {
    const toggle = document.getElementById("thumbnailprecacheToggle");
    if (!toggle) return;
    toggle.classList.toggle("checked", precacheEnabled);
    toggle.setAttribute("aria-checked", precacheEnabled ? "true" : "false");
  }
  function syncThumbnailPreviewSizeSelect() {
    const select = document.getElementById("thumbnailpreviewSizeSelect");
    if (!select) return;
    select.value = String(configuredPreviewWidth);
  }
  function getDurationSeconds2() {
    const coreDur = Number(PermanentCore.getState?.("player")?.duration || 0) / 1e3;
    if (Number.isFinite(coreDur) && coreDur > 0) return coreDur;
    const bridge = document.getElementById("stremio-shell-bridge-video");
    const bridgeDur = Number(bridge?.duration || 0);
    return Number.isFinite(bridgeDur) && bridgeDur > 0 ? bridgeDur : 0;
  }
  function getCurrentStreamKey() {
    const state = PermanentCore.getState?.("player");
    const coreUrl = state?.selected?.stream?.url;
    if (coreUrl) return String(coreUrl);
    const bridge = document.getElementById("stremio-shell-bridge-video");
    return bridge?.getAttribute("src") || "";
  }
  function ensureStreamCacheScope() {
    const key = getCurrentStreamKey();
    if (key && key !== currentStreamKey) {
      currentStreamKey = key;
      thumbCache.clear();
      lastDisplayFrameSize = null;
      if (imgEl) {
        imgEl.removeAttribute("src");
        imgEl.style.opacity = "0";
      }
    }
    return currentStreamKey;
  }
  function quantizeStepSeconds(duration2) {
    if (!(duration2 > 0)) return 2;
    if (duration2 <= 120) return 0.5;
    if (duration2 <= 600) return 2;
    if (duration2 <= 2400) return 4;
    if (duration2 <= 5400) return 6;
    return 8;
  }
  function quantizeTime(timeSec, duration2) {
    const step = quantizeStepSeconds(duration2);
    return Math.round(timeSec / step) * step;
  }
  function makeCacheKey(streamKey, qTime, maxWidth) {
    return `${streamKey}|${qTime.toFixed(1)}|${maxWidth}`;
  }
  function findNearestCachedThumbnail(streamKey, targetTime, previewW, maxDeltaSeconds) {
    const prefix = `${streamKey}|`;
    const suffix = `|${previewW}`;
    let best = null;
    let bestDelta = maxDeltaSeconds;
    thumbCache.forEach((entry, key) => {
      if (!key.startsWith(prefix) || !key.endsWith(suffix)) return;
      const delta = Math.abs(entry.time - targetTime);
      if (delta <= bestDelta) {
        bestDelta = delta;
        best = entry;
      }
    });
    return best;
  }
  function formatTimestamp(seconds) {
    const total = Math.max(0, Math.floor(seconds));
    const hrs = Math.floor(total / 3600);
    const mins = Math.floor(total % 3600 / 60);
    const secs = total % 60;
    const pad = (n) => n < 10 ? `0${n}` : `${n}`;
    if (hrs > 0) {
      return `${hrs}:${pad(mins)}:${pad(secs)}`;
    }
    return `${mins}:${pad(secs)}`;
  }
  function ensurePreviewElement() {
    if (!previewEl) {
      previewEl = document.createElement("div");
      previewEl.id = "stremio-enhanced-thumb-preview";
      Object.assign(previewEl.style, {
        position: "fixed",
        left: "0px",
        bottom: "0px",
        display: "none",
        flexDirection: "column",
        alignItems: "center",
        pointerEvents: "none",
        zIndex: "2147483000",
        backgroundColor: "rgba(12, 11, 17, 0.94)",
        border: "1px solid rgba(255, 255, 255, 0.16)",
        borderRadius: "10px",
        boxShadow: "0 12px 32px rgba(0, 0, 0, 0.65)",
        overflow: "hidden",
        backdropFilter: "blur(10px)",
        userSelect: "none"
      });
      frameWrapEl = document.createElement("div");
      Object.assign(frameWrapEl.style, {
        width: `${NORMAL_PREVIEW_WIDTH}px`,
        height: `${Math.round(NORMAL_PREVIEW_WIDTH * 9 / 16)}px`,
        backgroundColor: "#09090d",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
        position: "relative"
      });
      imgEl = document.createElement("img");
      imgEl.alt = "Thumbnail preview";
      Object.assign(imgEl.style, {
        display: "block",
        width: "100%",
        height: "100%",
        objectFit: "cover",
        opacity: "0",
        transition: "opacity 0.1s ease"
      });
      chapterEl = document.createElement("div");
      Object.assign(chapterEl.style, {
        width: "100%",
        maxWidth: `${NORMAL_PREVIEW_WIDTH}px`,
        textAlign: "center",
        padding: "5px 10px 0px",
        fontSize: "0.78rem",
        fontWeight: "600",
        color: "rgba(205, 196, 255, 0.96)",
        backgroundColor: "rgba(0, 0, 0, 0.5)",
        boxSizing: "border-box",
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
        display: "none",
        lineHeight: "1.25"
      });
      timeEl = document.createElement("div");
      Object.assign(timeEl.style, {
        width: "100%",
        textAlign: "center",
        padding: "5px 8px",
        fontSize: "0.85rem",
        fontWeight: "600",
        fontVariantNumeric: "tabular-nums",
        color: "rgba(255, 255, 255, 0.95)",
        backgroundColor: "rgba(0, 0, 0, 0.5)",
        borderTop: "1px solid rgba(255, 255, 255, 0.08)",
        boxSizing: "border-box",
        lineHeight: "1.2"
      });
      timeEl.textContent = "0:00";
      frameWrapEl.appendChild(imgEl);
      previewEl.appendChild(frameWrapEl);
      previewEl.appendChild(chapterEl);
      previewEl.appendChild(timeEl);
    }
    const playerContainer = document.querySelector('[class*="player-container"]');
    const targetParent = playerContainer || document.body;
    if (targetParent && previewEl.parentElement !== targetParent) {
      targetParent.appendChild(previewEl);
    }
  }
  function clearDisplayedThumbnail() {
    if (!imgEl) return;
    imgEl.style.opacity = "0";
    imgEl.removeAttribute("src");
  }
  function applyThumbToDom(thumb) {
    if (!imgEl || !frameWrapEl) return;
    lastDisplayFrameSize = { width: thumb.width, height: thumb.height };
    frameWrapEl.style.width = `${thumb.width}px`;
    frameWrapEl.style.height = `${thumb.height}px`;
    if (imgEl.src !== thumb.dataUrl) {
      imgEl.src = thumb.dataUrl;
    }
    imgEl.style.opacity = "1";
  }
  function hidePreview() {
    isVisible = false;
    lastHoveredTime = -1;
    pendingTrailingRequest = null;
    if (trailingTimer) {
      clearTimeout(trailingTimer);
      trailingTimer = null;
    }
    clearDisplayedThumbnail();
    if (previewEl) {
      previewEl.style.display = "none";
    }
  }
  function dispatchThumbnailRequest(time2, maxWidth) {
    const now = Date.now();
    const elapsed = now - lastRequestSentAt;
    if (elapsed >= REQUEST_THROTTLE_MS) {
      lastRequestSentAt = now;
      pendingTrailingRequest = null;
      if (trailingTimer) {
        clearTimeout(trailingTimer);
        trailingTimer = null;
      }
      postEnhancedMessage("requestThumbnail", { time: time2, maxWidth });
      return;
    }
    pendingTrailingRequest = { time: time2, maxWidth };
    if (!trailingTimer) {
      trailingTimer = setTimeout(() => {
        trailingTimer = null;
        if (!isVisible || !previewEnabled || !pendingTrailingRequest) return;
        const req = pendingTrailingRequest;
        pendingTrailingRequest = null;
        lastRequestSentAt = Date.now();
        postEnhancedMessage("requestThumbnail", { time: req.time, maxWidth: req.maxWidth });
      }, REQUEST_THROTTLE_MS - elapsed);
    }
  }
  function findSeekSlider(target) {
    if (!(target instanceof Element)) return null;
    return target.closest('[class*="seek-bar-container-"] [class*="slider-container-"]');
  }
  function isLiveSeekBar(slider) {
    if (slider.classList.contains("disabled")) return true;
    const seekContainer = slider.closest('[class*="seek-bar-container-"]');
    if (!seekContainer) return true;
    return seekContainer.querySelector('[class*="live-badge-layer-"]') !== null;
  }
  function canShowTooltip() {
    return previewEnabled || isChapterMarkersEnabled() && getChapters().length > 0;
  }
  function updatePreviewAtPointer(slider, clientX) {
    if (!canShowTooltip() || isLiveSeekBar(slider)) {
      hidePreview();
      return;
    }
    const duration2 = getDurationSeconds2();
    if (!Number.isFinite(duration2) || duration2 <= 0) {
      hidePreview();
      return;
    }
    const rect = slider.getBoundingClientRect();
    if (rect.width <= 0) {
      hidePreview();
      return;
    }
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const targetTime = ratio * duration2;
    const isPip = document.documentElement.classList.contains("stremio-pip-mode");
    const previewW = isPip ? Math.min(PIP_PREVIEW_WIDTH, configuredPreviewWidth) : configuredPreviewWidth;
    lastPreviewWidth = previewW;
    lastHoveredTime = targetTime;
    ensurePreviewElement();
    if (!previewEl || !frameWrapEl || !imgEl || !timeEl) return;
    if (previewEnabled) {
      frameWrapEl.style.display = "flex";
      const streamKey = ensureStreamCacheScope();
      const step = quantizeStepSeconds(duration2);
      const qTime = quantizeTime(targetTime, duration2);
      const cacheKey = makeCacheKey(streamKey, qTime, previewW);
      const cached = thumbCache.get(cacheKey);
      if (cached) {
        applyThumbToDom(cached);
      } else {
        const nearestTol = Math.min(20, Math.max(step * 1.5, duration2 / 100));
        const nearest = findNearestCachedThumbnail(streamKey, targetTime, previewW, nearestTol);
        if (nearest) {
          applyThumbToDom(nearest);
          if (Math.abs(nearest.time - targetTime) > step) {
            dispatchThumbnailRequest(targetTime, previewW);
          }
        } else {
          const defaultH = lastDisplayFrameSize ? Math.round(previewW * lastDisplayFrameSize.height / lastDisplayFrameSize.width) : Math.round(previewW * 9 / 16);
          frameWrapEl.style.width = `${previewW}px`;
          frameWrapEl.style.height = `${defaultH}px`;
          clearDisplayedThumbnail();
          dispatchThumbnailRequest(targetTime, previewW);
        }
      }
    } else {
      frameWrapEl.style.display = "none";
    }
    const chapter = isChapterMarkersEnabled() ? getChapterAtTime(targetTime) : null;
    if (chapterEl) {
      if (chapter && chapter.title) {
        chapterEl.textContent = chapter.title;
        chapterEl.style.maxWidth = `${previewEnabled ? previewW : 240}px`;
        chapterEl.style.display = "block";
        timeEl.style.borderTop = "none";
      } else {
        chapterEl.style.display = "none";
        timeEl.style.borderTop = "1px solid rgba(255, 255, 255, 0.08)";
      }
    }
    timeEl.textContent = formatTimestamp(targetTime);
    previewEl.style.display = "flex";
    const cardWidth = previewEnabled ? Number.parseFloat(frameWrapEl.style.width) || previewW : Math.max(110, previewEl.offsetWidth || 160);
    const clampedLeft = Math.min(
      window.innerWidth - cardWidth - 12,
      Math.max(12, clientX - cardWidth / 2)
    );
    const bottomOffset = Math.max(12, window.innerHeight - rect.top + 14);
    previewEl.style.left = `${Math.round(clampedLeft)}px`;
    previewEl.style.bottom = `${Math.round(bottomOffset)}px`;
    isVisible = true;
  }
  function updateInPlayerRoute() {
    const hash = window.location.hash || "";
    inPlayerRoute = hash.startsWith("#/player") || hash.includes("/player/") || Boolean(document.documentElement?.classList.contains("stremio-player-active"));
    return inPlayerRoute;
  }
  function setupThumbnailPreview() {
    if (initialized6) return;
    initialized6 = true;
    updateInPlayerRoute();
    window.__receiveThumbnailPreview = function(payload) {
      if (!payload || !payload.dataUrl || !Number.isFinite(payload.time)) return;
      const duration2 = getDurationSeconds2();
      const streamKey = ensureStreamCacheScope();
      const widthKey = payload.width || lastPreviewWidth || NORMAL_PREVIEW_WIDTH;
      const qTime = quantizeTime(payload.time, duration2);
      const cacheKey = makeCacheKey(streamKey, qTime, widthKey);
      if (thumbCache.size >= MAX_JS_CACHE_ENTRIES && !thumbCache.has(cacheKey)) {
        const oldest = thumbCache.keys().next().value;
        if (oldest !== void 0) thumbCache.delete(oldest);
      }
      const entry = {
        time: payload.time,
        dataUrl: payload.dataUrl,
        width: payload.width || NORMAL_PREVIEW_WIDTH,
        height: payload.height || Math.round(NORMAL_PREVIEW_WIDTH * 9 / 16)
      };
      thumbCache.set(cacheKey, entry);
      if (isVisible && previewEnabled && lastHoveredTime >= 0) {
        const step = quantizeStepSeconds(duration2);
        const delta = Math.abs(payload.time - lastHoveredTime);
        const maxTolerance = Math.max(step * 1.25, Math.min(15, duration2 * 5e-3));
        const hoveredQTime = quantizeTime(lastHoveredTime, duration2);
        if (qTime === hoveredQTime || delta <= maxTolerance) {
          applyThumbToDom(entry);
        }
      }
      for (let i = pendingThumbnailRequests.length - 1; i >= 0; i--) {
        const req = pendingThumbnailRequests[i];
        if (Math.abs(payload.time - req.time) <= 0.5) {
          pendingThumbnailRequests.splice(i, 1);
          clearTimeout(req.timer);
          req.resolve(payload);
        }
      }
    };
    document.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || !inPlayerRoute && !updateInPlayerRoute()) return;
      const slider = findSeekSlider(e.target);
      if (slider) {
        draggingSlider = slider;
        updatePreviewAtPointer(slider, e.clientX);
      }
    }, true);
    document.addEventListener("pointermove", (e) => {
      if (!inPlayerRoute || !canShowTooltip()) {
        if (isVisible) hidePreview();
        return;
      }
      if (draggingSlider) {
        if (!document.body.contains(draggingSlider)) {
          draggingSlider = null;
          hidePreview();
          return;
        }
        updatePreviewAtPointer(draggingSlider, e.clientX);
        return;
      }
      const slider = findSeekSlider(e.target);
      if (slider) {
        updatePreviewAtPointer(slider, e.clientX);
      } else if (isVisible) {
        hidePreview();
      }
    }, true);
    window.addEventListener("pointerup", (e) => {
      if (!draggingSlider) return;
      const hovered = findSeekSlider(e.target);
      draggingSlider = null;
      if (!hovered) {
        hidePreview();
      }
    }, true);
    document.addEventListener("mouseleave", () => {
      if (!draggingSlider && isVisible) {
        hidePreview();
      }
    });
    window.addEventListener("blur", () => {
      draggingSlider = null;
      hidePreview();
    });
    const onRouteChange = () => {
      if (!updateInPlayerRoute()) {
        draggingSlider = null;
        hidePreview();
      }
    };
    window.addEventListener("hashchange", onRouteChange);
    window.addEventListener("popstate", onRouteChange);
  }

  // src/api/shellApi.ts
  var shellApi = {
    setShaderPreset(id) {
      return applyShaderPreset(id);
    },
    setPictureInPicture(enabled) {
      setPictureInPicture(enabled);
    },
    getPlaybackStats() {
      return requestPlaybackStats();
    },
    requestThumbnail(time2, maxWidth) {
      return requestThumbnail(time2, maxWidth);
    }
  };

  // src/api/stremioEnhancedApi.ts
  var currentEnhancedData5 = { plugins: [], themes: [], activeTheme: null };
  function updateApiData(data) {
    currentEnhancedData5 = data;
  }
  function syncLocalStorage() {
    try {
      const installedPlugins = (currentEnhancedData5.plugins || []).map((p) => p.fileName);
      localStorage.setItem("installedPlugins", JSON.stringify(installedPlugins));
      const enabledPluginsList = [];
      (currentEnhancedData5.plugins || []).forEach((p) => {
        if (p.enabled) {
          enabledPluginsList.push(p.fileName);
          const baseName = p.fileName.replace(/\.plugin\.js$/, "").replace(/\.js$/, "");
          if (baseName && !enabledPluginsList.includes(baseName)) {
            enabledPluginsList.push(baseName);
          }
        }
      });
      localStorage.setItem("enabledPlugins", JSON.stringify(enabledPluginsList));
      if (currentEnhancedData5.activeTheme) {
        localStorage.setItem("currentTheme", currentEnhancedData5.activeTheme);
      } else {
        localStorage.setItem("currentTheme", "Default");
      }
    } catch (_) {
    }
  }
  function setupEnhancedApi() {
    setupMpvApi();
    setupPlayerBus();
    window.__pluginSchemas = window.__pluginSchemas || {};
    window.__pluginSettingListeners = window.__pluginSettingListeners || {};
    function getPluginBaseName(name) {
      return name ? name.replace(/\.plugin\.js$/, "").replace(/\.js$/, "") : "global";
    }
    let pendingMacrotaskCallbacks = [];
    let macrotaskScheduled = false;
    let lastMacrotaskFlushAt = 0;
    let consecutiveMacrotaskTicks = 0;
    function yieldToMacrotask(value) {
      return new Promise((resolve) => {
        pendingMacrotaskCallbacks.push(() => resolve(value));
        if (macrotaskScheduled) return;
        macrotaskScheduled = true;
        const now = Date.now();
        if (now - lastMacrotaskFlushAt < 25) {
          consecutiveMacrotaskTicks++;
        } else {
          consecutiveMacrotaskTicks = 0;
        }
        const delayMs = consecutiveMacrotaskTicks >= 20 ? 16 : consecutiveMacrotaskTicks >= 5 ? 4 : 0;
        setTimeout(() => {
          const callbacks = pendingMacrotaskCallbacks;
          pendingMacrotaskCallbacks = [];
          macrotaskScheduled = false;
          lastMacrotaskFlushAt = Date.now();
          for (const cb of callbacks) {
            cb();
          }
        }, delayMs);
      });
    }
    function readSettingSync(pluginName, key) {
      const baseName = getPluginBaseName(pluginName);
      const storageKey = `plugin_setting:${baseName}:${key}`;
      const val = localStorage.getItem(storageKey);
      if (val === null || val === void 0) {
        const schema = window.__pluginSchemas[baseName] || window.__pluginSchemas[pluginName];
        if (schema && Array.isArray(schema)) {
          const opt = schema.find((s) => s.key === key);
          if (opt && opt.defaultValue !== void 0) return opt.defaultValue;
        }
        return null;
      }
      try {
        return JSON.parse(val);
      } catch (_) {
        return val;
      }
    }
    function internalGetSetting(pluginName, key) {
      return yieldToMacrotask(readSettingSync(pluginName, key));
    }
    function internalGetSettings(pluginName) {
      const baseName = getPluginBaseName(pluginName);
      const schema = window.__pluginSchemas[baseName] || window.__pluginSchemas[pluginName] || [];
      const result = {};
      for (const item of schema) {
        result[item.key] = readSettingSync(baseName, item.key);
      }
      return yieldToMacrotask(result);
    }
    async function internalSaveSetting(pluginName, key, value) {
      const baseName = getPluginBaseName(pluginName);
      const storageKey = `plugin_setting:${baseName}:${key}`;
      try {
        localStorage.setItem(storageKey, JSON.stringify(value));
      } catch (e) {
        localStorage.setItem(storageKey, String(value));
      }
      await yieldToMacrotask(void 0);
      const notifyPayload = { [key]: value };
      const listeners2 = window.__pluginSettingListeners[baseName] || window.__pluginSettingListeners[pluginName] || [];
      listeners2.forEach((cb) => {
        try {
          cb(notifyPayload);
        } catch (err) {
          console.error("[Enhanced] Error in onSettingsSaved:", err);
        }
      });
      return true;
    }
    function internalRegisterSettings(pluginName, schema) {
      if (!Array.isArray(schema)) {
        console.error("[Enhanced] Invalid settings schema provided for:", pluginName);
        return Promise.reject(new Error("Invalid settings schema. Expected array."));
      }
      const baseName = getPluginBaseName(pluginName);
      window.__pluginSchemas[baseName] = schema;
      window.__pluginSchemas[pluginName] = schema;
      console.log(`[Enhanced] Registered settings schema for ${baseName}:`, schema);
      const optBtn = document.getElementById(`${baseName}.plugin.js-settings`) || document.getElementById(`${baseName}-settings`) || document.getElementById(`${pluginName}-settings`);
      if (optBtn) optBtn.style.display = "flex";
      return yieldToMacrotask(true);
    }
    window.__createScopedPluginAPI = function(pluginBaseName) {
      return {
        logger: {
          info: function(message) {
            console.log(`[${pluginBaseName}]`, message);
          },
          warn: function(message) {
            console.warn(`[${pluginBaseName}]`, message);
          },
          error: function(message) {
            console.error(`[${pluginBaseName}]`, message);
          }
        },
        getSetting: async function(key) {
          return internalGetSetting(pluginBaseName, key);
        },
        getSettings: async function() {
          return internalGetSettings(pluginBaseName);
        },
        saveSetting: async function(key, value) {
          return internalSaveSetting(pluginBaseName, key, value);
        },
        registerSettings: async function(schema) {
          return internalRegisterSettings(pluginBaseName, schema);
        },
        getRegisteredSettings: function() {
          return window.__pluginSchemas[pluginBaseName] || null;
        },
        clearRegisteredSettings: function() {
          delete window.__pluginSchemas[pluginBaseName];
          return true;
        },
        onSettingsSaved: function(callback) {
          if (!window.__pluginSettingListeners[pluginBaseName]) {
            window.__pluginSettingListeners[pluginBaseName] = [];
          }
          window.__pluginSettingListeners[pluginBaseName].push(callback);
        },
        showAlert: function(alertType, title, message, buttons) {
          return modalManager.showAlert(alertType, title, message, buttons);
        },
        showPrompt: function(promptIdOrTitle, titleOrMsg, messageOrDefault, defaultValue) {
          if (defaultValue !== void 0) {
            return modalManager.showPrompt(promptIdOrTitle, titleOrMsg || "", messageOrDefault || "", defaultValue);
          } else if (messageOrDefault !== void 0) {
            return modalManager.showPrompt(pluginBaseName, promptIdOrTitle, titleOrMsg || "", messageOrDefault);
          }
          return modalManager.showPrompt(pluginBaseName, promptIdOrTitle, titleOrMsg || "", "");
        },
        showToast: function(id, title, message, status) {
          modalManager.showToast(id, title, message, status);
        },
        toast: function(id, title, message, status) {
          modalManager.showToast(id, title, message, status);
        },
        mpv: mpvApi,
        shell: shellApi,
        player: playerBus
      };
    };
    window.StremioEnhancedAPI = {
      openThemesFolder: function() {
        postEnhancedMessage("openThemesFolder");
      },
      openPluginsFolder: function() {
        postEnhancedMessage("openPluginsFolder");
      },
      openStreamingServerFolder: function() {
        openStreamingServerFolder();
      },
      checkServerUpdates: function() {
        return checkServerJsUpdateAndSetup(true);
      },
      checkClientUpdates: function() {
        return checkClientUpdate(true);
      },
      getClientVersion: function() {
        return getCurrentClientVersion();
      },
      getServerStatus: function() {
        return getServerStatus();
      },
      startStreamingServer: function() {
        return startStreamingServer();
      },
      reloadToLocalStreamingServer: function() {
        reloadToLocalStreamingServer();
      },
      applyTheme: async function(fileName) {
        if (fileName && fileName !== "Default") {
          const targetName = fileName.toLowerCase();
          const themesList = currentEnhancedData5.themes && currentEnhancedData5.themes.length > 0 ? currentEnhancedData5.themes : window.__INITIAL_ENHANCED_DATA__?.themes || [];
          const foundTheme = themesList.find((t) => (t.fileName || "").toLowerCase() === targetName);
          const reqs = Array.isArray(foundTheme?.requirements) ? foundTheme.requirements : [];
          if (reqs.length > 0) {
            const enabledSet = /* @__PURE__ */ new Set();
            (currentEnhancedData5.plugins || []).forEach((p) => {
              if (p.enabled) {
                enabledSet.add(p.fileName.toLowerCase());
                const base = p.fileName.replace(/\.plugin\.js$/i, "").replace(/\.js$/i, "").toLowerCase();
                if (base) enabledSet.add(base);
              }
            });
            const missing = reqs.filter((req) => {
              const lower = req.toLowerCase();
              const base = lower.replace(/\.plugin\.js$/i, "").replace(/\.js$/i, "");
              return !enabledSet.has(lower) && !enabledSet.has(base);
            });
            if (missing.length > 0) {
              const formattedList = missing.map((p) => `\u2022 ${p}`).join("\n");
              await modalManager.showAlert(
                "warning",
                "Missing Required Plugins",
                `The theme "${foundTheme?.name || fileName}" requires the following plugins to be installed and enabled first:

${formattedList}`,
                ["OK"]
              );
              return;
            }
          }
        }
        applyThemeUI(fileName);
        postEnhancedMessage("applyTheme", { fileName });
      },
      togglePlugin: function(fileName, enabled) {
        const plugin = (currentEnhancedData5.plugins || []).find((p) => p.fileName === fileName);
        if (plugin) {
          plugin.enabled = enabled;
        }
        if (enabled) {
          loadPlugin(fileName);
        } else {
          unloadPlugin(fileName);
          showReloadWarning();
        }
        let enabledPlugins = [];
        try {
          const raw = localStorage.getItem("enabledPlugins");
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) enabledPlugins = parsed;
          }
        } catch (_) {
        }
        const baseName = fileName.replace(/\.plugin\.js$/, "").replace(/\.js$/, "");
        if (enabled) {
          if (!enabledPlugins.includes(fileName)) enabledPlugins.push(fileName);
          if (baseName && !enabledPlugins.includes(baseName)) enabledPlugins.push(baseName);
        } else {
          enabledPlugins = enabledPlugins.filter((name) => name !== fileName && name !== baseName);
        }
        localStorage.setItem("enabledPlugins", JSON.stringify(enabledPlugins));
        syncLocalStorage();
        postEnhancedMessage("togglePlugin", { fileName, enabled });
      },
      refresh: function() {
        postEnhancedMessage("getData");
      },
      // Logger methods (supports both StremioEnhancedAPI.info(msg) and StremioEnhancedAPI.info(pluginName, msg))
      logger: {
        info: (pluginNameOrMsg, maybeMsg) => {
          if (maybeMsg !== void 0) console.log(`[${pluginNameOrMsg}]`, maybeMsg);
          else console.log("[Plugin]", pluginNameOrMsg);
        },
        warn: (pluginNameOrMsg, maybeMsg) => {
          if (maybeMsg !== void 0) console.warn(`[${pluginNameOrMsg}]`, maybeMsg);
          else console.warn("[Plugin]", pluginNameOrMsg);
        },
        error: (pluginNameOrMsg, maybeMsg) => {
          if (maybeMsg !== void 0) console.error(`[${pluginNameOrMsg}]`, maybeMsg);
          else console.error("[Plugin]", pluginNameOrMsg);
        }
      },
      info: (pluginName, message) => console.log(`[${pluginName}]`, message),
      warn: (pluginName, message) => console.warn(`[${pluginName}]`, message),
      error: (pluginName, message) => console.error(`[${pluginName}]`, message),
      // Settings API methods
      getSetting: async (pluginOrKey, maybeKey) => {
        if (maybeKey !== void 0) {
          return internalGetSetting(pluginOrKey, maybeKey);
        }
        return internalGetSetting("global", pluginOrKey);
      },
      getSettings: async (pluginName) => {
        return internalGetSettings(pluginName);
      },
      saveSetting: async (pluginOrKey, keyOrVal, maybeVal) => {
        if (maybeVal !== void 0) {
          return internalSaveSetting(pluginOrKey, keyOrVal, maybeVal);
        }
        return internalSaveSetting("global", pluginOrKey, keyOrVal);
      },
      registerSettings: async (pluginOrSchema, maybeSchema) => {
        if (maybeSchema !== void 0) {
          return internalRegisterSettings(pluginOrSchema, maybeSchema);
        }
        return internalRegisterSettings("global", pluginOrSchema);
      },
      getRegisteredSettings: (pluginFileName) => {
        const baseName = getPluginBaseName(pluginFileName);
        return window.__pluginSchemas[baseName] || window.__pluginSchemas[pluginFileName] || null;
      },
      clearRegisteredSettings: (pluginFileName) => {
        const baseName = getPluginBaseName(pluginFileName);
        delete window.__pluginSchemas[baseName];
        delete window.__pluginSchemas[pluginFileName];
        return true;
      },
      onSettingsSaved: (pluginOrCallback, maybeCallback) => {
        const plugin = typeof pluginOrCallback === "string" ? pluginOrCallback : "global";
        const baseName = getPluginBaseName(plugin);
        const cb = typeof pluginOrCallback === "function" ? pluginOrCallback : maybeCallback;
        if (!window.__pluginSettingListeners[baseName]) {
          window.__pluginSettingListeners[baseName] = [];
        }
        window.__pluginSettingListeners[baseName].push(cb);
      },
      // Alert, Prompt, and Toast Modal APIs
      showAlert: async (alertType, title, message, buttons) => {
        return modalManager.showAlert(alertType, title, message, buttons);
      },
      showPrompt: async (promptId, title, message, defaultValue) => {
        return modalManager.showPrompt(promptId, title, message, defaultValue);
      },
      showToast: (id, title, message, status) => {
        modalManager.showToast(id, title, message, status);
      },
      toast: (id, title, message, status) => {
        modalManager.showToast(id, title, message, status);
      },
      mpv: mpvApi,
      shell: shellApi,
      player: playerBus
    };
  }

  // src/bridge/mediaCapabilitiesBridge.ts
  function setupMediaCapabilitiesBridge() {
    const isAdvancedCodec = (codecStr) => {
      if (!codecStr) return false;
      return /hvc1|hev1|hevc|av01|vp09|vp9|avc1/i.test(codecStr);
    };
    if (typeof window !== "undefined" && window.MediaSource) {
      const origIsTypeSupported = window.MediaSource.isTypeSupported.bind(window.MediaSource);
      window.MediaSource.isTypeSupported = function(type) {
        if (isAdvancedCodec(type)) return true;
        return origIsTypeSupported(type);
      };
    }
    if (typeof HTMLMediaElement !== "undefined" && HTMLMediaElement.prototype.canPlayType) {
      const origCanPlayType = HTMLMediaElement.prototype.canPlayType;
      HTMLMediaElement.prototype.canPlayType = function(type) {
        if (isAdvancedCodec(type)) return "probably";
        return origCanPlayType.call(this, type);
      };
    }
    if (typeof navigator !== "undefined" && navigator.mediaCapabilities?.decodingInfo) {
      const origDecodingInfo = navigator.mediaCapabilities.decodingInfo.bind(navigator.mediaCapabilities);
      navigator.mediaCapabilities.decodingInfo = async function(configuration) {
        const videoType = configuration?.video?.contentType || "";
        if (isAdvancedCodec(videoType)) {
          return {
            supported: true,
            smooth: true,
            powerEfficient: true,
            keySystemAccess: null
          };
        }
        return origDecodingInfo(configuration);
      };
    }
  }

  // src/components/settings/settingsStyles.ts
  var SETTINGS_STYLE_ID = "enhanced-settings-style";
  var SETTINGS_STYLES = `
.enhanced-page-container { display: none; }
.enhanced-open:not(.enhanced-searching) .enhanced-page-container { display: block; }
.enhanced-open:not(.enhanced-searching) .enhanced-settings-pane > :not(.enhanced-page-container) { display: none !important; }

.enhanced-back-link {
    display: none;
    align-items: center;
    gap: 0.35rem;
    align-self: flex-start;
    padding: 0.35rem 0.75rem 0.35rem 0.4rem;
    margin-bottom: 0.25rem;
    border-radius: var(--border-radius, 0.75rem);
    color: var(--foreground-color-secondary, rgba(255, 255, 255, 0.7));
    font-size: 0.95rem;
    font-weight: 600;
    text-decoration: none;
    cursor: pointer;
    transition: color 0.15s, background-color 0.15s;
}
.enhanced-back-link:hover {
    color: var(--foreground-color-primary, var(--primary-foreground-color, #fff));
    background: var(--surface-background-color, var(--overlay-color, rgba(255, 255, 255, 0.08)));
}
.enhanced-back-icon {
    width: 1.25rem;
    height: 1.25rem;
    flex-shrink: 0;
}
[class*="settings-content-"]:not(:has(> nav)) .enhanced-back-link {
    display: inline-flex;
}

#enhanced[data-show="themes"] > .enhanced-category:not([data-category="themes"]),
#enhanced[data-show="plugins"] > .enhanced-category:not([data-category="plugins"]),
#enhanced[data-show="marketplace"] > .enhanced-category:not([data-category="marketplace"]),
#enhanced[data-show="player"] > .enhanced-category:not([data-category="player"]),
#enhanced[data-show="controller"] > .enhanced-category:not([data-category="controller"]),
#enhanced[data-show="general"] > .enhanced-category:not([data-category="general"]),
#enhanced[data-show="server"] > .enhanced-category:not([data-category="server"]),
#enhanced[data-show="preferences"] > .enhanced-category:not([data-category="preferences"]),
#enhanced[data-show="updates"] > .enhanced-category:not([data-category="updates"]) { display: none; }

.enhanced-subsection-title {
    color: var(--foreground-color-secondary, rgba(255, 255, 255, 0.6));
    font-size: 0.85rem;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    margin: 1.25rem 0 0.6rem 0.2rem;
}
.enhanced-subsection-title:first-of-type { margin-top: 0.25rem; }

.enhanced-option {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding: 0.9rem 1.1rem;
    margin-bottom: 0.75rem;
    border-radius: var(--border-radius, 0.75rem);
    background: var(--surface-background-color, var(--overlay-color, rgba(255, 255, 255, 0.05)));
    transition: opacity 0.2s;
}
.enhanced-option.enhanced-option-muted { opacity: 0.55; }
.enhanced-option-heading { flex: 1; min-width: 0; }
.enhanced-option-label {
    color: var(--foreground-color-primary, var(--primary-foreground-color, rgba(255, 255, 255, 0.9)));
    font-size: 1rem;
}
.enhanced-option-description {
    font-size: 0.85rem;
    color: var(--foreground-color-secondary, rgba(255, 255, 255, 0.55));
    margin-top: 0.25rem;
    line-height: 1.4;
}
.enhanced-option-content { flex: none; display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; }
.enhanced-option-input-group {
    flex: 0 1 24rem;
    min-width: 14rem;
    display: flex;
    align-items: center;
    gap: 0.6rem;
}
.enhanced-text-input {
    flex: 1;
    min-width: 0;
    height: 2.4rem;
    padding: 0 0.85rem;
    border-radius: 0.45rem;
    border: 1px solid rgba(255, 255, 255, 0.12);
    background: rgba(255, 255, 255, 0.07);
    color: var(--foreground-color-primary, var(--primary-foreground-color, #fff));
    font-size: 0.9rem;
    outline: none;
    box-sizing: border-box;
}
.enhanced-text-input:focus {
    border-color: var(--accent-color, var(--primary-accent-color, #7b5bf5));
}

.enhanced-option-content .button,
.enhanced-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 0.55rem 1.2rem;
    border-radius: 2rem;
    background: var(--surface-background-color, var(--overlay-color, rgba(255, 255, 255, 0.08)));
    color: var(--foreground-color-primary, var(--primary-foreground-color, #fff));
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
    user-select: none;
    transition: background 0.2s;
}
.enhanced-option-content .button:hover,
.enhanced-button:hover { background: var(--accent-color, var(--primary-accent-color, #7b5bf5)); }

.enhanced-select {
    padding: 0.5rem 0.9rem;
    border-radius: var(--border-radius, 0.5rem);
    background: var(--surface-background-color, var(--overlay-color, rgba(255, 255, 255, 0.08)));
    color: var(--foreground-color-primary, var(--primary-foreground-color, #fff));
    border: 1px solid rgba(255, 255, 255, 0.14);
    font-size: 0.95rem;
    font-weight: 500;
    cursor: pointer;
    outline: none;
    transition: border-color 0.2s, background-color 0.2s;
}
.enhanced-select:hover,
.enhanced-select:focus {
    border-color: var(--accent-color, var(--primary-accent-color, #7b5bf5));
}
.enhanced-select option {
    background-color: #161522;
    color: #fff;
}

.enhanced-link {
    display: block;
    padding: 0.8rem 1rem;
    border-radius: var(--border-radius, 0.75rem);
    background: var(--surface-background-color, var(--overlay-color, rgba(255, 255, 255, 0.05)));
    cursor: pointer;
}
.enhanced-link a { color: inherit; text-decoration: none; }
.enhanced-link-label { color: var(--foreground-color-primary, var(--primary-foreground-color, #fff)); font-weight: 600; }
.enhanced-link:hover { background: var(--accent-color, var(--primary-accent-color, #7b5bf5)); }

.enhanced-shader-group-title {
    color: var(--foreground-color-secondary, rgba(255, 255, 255, 0.6));
    font-size: 0.78rem;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    margin: 0.9rem 0 0.45rem 0.2rem;
}
.enhanced-shader-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
    gap: 0.65rem;
    margin-bottom: 0.5rem;
}
.enhanced-shader-card {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 0.35rem;
    padding: 0.85rem 1rem;
    border-radius: var(--border-radius, 0.75rem);
    border: 1px solid rgba(255, 255, 255, 0.08);
    background: var(--surface-background-color, var(--overlay-color, rgba(255, 255, 255, 0.05)));
    color: var(--foreground-color-primary, var(--primary-foreground-color, #fff));
    text-align: left;
    cursor: pointer;
    transition: border-color 0.2s, background-color 0.2s, opacity 0.2s;
}
.enhanced-shader-card:hover:not(:disabled) {
    border-color: rgba(255, 255, 255, 0.22);
    background: rgba(255, 255, 255, 0.09);
}
.enhanced-shader-card.active {
    border-color: var(--accent-color, var(--primary-accent-color, #7b5bf5));
    background: rgba(123, 91, 245, 0.18);
}
.enhanced-shader-card:disabled {
    opacity: 0.65;
    cursor: wait;
}
.enhanced-shader-card-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
}
.enhanced-shader-card-name {
    font-weight: 600;
    font-size: 0.94rem;
}
.enhanced-shader-card-desc {
    font-size: 0.8rem;
    line-height: 1.35;
    color: var(--foreground-color-secondary, rgba(255, 255, 255, 0.58));
}
.enhanced-shader-badge {
    font-size: 0.72rem;
    font-weight: 700;
    padding: 0.14rem 0.5rem;
    border-radius: 999px;
    flex-shrink: 0;
}
.enhanced-shader-badge.ready {
    background: rgba(81, 207, 102, 0.18);
    color: #8ce99a;
}
.enhanced-shader-badge.download {
    background: rgba(255, 255, 255, 0.12);
    color: rgba(255, 255, 255, 0.82);
}
.enhanced-shader-badge.loading {
    background: rgba(252, 196, 25, 0.2);
    color: #ffe066;
}
.enhanced-patch-notes {
    margin-top: 0.9rem;
    padding: 1rem 1.15rem;
    border-radius: var(--border-radius, 0.75rem);
    background: var(--surface-background-color, var(--overlay-color, rgba(255, 255, 255, 0.05)));
    border: 1px solid rgba(255, 255, 255, 0.08);
    max-height: 300px;
    overflow-y: auto;
    font-size: 0.88rem;
    line-height: 1.5;
}
#mods-list,
#enhanced-plugins-list,
#enhanced-themes-list {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1rem;
    width: 100%;
    box-sizing: border-box;
    align-items: stretch;
}
#mods-list > :not(.marketplace-item-card),
#enhanced-plugins-list > :not(.addon-container-lC5KN),
#enhanced-themes-list > :not(.addon-container-lC5KN) {
    grid-column: 1 / -1;
}
@media (max-width: 720px) {
    #mods-list,
    #enhanced-plugins-list,
    #enhanced-themes-list {
        grid-template-columns: 1fr;
    }
}
.enhanced-toolbar-row {
    flex-wrap: wrap;
}
.enhanced-layout-controls {
    margin-left: auto;
    display: flex;
    align-items: center;
    gap: 0.65rem;
    flex-wrap: wrap;
}
.enhanced-icon-button {
    width: 2.35rem;
    height: 2.35rem;
    padding: 0;
    border-radius: 50%;
    border: 1px solid rgba(255, 255, 255, 0.1);
    box-sizing: border-box;
}
.enhanced-icon-button.active {
    background: var(--accent-color, var(--primary-accent-color, #7b5bf5));
    border-color: transparent;
}
#enhanced[data-list-columns="1"] #mods-list,
#enhanced[data-list-columns="1"] #enhanced-plugins-list,
#enhanced[data-list-columns="1"] #enhanced-themes-list {
    grid-template-columns: 1fr;
}
.enhanced-page-container.enhanced-wide-layout,
.enhanced-page-container.enhanced-wide-layout > #enhanced,
.enhanced-page-container.enhanced-wide-layout > #enhanced > .enhanced-category {
    max-width: none !important;
    width: 100% !important;
    flex: 1 1 100% !important;
    box-sizing: border-box;
}
#enhanced .enhanced-button:focus-visible,
#enhanced .enhanced-link:focus-visible,
#enhanced .enhanced-icon-button:focus-visible,
#enhanced .enhanced-shader-card:focus-visible,
#enhanced .modActionBtn:focus-visible,
#enhanced .marketplace-repo-btn:focus-visible,
#enhanced .toggle-container-lZfHP:focus-visible,
#enhanced .button-container-zVLH6:focus-visible,
#enhanced select:focus-visible,
#enhanced input:focus-visible {
    outline: 2px solid var(--accent-color, var(--primary-accent-color, #7b5bf5)) !important;
    outline-offset: 2px !important;
}
#enhanced .marketplace-item-card:focus-within,
#enhanced .enhanced-option:focus-within {
    border-color: var(--accent-color, var(--primary-accent-color, #7b5bf5)) !important;
}
.enhanced-search-result {
    position: relative;
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    min-height: 4.25rem;
    padding: 0.75rem 1.25rem;
    color: var(--foreground-color-primary, var(--primary-foreground-color, #fff));
    text-decoration: none;
    box-sizing: border-box;
    cursor: pointer;
    border-radius: 0.75rem;
    transition: background-color 0.15s;
}
.enhanced-search-result:hover,
.enhanced-search-result:focus-visible {
    background-color: var(--surface-background-color, rgba(255, 255, 255, 0.08));
}
.enhanced-search-result-text {
    flex: 1;
    min-width: 0;
}
.enhanced-search-result-label {
    line-height: 1.4;
}
.enhanced-search-result-crumb {
    margin-top: 0.1rem;
    font-size: 0.875rem;
    line-height: 1.45;
    opacity: 0.6;
}
.enhanced-search-result-chevron {
    flex: none;
    width: 1rem;
    height: 1rem;
    opacity: 0.6;
}
@keyframes enhancedSearchHitPulse {
    0% { box-shadow: 0 0 0 2px var(--accent-color, var(--primary-accent-color, #7b5bf5)); background-color: rgba(123, 91, 245, 0.22); }
    100% { box-shadow: 0 0 0 0 transparent; }
}
.enhanced-search-hit {
    animation: enhancedSearchHitPulse 1.8s ease-out;
}
`;

  // src/components/settings/settingsSearch.ts
  var ENHANCED_ROUTE = "#/settings/enhanced";
  var SETTINGS_CONTENT_SELECTOR = '[class*="settings-content-"]';
  var SETTINGS_SEARCH_INPUT_SELECTOR = '[class*="search-field-"] input, input[type="search"]';
  var SETTINGS_RESULTS_SELECTOR = '[class*="results-"]';
  var SETTINGS_RESULTS_GROUP_SELECTOR = 'section[class*="group-"], [class*="group-"]';
  var SETTINGS_RESULTS_COUNT_SELECTOR = '[class*="count-"]';
  var SETTINGS_RESULTS_EMPTY_SELECTOR = '[class*="empty-"]';
  var CHEVRON_SVG = `<svg viewBox="0 0 512 512" aria-hidden="true"><path d="M184 112l144 144-144 144" style="fill:none;stroke:currentcolor;stroke-linecap:round;stroke-linejoin:round;stroke-width:48"></path></svg>`;
  var RESULT_ATTR = "data-enhanced-search-result";
  var SEARCH_ID_ATTR = "data-enhanced-search-id";
  var HIDDEN_EMPTY_ATTR = "data-enhanced-hidden-empty";
  var ORIG_COUNT_ATTR = "data-enhanced-orig-count";
  var ORIG_QUERY_ATTR = "data-enhanced-orig-query";
  var RENDER_KEY_ATTR = "data-enhanced-search-key";
  var navSummaries = [];
  var attachedContent = null;
  var inputListener = null;
  var keydownListener = null;
  var hitTimer = null;
  function cleanText(text) {
    return (text ?? "").replace(/\s+/g, " ").trim();
  }
  function getSearchInput(content) {
    const inputs = Array.from(content.querySelectorAll(SETTINGS_SEARCH_INPUT_SELECTOR));
    for (const input of inputs) {
      if (!input.closest("#enhanced")) return input;
    }
    return null;
  }
  function collectSearchEntries() {
    const entries = [];
    const seen = /* @__PURE__ */ new Set();
    const page = document.getElementById("enhanced");
    for (const item of navSummaries) {
      const key = `cat:${item.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      entries.push({
        id: key,
        category: item.id,
        label: item.label,
        crumb: "Stremio Enhanced",
        keywords: `${item.id} ${item.label} ${item.summary ?? ""}`.toLowerCase()
      });
    }
    if (!page) return entries;
    let autoIdx = 0;
    const ensureTargetId = (el, category, hint) => {
      const existing = el.getAttribute(SEARCH_ID_ATTR);
      if (existing) return existing;
      const slug = hint.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 32) || String(++autoIdx);
      let candidate = `${category}-${slug}`;
      while (seen.has(`id:${candidate}`)) {
        candidate = `${category}-${slug}-${++autoIdx}`;
      }
      el.setAttribute(SEARCH_ID_ATTR, candidate);
      return candidate;
    };
    const categories = Array.from(page.querySelectorAll(":scope > .enhanced-category"));
    for (const categoryEl of categories) {
      const category = categoryEl.getAttribute("data-category") || "";
      if (!category) continue;
      const categoryTitle = cleanText(categoryEl.querySelector("h2")?.textContent) || category;
      const options = Array.from(categoryEl.querySelectorAll(".enhanced-option"));
      for (const opt of options) {
        const labelEl = opt.querySelector(".enhanced-option-label");
        const descEl = opt.querySelector(".enhanced-option-description");
        const label = cleanText(labelEl?.textContent);
        const desc = cleanText(descEl?.textContent);
        const buttons = Array.from(opt.querySelectorAll('button, .enhanced-button, [role="button"]'));
        const buttonTexts = buttons.map((b) => cleanText(b.textContent || b.getAttribute("title"))).filter(Boolean);
        const selectOptions = Array.from(opt.querySelectorAll("select option")).map((o) => cleanText(o.textContent)).filter(Boolean);
        if (label) {
          const targetId = ensureTargetId(opt, category, label);
          const key = `id:${targetId}`;
          if (!seen.has(key)) {
            seen.add(key);
            entries.push({
              id: targetId,
              category,
              label,
              crumb: `Stremio Enhanced \u203A ${categoryTitle}`,
              keywords: `${category} ${categoryTitle} ${label} ${desc} ${buttonTexts.join(" ")} ${selectOptions.join(" ")}`.toLowerCase()
            });
          }
        } else {
          for (const btn of buttons) {
            const btnLabel = cleanText(btn.textContent || btn.getAttribute("title"));
            if (!btnLabel) continue;
            const targetId = ensureTargetId(btn, category, btnLabel);
            const key = `id:${targetId}`;
            if (!seen.has(key)) {
              seen.add(key);
              entries.push({
                id: targetId,
                category,
                label: btnLabel,
                crumb: `Stremio Enhanced \u203A ${categoryTitle}`,
                keywords: `${category} ${categoryTitle} ${btnLabel} ${cleanText(btn.getAttribute("title"))}`.toLowerCase()
              });
            }
          }
        }
      }
      const shaderCards = Array.from(categoryEl.querySelectorAll(".enhanced-shader-card"));
      for (const card of shaderCards) {
        const name = cleanText(card.querySelector(".enhanced-shader-card-name")?.textContent);
        if (!name) continue;
        const desc = cleanText(card.querySelector(".enhanced-shader-card-desc")?.textContent);
        const targetId = ensureTargetId(card, category, `shader-${name}`);
        const key = `id:${targetId}`;
        if (!seen.has(key)) {
          seen.add(key);
          entries.push({
            id: targetId,
            category,
            label: name,
            crumb: `Stremio Enhanced \u203A ${categoryTitle} \u203A Shaders`,
            keywords: `shader upscaling glsl ${category} ${categoryTitle} ${name} ${desc}`.toLowerCase()
          });
        }
      }
      const modCards = Array.from(
        categoryEl.querySelectorAll('#enhanced-themes-list [name$="-box"], #enhanced-plugins-list [name$="-box"]')
      );
      for (const card of modCards) {
        const name = cleanText(card.querySelector('[class*="name-"]')?.textContent);
        if (!name) continue;
        const desc = cleanText(card.querySelector('[class*="description-"]')?.textContent);
        const targetId = ensureTargetId(card, category, name);
        const key = `id:${targetId}`;
        if (!seen.has(key)) {
          seen.add(key);
          entries.push({
            id: targetId,
            category,
            label: name,
            crumb: `Stremio Enhanced \u203A ${categoryTitle}`,
            keywords: `${category} ${categoryTitle} ${name} ${desc}`.toLowerCase()
          });
        }
      }
    }
    return entries;
  }
  function matchEntries(entries, query) {
    const tokens = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
    if (tokens.length === 0) return [];
    const scored = [];
    for (const entry of entries) {
      const haystack = `${entry.label} ${entry.crumb} ${entry.keywords}`.toLowerCase();
      if (!tokens.every((token) => haystack.includes(token))) continue;
      const labelLower = entry.label.toLowerCase();
      const fullQuery = tokens.join(" ");
      let score = 0;
      if (labelLower === fullQuery) score = 100;
      else if (labelLower.startsWith(fullQuery)) score = 75;
      else if (labelLower.includes(fullQuery)) score = 50;
      else if (tokens.every((t) => labelLower.includes(t))) score = 35;
      else if (entry.id.startsWith("cat:")) score = 20;
      else score = 10;
      scored.push({ entry, score });
    }
    scored.sort((a, b) => b.score - a.score || a.entry.label.localeCompare(b.entry.label));
    return scored.map((s) => s.entry);
  }
  function clearReactSearchInput(input) {
    const nativeSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    if (nativeSetter) {
      nativeSetter.call(input, "");
    } else {
      input.value = "";
    }
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }
  function revealSearchTarget(entry) {
    if (hitTimer !== null) {
      window.clearTimeout(hitTimer);
      hitTimer = null;
    }
    document.querySelectorAll(".enhanced-search-hit").forEach((el) => el.classList.remove("enhanced-search-hit"));
    const attempt = (retriesLeft) => {
      const target = entry.id.startsWith("cat:") ? document.querySelector(`#enhanced > .enhanced-category[data-category="${entry.category}"]`) : document.querySelector(`[${SEARCH_ID_ATTR}="${entry.id}"]`);
      if (!target) {
        if (retriesLeft > 0) {
          window.setTimeout(() => attempt(retriesLeft - 1), 60);
        }
        return;
      }
      target.scrollIntoView({ block: "center", behavior: "smooth" });
      target.classList.add("enhanced-search-hit");
      const focusable = target.matches('[tabindex="0"], button, select, input') ? target : target.querySelector('[tabindex="0"], button, select, input');
      try {
        focusable?.focus({ preventScroll: true });
      } catch {
      }
      hitTimer = window.setTimeout(() => {
        target.classList.remove("enhanced-search-hit");
        hitTimer = null;
      }, 1850);
    };
    window.requestAnimationFrame(() => attempt(10));
  }
  function buildResultElement(entry, sampleNative, content) {
    const link = document.createElement("a");
    link.href = `${ENHANCED_ROUTE}/${entry.category}`;
    link.setAttribute(RESULT_ATTR, "true");
    link.setAttribute("data-enhanced-category", entry.category);
    link.setAttribute("tabindex", "0");
    if (sampleNative) {
      link.className = sampleNative.className;
      const sampleText = sampleNative.querySelector('div[class*="text-"]');
      const sampleLabel = sampleNative.querySelector('div[class*="label-"]');
      const sampleCrumb = sampleNative.querySelector('div[class*="crumb-"]');
      const sampleChevron = sampleNative.querySelector("svg");
      const textWrap = document.createElement("div");
      textWrap.className = sampleText?.className ?? "enhanced-search-result-text";
      const labelEl = document.createElement("div");
      labelEl.className = sampleLabel?.className ?? "enhanced-search-result-label";
      labelEl.textContent = entry.label;
      const crumbEl = document.createElement("div");
      crumbEl.className = sampleCrumb?.className ?? "enhanced-search-result-crumb";
      crumbEl.textContent = entry.crumb;
      textWrap.appendChild(labelEl);
      textWrap.appendChild(crumbEl);
      link.appendChild(textWrap);
      if (sampleChevron) {
        link.appendChild(sampleChevron.cloneNode(true));
      }
    } else {
      link.className = "enhanced-search-result";
      const textWrap = document.createElement("div");
      textWrap.className = "enhanced-search-result-text";
      const labelEl = document.createElement("div");
      labelEl.className = "enhanced-search-result-label";
      labelEl.textContent = entry.label;
      const crumbEl = document.createElement("div");
      crumbEl.className = "enhanced-search-result-crumb";
      crumbEl.textContent = entry.crumb;
      textWrap.appendChild(labelEl);
      textWrap.appendChild(crumbEl);
      link.appendChild(textWrap);
      const chevronWrap = document.createElement("span");
      chevronWrap.innerHTML = CHEVRON_SVG;
      const svg = chevronWrap.firstElementChild;
      if (svg) {
        svg.classList.add("enhanced-search-result-chevron");
        link.appendChild(svg);
      }
    }
    const navigateToEntry = (e) => {
      if (e instanceof MouseEvent && (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      const searchInput = getSearchInput(content);
      if (searchInput) {
        clearReactSearchInput(searchInput);
      }
      content.classList.remove("enhanced-searching");
      location.hash = `${ENHANCED_ROUTE}/${entry.category}`;
      revealSearchTarget(entry);
    };
    link.addEventListener("click", navigateToEntry);
    link.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        navigateToEntry(e);
      }
    });
    return link;
  }
  function updateResultsCount(resultsEl, nativeCount, enhancedCount, query) {
    const countEl = resultsEl.querySelector(SETTINGS_RESULTS_COUNT_SELECTOR);
    if (!countEl) return;
    const total = nativeCount + enhancedCount;
    const word = total === 1 ? "result" : "results";
    const nextText = `${total} ${word} for "${query}"`;
    if (countEl.getAttribute(ORIG_QUERY_ATTR) !== query) {
      countEl.setAttribute(ORIG_QUERY_ATTR, query);
      if (countEl.textContent !== nextText) {
        countEl.setAttribute(ORIG_COUNT_ATTR, countEl.textContent ?? "");
      }
    }
    if (enhancedCount > 0) {
      if (countEl.textContent !== nextText) {
        countEl.textContent = nextText;
      }
    } else {
      const orig = countEl.getAttribute(ORIG_COUNT_ATTR);
      if (orig !== null && countEl.textContent !== orig) {
        countEl.textContent = orig;
      }
    }
  }
  var settingsSearch = {
    setNavSummaries: (items) => {
      navSummaries = items;
    },
    attach: (content) => {
      if (attachedContent === content) return;
      if (attachedContent && inputListener) {
        attachedContent.removeEventListener("input", inputListener, true);
      }
      if (attachedContent && keydownListener) {
        attachedContent.removeEventListener("keydown", keydownListener, true);
      }
      attachedContent = content;
      inputListener = (e) => {
        const target = e.target;
        if (!target || target.tagName !== "INPUT") return;
        if (!target.matches(SETTINGS_SEARCH_INPUT_SELECTOR) || target.closest("#enhanced")) return;
        const query = target.value.trim();
        content.classList.toggle("enhanced-searching", query.length > 0);
        window.requestAnimationFrame(() => settingsSearch.sync(content));
      };
      keydownListener = (e) => {
        if (e.key !== "Escape") return;
        const target = e.target;
        if (target && target.matches(SETTINGS_SEARCH_INPUT_SELECTOR) && !target.closest("#enhanced")) {
          content.classList.remove("enhanced-searching");
        }
      };
      content.addEventListener("input", inputListener, true);
      content.addEventListener("keydown", keydownListener, true);
    },
    sync: (content) => {
      const root = content ?? document.querySelector(SETTINGS_CONTENT_SELECTOR);
      if (!root) return;
      settingsSearch.attach(root);
      const searchInput = getSearchInput(root);
      const query = (searchInput?.value ?? "").trim();
      const resultsEl = root.querySelector(SETTINGS_RESULTS_SELECTOR);
      const isSearching = query.length > 0 && Boolean(resultsEl);
      root.classList.toggle("enhanced-searching", isSearching);
      if (!resultsEl || !isSearching) return;
      const groupEl = resultsEl.querySelector(SETTINGS_RESULTS_GROUP_SELECTOR);
      if (!groupEl) return;
      const entries = collectSearchEntries();
      const matches = matchEntries(entries, query);
      const nativeRows = Array.from(
        groupEl.querySelectorAll(`:scope > [data-page]:not([${RESULT_ATTR}])`)
      );
      const renderKey = `${query}|${nativeRows.length}|${matches.map((m) => m.id).join(",")}`;
      if (resultsEl.getAttribute(RENDER_KEY_ATTR) === renderKey) {
        return;
      }
      resultsEl.setAttribute(RENDER_KEY_ATTR, renderKey);
      groupEl.querySelectorAll(`[${RESULT_ATTR}]`).forEach((el) => el.remove());
      const emptyEl = resultsEl.querySelector(SETTINGS_RESULTS_EMPTY_SELECTOR);
      if (matches.length > 0) {
        if (emptyEl && !emptyEl.hasAttribute(HIDDEN_EMPTY_ATTR)) {
          emptyEl.setAttribute(HIDDEN_EMPTY_ATTR, emptyEl.style.display);
          emptyEl.style.display = "none";
        }
        const sampleNative = nativeRows[0] ?? null;
        const fragment = document.createDocumentFragment();
        for (const entry of matches) {
          fragment.appendChild(buildResultElement(entry, sampleNative, root));
        }
        groupEl.appendChild(fragment);
      } else if (emptyEl && emptyEl.hasAttribute(HIDDEN_EMPTY_ATTR)) {
        emptyEl.style.display = emptyEl.getAttribute(HIDDEN_EMPTY_ATTR) || "";
        emptyEl.removeAttribute(HIDDEN_EMPTY_ATTR);
      }
      updateResultsCount(resultsEl, nativeRows.length, matches.length, query);
    }
  };

  // src/utils/icons.ts
  var THEME_ICON = `<svg class="icon-TzPrK" style="width: 1.25rem; height: 1.25rem; fill: currentcolor;" viewBox="0 0 512 512">
    <path d="M204.3 5C104.9 24.4 24.4 104.9 5 204.3c-26.1 133.4 75.3 247.9 203 247.9 24.3 0 44-19.7 44-44 0-11.4-4.3-21.8-11.4-29.6-7-7.8-11.6-18.1-11.6-29.4 0-24.3 19.7-44 44-44h52.8c97 0 175.2-78.2 175.2-175.2C501 77.2 360.5-25.3 204.3 5zM112 256c-17.7 0-32-14.3-32-32s14.3-32 32-32 32 14.3 32 32-14.3 32-32 32zm64-96c-17.7 0-32-14.3-32-32s14.3-32 32-32 32 14.3 32 32-14.3 32-32 32zm128 0c-17.7 0-32-14.3-32-32s14.3-32 32-32 32 14.3 32 32-14.3 32-32 32zm64 96c-17.7 0-32-14.3-32-32s14.3-32 32-32 32 14.3 32 32-14.3 32-32 32z"></path>
</svg>`;
  var PLUGIN_ICON = `<svg class="icon-TzPrK" style="width: 1.25rem; height: 1.25rem; fill: currentcolor;" viewBox="0 0 24 24">
    <path d="M20.5 11H19V7c0-1.1-.9-2-2-2h-4V3.5C13 2.12 11.88 1 10.5 1S8 2.12 8 3.5V5H4c-1.1 0-1.99.9-1.99 2v3.8H3.5c1.49 0 2.7 1.21 2.7 2.7s-1.21 2.7-2.7 2.7H2V20c0 1.1.9 2 2 2h3.8v-1.5c0-1.49 1.21-2.7 2.7-2.7 1.49 0 2.7 1.21 2.7 2.7V22H17c1.1 0 2-.9 2-2v-4h1.5c1.49 0 2.7-1.21 2.7-2.7s-1.21-2.7-2.7-2.7z"></path>
</svg>`;
  var MARKETPLACE_ICON = `<svg class="icon-TzPrK" style="width: 1.25rem; height: 1.25rem; fill: currentcolor;" viewBox="0 0 24 24">
    <path d="M19 6h-2c0-2.76-2.24-5-5-5S7 3.24 7 6H5c-1.1 0-1.99.9-1.99 2L3 20c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm-7-3c1.66 0 3 1.34 3 3H9c0-1.66 1.34-3 3-3zm7 17H5V8h14v12zm-7-8c-1.66 0-3-1.34-3-3H7c0 2.76 2.24 5 5 5s5-2.24 5-5h-2c0 1.66-1.34 3-3 3z"></path>
</svg>`;
  var SERVER_ICON = `<svg class="icon-TzPrK" style="width: 1.25rem; height: 1.25rem; fill: currentcolor;" viewBox="0 0 24 24">
    <path d="M20 13H4c-.55 0-1 .45-1 1v6c0 .55.45 1 1 1h16c.55 0 1-.45 1-1v-6c0-.55-.45-1-1-1zm-1 5h-2v-2h2v2zm-4 0h-2v-2h2v2zM20 3H4c-.55 0-1 .45-1 1v6c0 .55.45 1 1 1h16c.55 0 1-.45 1-1V4c0-.55-.45-1-1-1zm-1 5h-2V6h2v2zm-4 0h-2V6h2v2z"></path>
</svg>`;
  var UPDATE_ICON = `<svg class="icon-TzPrK" style="width: 1.25rem; height: 1.25rem; fill: currentcolor;" viewBox="0 0 24 24">
    <path d="M21 10.12h-6.78l2.74-2.82c-2.73-2.7-7.15-2.8-9.88-.1-2.73 2.71-2.73 7.08 0 9.79s7.15 2.71 9.88 0C18.32 15.65 19 14.08 19 12.1h2c0 1.98-.88 4.55-2.64 6.29-3.51 3.48-9.21 3.48-12.72 0-3.5-3.47-3.53-9.11-.02-12.58s9.14-3.47 12.65 0L21 3v7.12zM12.5 8v4.25l3.5 2.08-.72 1.21L11 13V8h1.5z"></path>
</svg>`;
  var PLAYER_ICON = `<svg class="icon-TzPrK" style="width: 1.25rem; height: 1.25rem; fill: currentcolor;" viewBox="0 0 24 24">
    <path d="M10 16.5l6-4.5-6-4.5v9zM12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z"></path>
</svg>`;
  var CONTROLLER_ICON = `<svg class="icon-TzPrK" style="width: 1.25rem; height: 1.25rem; fill: currentcolor;" viewBox="0 0 24 24">
    <path d="M21.58 16.09l-1.09-7.66C20.21 6.46 18.52 5 16.53 5H7.47C5.48 5 3.79 6.46 3.51 8.43l-1.09 7.66C2.2 17.63 3.39 19 4.94 19c.68 0 1.32-.27 1.8-.75L9 16h6l2.25 2.25c.48.48 1.13.75 1.8.75 1.56 0 2.75-1.37 2.53-2.91zM11 11H9v2H8v-2H6v-1h2V8h1v2h2v1zm4-1c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1-.45 1-1 1zm2 3c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1-.45 1-1 1z"></path>
</svg>`;
  var PREFERENCES_ICON = `<svg class="icon-TzPrK" style="width: 1.25rem; height: 1.25rem; fill: currentcolor;" viewBox="0 0 24 24">
    <path d="M3 17v2h6v-2H3zM3 5v2h10V5H3zm10 16v-2h8v-2h-8v-2h-2v6h2zM7 9v2H3v2h4v2h2V9H7zm14 4v-2H11v2h10zm-6-4h2V7h4V5h-4V3h-2v6z"></path>
</svg>`;
  var GENERAL_ICON = PREFERENCES_ICON;
  var TWO_COLUMNS_ICON = `<svg viewBox="0 0 24 24" style="width: 1.15rem; height: 1.15rem; fill: currentcolor;">
    <rect x="3" y="4" width="8" height="7" rx="1.5"></rect>
    <rect x="13" y="4" width="8" height="7" rx="1.5"></rect>
    <rect x="3" y="13" width="8" height="7" rx="1.5"></rect>
    <rect x="13" y="13" width="8" height="7" rx="1.5"></rect>
</svg>`;
  var ONE_COLUMN_ICON = `<svg viewBox="0 0 24 24" style="width: 1.15rem; height: 1.15rem; fill: currentcolor;">
    <rect x="3" y="4" width="18" height="4.5" rx="1.25"></rect>
    <rect x="3" y="9.75" width="18" height="4.5" rx="1.25"></rect>
    <rect x="3" y="15.5" width="18" height="4.5" rx="1.25"></rect>
</svg>`;
  var WIDE_LIST_ICON = `<svg viewBox="0 0 24 24" style="width: 1.15rem; height: 1.15rem; fill: none; stroke: currentcolor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round;">
    <path d="M3 5v14M21 5v14M7 12h10M10 9l-3 3 3 3M14 9l3 3-3 3"></path>
</svg>`;
  var NARROW_LIST_ICON = `<svg viewBox="0 0 24 24" style="width: 1.15rem; height: 1.15rem; fill: none; stroke: currentcolor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round;">
    <path d="M10 5v14M14 5v14M2 12h5M5 9l3 3-3 3M22 12h-5M19 9l-3 3 3 3"></path>
</svg>`;

  // src/player/aspectRatio.ts
  var ASPECT_RATIO_PRESETS = [
    { id: "default", label: "Default (Auto)" },
    { id: "16:9", label: "16:9" },
    { id: "16:10", label: "16:10" },
    { id: "21:9", label: "21:9 (Ultrawide)" },
    { id: "4:3", label: "4:3" },
    { id: "fill", label: "Crop to Fill" }
  ];
  var frameInterpolationEnabled = false;
  var currentAspectRatio = "default";
  var initialized7 = false;
  function isPlayerRoute4() {
    const hash = window.location.hash || "";
    if (hash.startsWith("#/player") || hash.includes("/player/")) return true;
    return document.querySelector('[class*="player-container"]') !== null;
  }
  function isEditableTarget4(target) {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName.toLowerCase();
    return tag === "input" || tag === "textarea" || tag === "select" || target.isContentEditable;
  }
  function isFrameInterpolationEnabled() {
    return frameInterpolationEnabled;
  }
  function getAspectRatio() {
    return currentAspectRatio;
  }
  function syncFrameInterpolationToggle() {
    const toggle = document.getElementById("frameinterpolationToggle");
    if (!toggle) return;
    toggle.classList.toggle("checked", frameInterpolationEnabled);
    toggle.setAttribute("aria-checked", frameInterpolationEnabled ? "true" : "false");
  }
  function syncAspectRatioSelect() {
    const select = document.getElementById("aspectratioSelect");
    if (!select) return;
    select.value = currentAspectRatio;
  }
  function setFrameInterpolation(enabled) {
    frameInterpolationEnabled = Boolean(enabled);
    syncFrameInterpolationToggle();
    postEnhancedMessage("setFrameInterpolation", { enabled: frameInterpolationEnabled });
  }
  function setAspectRatio(ratio) {
    const valid = ASPECT_RATIO_PRESETS.some((p) => p.id === ratio) ? ratio : "default";
    currentAspectRatio = valid;
    syncAspectRatioSelect();
    postEnhancedMessage("setAspectRatio", { ratio: valid });
  }
  function cycleAspectRatio() {
    const idx = ASPECT_RATIO_PRESETS.findIndex((p) => p.id === currentAspectRatio);
    const next = ASPECT_RATIO_PRESETS[(idx + 1) % ASPECT_RATIO_PRESETS.length];
    setAspectRatio(next.id);
    modalManager.showToast("aspectRatioToast", "Aspect Ratio", next.label, "info");
  }
  function updatePlaybackEnhancementsData(data) {
    if (typeof data.frameInterpolation === "boolean") {
      frameInterpolationEnabled = data.frameInterpolation;
      syncFrameInterpolationToggle();
    }
    if (typeof data.aspectRatio === "string" && data.aspectRatio) {
      currentAspectRatio = data.aspectRatio;
      syncAspectRatioSelect();
    }
  }
  function setupPlaybackEnhancements() {
    if (initialized7) return;
    initialized7 = true;
    window.addEventListener(
      "keydown",
      (e) => {
        if (!isPlayerRoute4() || isEditableTarget4(e.target)) return;
        if (e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey && e.key.toLowerCase() === "a") {
          e.preventDefault();
          e.stopPropagation();
          cycleAspectRatio();
        }
      },
      true
    );
  }

  // src/player/subtitleSizeControl.ts
  var STREMIO_SUB_SCALE_BASE = 36 / 55;
  var SUBTITLE_SIZE_MIN_PERCENT = 10;
  var SUBTITLE_SIZE_MAX_PERCENT = 400;
  var DEFAULT_SUBTITLE_SIZE_STEP = 5;
  var SUBTITLE_SIZE_STEP_PRESETS = [1, 2, 5, 10, 15, 25];
  function percentToMpvSubScale(percent) {
    const clamped = Math.max(SUBTITLE_SIZE_MIN_PERCENT, Math.min(SUBTITLE_SIZE_MAX_PERCENT, Math.round(percent)));
    return Number((clamped * (STREMIO_SUB_SCALE_BASE / 100) + 1e-4).toFixed(6));
  }
  function mpvSubScaleToPercent(scale) {
    return Math.round(scale / STREMIO_SUB_SCALE_BASE * 100);
  }
  var initialized8 = false;
  var observer3 = null;
  var enhanceScheduled = false;
  var currentSubScale = null;
  var currentPercent = 100;
  var subtitleSizeStep = DEFAULT_SUBTITLE_SIZE_STEP;
  var hasKnownScale = false;
  var editingInput = null;
  var SIZE_LABEL_RE = /\bsize\b|tamaño|taille|größe|dimensione|tamanho|размер|boyut|μέγεθ|حجم|サイズ|크기|大小/i;
  var EXCLUDED_LABEL_RE = /\boffset\b|\bvertical\b|\bdelay\b|\bposition\b/i;
  function isPlayerRoute5() {
    const hash = window.location.hash || "";
    if (hash.startsWith("#/player") || hash.includes("/player/")) return true;
    return document.querySelector('[class*="player-container"]') !== null;
  }
  function getNextStep(percent, direction) {
    const step = subtitleSizeStep;
    if (direction < 0) {
      const prev = Math.ceil(percent / step) * step - step;
      return Math.max(SUBTITLE_SIZE_MIN_PERCENT, prev);
    }
    const next = Math.floor(percent / step) * step + step;
    return Math.min(SUBTITLE_SIZE_MAX_PERCENT, next);
  }
  function setSubtitleSizeStepState(step) {
    const rounded = Math.round(Number(step));
    if (Number.isFinite(rounded) && rounded >= 1 && rounded <= 50) {
      subtitleSizeStep = rounded;
    } else {
      subtitleSizeStep = DEFAULT_SUBTITLE_SIZE_STEP;
    }
    syncSubtitleSizeStepSelect();
  }
  function getSubtitleSizeStep() {
    return subtitleSizeStep;
  }
  function syncSubtitleSizeStepSelect() {
    const select = document.getElementById("subsizestepSelect");
    if (!select) return;
    const matched = Array.from(select.options).find((opt) => Number(opt.value) === subtitleSizeStep);
    if (matched) {
      select.value = matched.value;
    } else {
      const customOpt = document.createElement("option");
      customOpt.value = String(subtitleSizeStep);
      customOpt.textContent = `Custom (${subtitleSizeStep}%)`;
      select.appendChild(customOpt);
      select.value = customOpt.value;
    }
  }
  function updateSubtitleSizeData(data) {
    if (data.subScale !== void 0) {
      setSubtitleScaleState(data.subScale ?? null);
    }
    if (typeof data.subSizeStep === "number") {
      setSubtitleSizeStepState(data.subSizeStep);
    }
  }
  function percentToHtmlFontSize(percent) {
    const clamped = Math.max(SUBTITLE_SIZE_MIN_PERCENT, Math.min(SUBTITLE_SIZE_MAX_PERCENT, percent));
    return `${(clamped / 25).toFixed(3)}vmin`;
  }
  function isInsideExcludedUi(el) {
    return Boolean(
      el.closest(
        '#stremio-enhanced-bridge-host, #stremio-enhanced-stats-hud, #stremio-enhanced-shader-popover, [class*="control-bar"], [class*="menu-container"], [class*="nav-bar"], [class*="buffering-loader"]'
      )
    );
  }
  function applyHtmlSubtitlesSize() {
    if (currentSubScale === null || !isPlayerRoute5()) return;
    const targetSize = percentToHtmlFontSize(currentPercent);
    const root = document.querySelector('[class*="video-container"]') || document.querySelector('[class*="player-container"]');
    if (!root) return;
    const candidates = root.querySelectorAll('[style*="font-size"], [class*="subtitle"]');
    for (const el of Array.from(candidates)) {
      if (isInsideExcludedUi(el)) continue;
      const hasInlineFontSize = Boolean(el.style.fontSize);
      const isSubtitleClass = typeof el.className === "string" && /subtitle/i.test(el.className);
      if (!hasInlineFontSize && !isSubtitleClass) continue;
      if (!isSubtitleClass) {
        let inOverlay = false;
        let curr = el;
        while (curr && curr !== root) {
          if (curr.style.pointerEvents === "none" || window.getComputedStyle(curr).pointerEvents === "none") {
            inOverlay = true;
            break;
          }
          curr = curr.parentElement;
        }
        if (!inOverlay) continue;
      }
      if (el.style.getPropertyValue("font-size") !== targetSize || el.style.getPropertyPriority("font-size") !== "important") {
        el.style.setProperty("font-size", targetSize, "important");
      }
    }
  }
  function setSubtitleScaleState(subScale) {
    currentSubScale = subScale;
    if (typeof subScale === "number" && Number.isFinite(subScale)) {
      currentPercent = Math.max(
        SUBTITLE_SIZE_MIN_PERCENT,
        Math.min(SUBTITLE_SIZE_MAX_PERCENT, mpvSubScaleToPercent(subScale))
      );
      hasKnownScale = true;
    }
    applyHtmlSubtitlesSize();
    scheduleEnhanceSubtitlesMenu();
  }
  function setButtonDisabled(btn, disabled) {
    if (disabled) {
      btn.classList.add("disabled");
      const saved = btn.dataset.enhancedDisabledClasses;
      if (saved) {
        for (const cls of saved.split(" ").filter(Boolean)) {
          btn.classList.add(cls);
        }
      }
      btn.setAttribute("aria-disabled", "true");
      if (btn instanceof HTMLButtonElement) {
        btn.disabled = true;
      }
      btn.style.pointerEvents = "";
      btn.style.cursor = "";
      btn.style.opacity = "";
    } else {
      const hashedDisabled = Array.from(btn.classList).filter((cls) => /^disabled-/i.test(cls));
      if (hashedDisabled.length > 0) {
        btn.dataset.enhancedDisabledClasses = hashedDisabled.join(" ");
        for (const cls of hashedDisabled) {
          btn.classList.remove(cls);
        }
      }
      btn.classList.remove("disabled");
      btn.setAttribute("aria-disabled", "false");
      btn.removeAttribute("disabled");
      if (btn instanceof HTMLButtonElement) {
        btn.disabled = false;
      }
      if (!btn.hasAttribute("tabindex") || btn.getAttribute("tabindex") === "-1") {
        btn.setAttribute("tabindex", "0");
      }
      btn.style.pointerEvents = "auto";
      btn.style.cursor = "pointer";
      btn.style.opacity = "1";
    }
  }
  function findStepperRowForValue(valueEl, menu) {
    let row = valueEl.parentElement;
    for (let depth = 0; depth < 4 && row && row !== menu; depth++) {
      const decByAttr = row.querySelector('[data-value="decrement"]');
      const incByAttr = row.querySelector('[data-value="increment"]');
      if (decByAttr && incByAttr && decByAttr !== incByAttr) {
        return { decBtn: decByAttr, incBtn: incByAttr, row };
      }
      const rawBtns = Array.from(
        row.querySelectorAll('button, [role="button"], [class*="button"], [data-value]')
      ).filter((el) => el !== row && el !== valueEl && !el.contains(valueEl));
      const topBtns = rawBtns.filter((el) => !rawBtns.some((other) => other !== el && other.contains(el)));
      if (topBtns.length >= 2) {
        const before = topBtns.filter((el) => Boolean(el.compareDocumentPosition(valueEl) & Node.DOCUMENT_POSITION_FOLLOWING));
        const after = topBtns.filter((el) => Boolean(valueEl.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING));
        if (before.length > 0 && after.length > 0) {
          return { decBtn: before[before.length - 1], incBtn: after[0], row };
        }
      }
      const children = Array.from(row.children);
      if (children.length === 3) {
        const valIdx = children.findIndex((c) => c === valueEl || c.contains(valueEl));
        if (valIdx === 1) {
          return { decBtn: children[0], incBtn: children[2], row };
        }
      }
      row = row.parentElement;
    }
    return null;
  }
  function getRowLabelText(row, menu) {
    const parts = [];
    const parent = row.parentElement;
    if (parent && parent !== menu) {
      for (const child of Array.from(parent.children)) {
        if (child === row || child.contains(row)) continue;
        const txt = (child.textContent || "").trim();
        if (txt) parts.push(txt);
      }
      const prev = parent.previousElementSibling;
      if (prev && !prev.querySelector('button, [role="button"], [class*="button"]')) {
        const txt = (prev.textContent || "").trim();
        if (txt) parts.push(txt);
      }
    }
    const rowPrev = row.previousElementSibling;
    if (rowPrev && !rowPrev.querySelector('button, [role="button"], [class*="button"]')) {
      const txt = (rowPrev.textContent || "").trim();
      if (txt) parts.push(txt);
    }
    for (const el of [row, parent]) {
      if (!el) continue;
      const hint = [
        el.getAttribute("title"),
        el.getAttribute("aria-label"),
        el.getAttribute("data-testid"),
        el.className
      ].filter(Boolean).join(" ");
      if (hint) parts.push(hint);
    }
    return parts.join(" ");
  }
  function findSubtitleSizeControl(menu) {
    const allElements = Array.from(menu.querySelectorAll("*"));
    const seenRows = /* @__PURE__ */ new Set();
    const steppers = [];
    for (const el of allElements) {
      if (el.children.length > 0) continue;
      const text = (el.textContent || "").trim();
      if (!/^\d+\s*%$/.test(text)) continue;
      const found = findStepperRowForValue(el, menu);
      if (!found || seenRows.has(found.row)) continue;
      seenRows.add(found.row);
      const label = getRowLabelText(found.row, menu);
      steppers.push({
        refs: { decBtn: found.decBtn, incBtn: found.incBtn, valueEl: el },
        label
      });
    }
    if (steppers.length === 0) return null;
    const byLabel = steppers.find(
      (item) => SIZE_LABEL_RE.test(item.label) && !EXCLUDED_LABEL_RE.test(item.label)
    );
    if (byLabel) return byLabel.refs;
    const nonExcluded = steppers.find((item) => !EXCLUDED_LABEL_RE.test(item.label));
    if (nonExcluded) return nonExcluded.refs;
    return steppers[0].refs;
  }
  function applySubtitlePercent(percent, refs) {
    const clamped = Math.max(SUBTITLE_SIZE_MIN_PERCENT, Math.min(SUBTITLE_SIZE_MAX_PERCENT, Math.round(percent)));
    const scale = percentToMpvSubScale(clamped);
    currentPercent = clamped;
    currentSubScale = scale;
    hasKnownScale = true;
    if (refs) {
      refs.valueEl.textContent = `${clamped}%`;
      setButtonDisabled(refs.decBtn, clamped <= SUBTITLE_SIZE_MIN_PERCENT);
      setButtonDisabled(refs.incBtn, clamped >= SUBTITLE_SIZE_MAX_PERCENT);
    }
    applyHtmlSubtitlesSize();
    postEnhancedMessage("setSubScale", { scale });
  }
  function bindStepButton(btn, direction, getRefs) {
    if (btn.dataset.enhancedSubSizeBound === "true") return;
    btn.dataset.enhancedSubSizeBound = "true";
    const handleTrigger = (e) => {
      const refs = getRefs();
      if (!refs) return;
      const valueText = (refs.valueEl.textContent || "").trim();
      if (!/%$/.test(valueText)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (editingInput) {
        editingInput.blur();
      }
      const displayedMatch = valueText.match(/^(\d+)\s*%$/);
      const basePercent = hasKnownScale ? currentPercent : displayedMatch ? Number(displayedMatch[1]) : currentPercent;
      const nextPercent = getNextStep(basePercent, direction);
      if (nextPercent !== basePercent || currentSubScale === null) {
        applySubtitlePercent(nextPercent, refs);
      }
    };
    btn.addEventListener("click", handleTrigger, true);
    btn.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        handleTrigger(e);
      }
    }, true);
  }
  function openCustomSizeInput(valueEl, getRefs) {
    if (editingInput && editingInput.isConnected) return;
    const parent = valueEl.parentElement;
    if (!parent) return;
    const displayedMatch = (valueEl.textContent || "").trim().match(/^(\d+)\s*%$/);
    const initialPercent = hasKnownScale ? currentPercent : displayedMatch ? Number(displayedMatch[1]) : currentPercent;
    const rect = valueEl.getBoundingClientRect();
    const computed = window.getComputedStyle(valueEl);
    const input = document.createElement("input");
    input.type = "text";
    input.inputMode = "numeric";
    input.value = String(initialPercent);
    input.setAttribute("aria-label", "Custom subtitle size percentage");
    Object.assign(input.style, {
      width: `${Math.max(48, Math.round(rect.width) + 10)}px`,
      height: rect.height > 0 ? `${Math.round(rect.height)}px` : "28px",
      fontSize: computed.fontSize || "inherit",
      fontFamily: computed.fontFamily || "inherit",
      fontWeight: computed.fontWeight || "inherit",
      color: "#ffffff",
      backgroundColor: "rgba(255, 255, 255, 0.14)",
      border: "1px solid rgba(255, 255, 255, 0.45)",
      borderRadius: "6px",
      textAlign: "center",
      outline: "none",
      padding: "0 4px",
      boxSizing: "border-box",
      flexShrink: "0"
    });
    const prevDisplay = valueEl.style.display;
    valueEl.style.display = "none";
    parent.insertBefore(input, valueEl.nextSibling);
    editingInput = input;
    let finished = false;
    const finish = (commit) => {
      if (finished) return;
      finished = true;
      const raw = input.value.replace(/%/g, "").trim();
      input.remove();
      valueEl.style.display = prevDisplay;
      if (editingInput === input) {
        editingInput = null;
      }
      if (commit && raw !== "") {
        const parsed = Number(raw);
        if (Number.isFinite(parsed) && parsed > 0) {
          applySubtitlePercent(parsed, getRefs());
          return;
        }
      }
      scheduleEnhanceSubtitlesMenu();
    };
    input.addEventListener("click", (e) => e.stopPropagation());
    input.addEventListener("mousedown", (e) => e.stopPropagation());
    input.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.key === "Enter") {
        e.preventDefault();
        finish(true);
      } else if (e.key === "Escape") {
        e.preventDefault();
        finish(false);
      }
    });
    input.addEventListener("keyup", (e) => e.stopPropagation());
    input.addEventListener("keypress", (e) => e.stopPropagation());
    input.addEventListener("blur", () => finish(true));
    input.focus();
    input.select();
  }
  function bindValueClick(valueEl, getRefs) {
    valueEl.style.cursor = "text";
    valueEl.title = `Click to enter custom subtitle size (${SUBTITLE_SIZE_MIN_PERCENT}\u2013${SUBTITLE_SIZE_MAX_PERCENT}%)`;
    if (valueEl.dataset.enhancedSubSizeEditBound === "true") return;
    valueEl.dataset.enhancedSubSizeEditBound = "true";
    valueEl.addEventListener("click", (e) => {
      const text = (valueEl.textContent || "").trim();
      if (!/%$/.test(text)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      openCustomSizeInput(valueEl, getRefs);
    }, true);
  }
  function getSubtitlesMenuElement() {
    return document.querySelector('[class*="subtitles-menu-container-"]') || document.querySelector('[class*="subtitles-menu-"]');
  }
  function enhanceSubtitlesMenu() {
    if (!isPlayerRoute5()) return;
    if (editingInput && editingInput.isConnected) return;
    const menu = getSubtitlesMenuElement();
    if (!menu) return;
    const refs = findSubtitleSizeControl(menu);
    if (!refs) return;
    const valueText = (refs.valueEl.textContent || "").trim();
    if (!/%$/.test(valueText)) return;
    const displayedMatch = valueText.match(/^(\d+)\s*%$/);
    if (!hasKnownScale && displayedMatch) {
      currentPercent = Number(displayedMatch[1]);
    } else if (currentSubScale !== null && valueText !== `${currentPercent}%`) {
      refs.valueEl.textContent = `${currentPercent}%`;
    }
    setButtonDisabled(refs.decBtn, currentPercent <= SUBTITLE_SIZE_MIN_PERCENT);
    setButtonDisabled(refs.incBtn, currentPercent >= SUBTITLE_SIZE_MAX_PERCENT);
    const getLatestRefs = () => {
      const currentMenu = getSubtitlesMenuElement();
      return currentMenu ? findSubtitleSizeControl(currentMenu) : null;
    };
    bindStepButton(refs.decBtn, -1, getLatestRefs);
    bindStepButton(refs.incBtn, 1, getLatestRefs);
    bindValueClick(refs.valueEl, getLatestRefs);
  }
  function scheduleEnhanceSubtitlesMenu() {
    if (enhanceScheduled) return;
    enhanceScheduled = true;
    requestAnimationFrame(() => {
      enhanceScheduled = false;
      enhanceSubtitlesMenu();
    });
  }
  function syncObserver() {
    if (isPlayerRoute5()) {
      if (observer3 || !document.body) return;
      const target = document.getElementById("app") || document.body;
      observer3 = new MutationObserver((mutations) => {
        if (!isPlayerRoute5()) {
          syncObserver();
          return;
        }
        let sawChildChange = false;
        let sawNonStyleAttr = false;
        let sawVideoStyle = false;
        for (const m of mutations) {
          if (m.type === "childList") {
            sawChildChange = true;
          } else if (m.attributeName === "style") {
            const el = m.target instanceof HTMLElement ? m.target : null;
            if (el && !isInsideExcludedUi(el) && el.closest('[class*="video-container"]')) {
              sawVideoStyle = true;
            }
          } else {
            sawNonStyleAttr = true;
          }
        }
        if (sawChildChange || sawVideoStyle) {
          applyHtmlSubtitlesSize();
        }
        if (sawChildChange || sawNonStyleAttr) {
          scheduleEnhanceSubtitlesMenu();
        }
      });
      observer3.observe(target, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "disabled", "style"] });
      applyHtmlSubtitlesSize();
      scheduleEnhanceSubtitlesMenu();
    } else if (observer3) {
      observer3.disconnect();
      observer3 = null;
    }
  }
  function setupSubtitleSizeControl() {
    if (initialized8) return;
    initialized8 = true;
    addRawMpvListener((action, payload) => {
      if (action === "mpv-prop-change" && payload?.name === "sub-scale" && typeof payload?.data === "number" && Number.isFinite(payload.data)) {
        if (currentSubScale === null || Math.abs(payload.data - currentSubScale) > 2e-3) {
          currentPercent = Math.max(
            SUBTITLE_SIZE_MIN_PERCENT,
            Math.min(SUBTITLE_SIZE_MAX_PERCENT, mpvSubScaleToPercent(payload.data))
          );
          hasKnownScale = true;
        }
        scheduleEnhanceSubtitlesMenu();
      }
    });
    window.addEventListener("hashchange", syncObserver);
    window.addEventListener("popstate", syncObserver);
    syncObserver();
  }

  // src/player/externalPlayer.ts
  var currentExternalPlayer = "disabled";
  var vlcCustomPath = "";
  var mpvCustomPath = "";
  var detectedPaths = { vlc: null, mpv: null };
  var isLaunching = false;
  var lastLaunchTime = 0;
  var LAUNCH_COOLDOWN_MS = 3e3;
  var activeContext = null;
  var initialized9 = false;
  var pendingPathRequests = /* @__PURE__ */ new Map();
  var pendingLaunchRequests = /* @__PURE__ */ new Map();
  function getExternalPlayer() {
    return currentExternalPlayer;
  }
  function getExternalPlayerPath(player) {
    return player === "vlc" ? vlcCustomPath : mpvCustomPath;
  }
  function syncExternalPlayerUI() {
    const select = document.getElementById("external-player-dropdown");
    if (select) {
      select.value = currentExternalPlayer;
    }
    const vlcRow = document.getElementById("vlc-path-option");
    if (vlcRow) {
      vlcRow.style.display = currentExternalPlayer === "vlc" ? "" : "none";
    }
    const mpvRow = document.getElementById("mpv-path-option");
    if (mpvRow) {
      mpvRow.style.display = currentExternalPlayer === "mpv" ? "" : "none";
    }
    const vlcInput = document.getElementById("external-player-vlc-path");
    if (vlcInput && document.activeElement !== vlcInput) {
      vlcInput.value = vlcCustomPath;
    }
    const mpvInput = document.getElementById("external-player-mpv-path");
    if (mpvInput && document.activeElement !== mpvInput) {
      mpvInput.value = mpvCustomPath;
    }
  }
  function updateExternalPlayerData(data) {
    if (typeof data.externalPlayer === "string") {
      const lower = data.externalPlayer.toLowerCase();
      currentExternalPlayer = lower === "vlc" || lower === "mpv" ? lower : "disabled";
    }
    if (typeof data.externalPlayerVlcPath === "string") {
      vlcCustomPath = data.externalPlayerVlcPath;
    }
    if (typeof data.externalPlayerMpvPath === "string") {
      mpvCustomPath = data.externalPlayerMpvPath;
    }
    if (data.externalPlayerPaths) {
      detectedPaths = data.externalPlayerPaths;
    }
    syncExternalPlayerUI();
  }
  function requestExternalPlayerPaths() {
    return new Promise((resolve) => {
      const id = "ep_" + Math.random().toString(36).slice(2, 9);
      const timer = setTimeout(() => {
        pendingPathRequests.delete(id);
        resolve(detectedPaths);
      }, 4e3);
      pendingPathRequests.set(id, (paths) => {
        clearTimeout(timer);
        detectedPaths = paths;
        resolve(paths);
      });
      postEnhancedMessage("getExternalPlayerPaths", { id });
    });
  }
  async function setExternalPlayer(player) {
    currentExternalPlayer = player;
    syncExternalPlayerUI();
    postEnhancedMessage("setExternalPlayer", { player });
    if (player !== "disabled") {
      const customPath = getExternalPlayerPath(player);
      if (!customPath) {
        const paths = await requestExternalPlayerPaths();
        const found = player === "vlc" ? paths.vlc : paths.mpv;
        if (!found) {
          await modalManager.showAlert(
            "warning",
            "Player Not Found",
            `${player.toUpperCase()} was not found on your system. You can install it or set a custom path to the executable below.`,
            ["OK"]
          );
        }
      }
    }
  }
  function setExternalPlayerPath(player, path2) {
    const trimmed = path2.trim();
    if (player === "vlc") vlcCustomPath = trimmed;
    else mpvCustomPath = trimmed;
    postEnhancedMessage("setExternalPlayerPath", { player, path: trimmed });
  }
  function formatTime(seconds) {
    const s = Math.max(0, Math.floor(seconds));
    const h = Math.floor(s / 3600);
    const m = Math.floor(s % 3600 / 60);
    const rem = s % 60;
    if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
    return `${m}:${String(rem).padStart(2, "0")}`;
  }
  function parseRuntimeSeconds(runtime) {
    if (!runtime) return void 0;
    const match = runtime.match(/(\d+)/);
    return match ? parseInt(match[1], 10) * 60 : void 0;
  }
  async function waitForPlayerCoreState(maxWaitMs = 8e3) {
    const started = Date.now();
    while (Date.now() - started < maxWaitMs) {
      if (!location.hash.startsWith("#/player")) return null;
      try {
        const getState = getActiveGetState();
        const state = getState ? await Promise.resolve(getState("player")) : null;
        const streamUrl = state?.selected?.stream?.url || state?.stream?.content?.url || state?.selected?.stream?.externalUrl;
        if (streamUrl) {
          return state;
        }
      } catch (_) {
      }
      await new Promise((r) => setTimeout(r, 250));
    }
    return null;
  }
  async function syncProgressToStremio(positionSec, durationSec, ctx) {
    const dispatch = getActiveDispatch();
    if (!dispatch || !ctx.selected) return;
    const timeMs = Math.max(0, Math.round(positionSec * 1e3));
    let durationMs = durationSec && durationSec > 0 ? Math.round(durationSec * 1e3) : 0;
    if (durationMs <= 0 && ctx.savedDurationMs && ctx.savedDurationMs > 0) {
      durationMs = ctx.savedDurationMs;
    }
    if (durationMs <= 0 && ctx.runtimeSeconds && ctx.runtimeSeconds > 0) {
      durationMs = ctx.runtimeSeconds * 1e3;
    }
    if (durationMs <= 0) {
      durationMs = Math.max(timeMs + 6e4, 36e5);
    }
    const isCompleted = durationMs > 0 && timeMs / durationMs >= 0.9;
    try {
      dispatch({
        action: "Load",
        args: {
          model: "Player",
          args: ctx.selected
        }
      });
      await new Promise((r) => setTimeout(r, 350));
      dispatch({
        action: "Player",
        args: {
          action: "TimeChanged",
          args: {
            time: timeMs,
            duration: durationMs,
            device: "stremio-enhanced"
          }
        }
      });
      if (isCompleted) {
        dispatch({
          action: "Player",
          args: { action: "Ended" }
        });
      }
      await new Promise((r) => setTimeout(r, 150));
      dispatch({ action: "Unload" }, "player");
      modalManager.showToast(
        "extPlayerSync",
        "Watch Progress Synced",
        `Saved position: ${formatTime(positionSec)}`,
        "success"
      );
    } catch (err) {
      console.error("[Enhanced ExternalPlayer] Failed to sync watch progress:", err);
    }
  }
  function updateDiscordForExternalPlayer(ev) {
    if (!activeContext?.metaDetails?.name) return;
    const meta = activeContext.metaDetails;
    const statePrefix = ev.state === "paused" ? "Paused" : "Watching";
    let stateStr = statePrefix;
    if (meta.type === "series" && activeContext.seriesInfo?.episode) {
      const isKitsu = (meta.id || "").startsWith("kitsu:");
      const epLabel = !isKitsu && activeContext.seriesInfo.season ? `S${activeContext.seriesInfo.season} E${activeContext.seriesInfo.episode}` : `E${activeContext.seriesInfo.episode}`;
      stateStr = `${statePrefix} ${epLabel}`;
    }
    postEnhancedMessage("setDiscordActivity", {
      details: meta.name,
      state: stateStr,
      image: meta.poster || null
    });
  }
  function launchExternalPlayerIpc(player, streamUrl, customPath, subtitles, startTime) {
    return new Promise((resolve) => {
      const id = "epl_" + Math.random().toString(36).slice(2, 9);
      const timer = setTimeout(() => {
        pendingLaunchRequests.delete(id);
        resolve({ success: false, error: "Timed out launching external player." });
      }, 1e4);
      pendingLaunchRequests.set(id, (res) => {
        clearTimeout(timer);
        resolve(res);
      });
      postEnhancedMessage("launchExternalPlayer", {
        id,
        player,
        streamUrl,
        customPath: customPath || null,
        subtitles,
        startTime: startTime ?? null
      });
    });
  }
  async function launchExternal(player) {
    isLaunching = true;
    lastLaunchTime = Date.now();
    try {
      const state = await waitForPlayerCoreState();
      if (!state) return;
      const streamUrl = state?.stream?.content?.url || state?.selected?.stream?.url || state?.selected?.stream?.externalUrl;
      if (!streamUrl) {
        modalManager.showToast("extPlayerError", "External Player", "Could not get stream URL.", "fail");
        return;
      }
      const savedOffsetMs = Number(state?.libraryItem?.state?.timeOffset || 0);
      const savedDurationMs = Number(state?.libraryItem?.state?.duration || 0);
      const startTimeSec = savedOffsetMs > 5e3 && (savedDurationMs <= 0 || savedOffsetMs / savedDurationMs < 0.9) ? savedOffsetMs / 1e3 : void 0;
      const metaContent = state?.metaItem?.content?.content || state?.metaItem?.content || {};
      const seriesInfo = state?.seriesInfo || {};
      activeContext = {
        selected: state?.selected ?? null,
        metaDetails: {
          id: metaContent.id,
          type: metaContent.type,
          name: metaContent.name,
          poster: metaContent.poster,
          runtime: metaContent.runtime
        },
        seriesInfo: {
          season: seriesInfo.season,
          episode: seriesInfo.episode
        },
        runtimeSeconds: parseRuntimeSeconds(metaContent.runtime),
        savedDurationMs: savedDurationMs > 0 ? savedDurationMs : void 0
      };
      const streamSubs = Array.isArray(state?.stream?.content?.subtitles) ? state.stream.content.subtitles : Array.isArray(state?.selected?.stream?.subtitles) ? state.selected.stream.subtitles : [];
      const extraSubs = Array.isArray(state?.subtitles) ? state.subtitles : [];
      const allSubs = [...streamSubs, ...extraSubs].filter((s) => s && typeof s.url === "string" && s.url.startsWith("http")).map((s) => ({ url: s.url, lang: s.lang || "" }));
      try {
        window.ipc?.postMessage?.(
          JSON.stringify({ type: 6, args: ["mpv-command", ["stop"]] })
        );
      } catch (_) {
      }
      window.history.back();
      const customPath = getExternalPlayerPath(player) || void 0;
      const result = await launchExternalPlayerIpc(player, streamUrl, customPath, allSubs, startTimeSec);
      if (result.success) {
        modalManager.showToast(
          "extPlayerLaunch",
          "External Player",
          `Opening stream in ${player.toUpperCase()}...`,
          "success"
        );
      } else {
        activeContext = null;
        modalManager.showToast(
          "extPlayerError",
          "External Player",
          result.error || "Failed to launch external player.",
          "fail"
        );
      }
    } finally {
      isLaunching = false;
    }
  }
  function checkExternalPlayer() {
    if (isLaunching) return;
    if (Date.now() - lastLaunchTime < LAUNCH_COOLDOWN_MS) return;
    if (currentExternalPlayer === "disabled") return;
    if (!location.hash.startsWith("#/player")) return;
    launchExternal(currentExternalPlayer);
  }
  function setupExternalPlayer() {
    if (initialized9) return;
    initialized9 = true;
    window.__receiveExternalPlayerPaths = function(id, paths) {
      const resolver = pendingPathRequests.get(id);
      if (resolver) {
        pendingPathRequests.delete(id);
        resolver(paths);
      }
    };
    window.__receiveExternalPlayerLaunch = function(id, res) {
      const resolver = pendingLaunchRequests.get(id);
      if (resolver) {
        pendingLaunchRequests.delete(id);
        resolver(res);
      }
    };
    window.__receiveExternalPlayerEvent = async function(ev) {
      if (!ev) return;
      if (ev.type === "position") {
        updateDiscordForExternalPlayer(ev);
      } else if (ev.type === "closed") {
        const ctx = activeContext;
        activeContext = null;
        postEnhancedMessage("clearDiscordActivity");
        if (!ctx) return;
        const pos = typeof ev.position === "number" && Number.isFinite(ev.position) ? ev.position : null;
        const dur = typeof ev.duration === "number" && Number.isFinite(ev.duration) ? ev.duration : null;
        if (pos !== null && pos > 5) {
          await syncProgressToStremio(pos, dur, ctx);
        }
      }
    };
  }

  // src/controller/controllerConfig.ts
  var CONTROLLER_CONFIG_STORAGE_KEY = "enhanced_controller_config";
  var CONFIG_VERSION = 1;
  var DEFAULT_NAV_BINDINGS = {
    navUp: ["dpup"],
    navDown: ["dpdown"],
    navLeft: ["dpleft"],
    navRight: ["dpright"],
    confirm: ["a"],
    back: ["b"],
    prevTab: ["lb"],
    nextTab: ["rb"],
    pageUp: ["lt"],
    pageDown: ["rt"],
    focusSearch: ["y"],
    openSettings: ["start"],
    toggleCursor: ["r3"]
  };
  var DEFAULT_PLAYER_BINDINGS = {
    playPause: ["a"],
    exitPlayer: ["b"],
    focusPlayerControls: ["start"],
    seekBack: ["dpleft"],
    seekForward: ["dpright"],
    seekBackLong: ["lt"],
    seekForwardLong: ["rt"],
    volumeUp: ["dpup"],
    volumeDown: ["dpdown"],
    prevChapter: ["lb"],
    nextChapter: ["rb"],
    cycleSubtitles: ["x"],
    toggleFullscreen: ["y"],
    toggleStats: ["select"],
    cycleAspectRatio: ["l3"],
    openShaderMenu: []
  };
  function isGamescopeEnvironment() {
    return Boolean(window.__INITIAL_ENHANCED_DATA__?.isGamescope);
  }
  function createDefaultControllerConfig() {
    return {
      version: CONFIG_VERSION,
      enabled: isGamescopeEnvironment(),
      ignoreUnfocused: true,
      leftDeadzone: 0.25,
      rightDeadzone: 0.25,
      repeatDelayMs: 350,
      repeatIntervalMs: 95,
      glyphStyle: "auto",
      cursorMode: "toggle",
      cursorSpeed: 12,
      navBindings: cloneBindings(DEFAULT_NAV_BINDINGS),
      playerBindings: cloneBindings(DEFAULT_PLAYER_BINDINGS)
    };
  }
  function cloneBindings(map) {
    const out = {};
    for (const key of Object.keys(map)) {
      out[key] = [...map[key]];
    }
    return out;
  }
  function clamp(val, min, max, fallback) {
    if (typeof val !== "number" || !Number.isFinite(val)) return fallback;
    return Math.max(min, Math.min(max, val));
  }
  function mergeBindings(defaults, saved) {
    const result = cloneBindings(defaults);
    if (!saved || typeof saved !== "object") return result;
    const record = saved;
    for (const key of Object.keys(defaults)) {
      const list = record[key];
      if (Array.isArray(list)) {
        result[key] = list.filter((item) => typeof item === "string");
      }
    }
    return result;
  }
  function loadControllerConfig() {
    const defaults = createDefaultControllerConfig();
    try {
      const raw = localStorage.getItem(CONTROLLER_CONFIG_STORAGE_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return defaults;
      const glyphStyle = parsed.glyphStyle === "xbox" || parsed.glyphStyle === "playstation" || parsed.glyphStyle === "nintendo" || parsed.glyphStyle === "generic" || parsed.glyphStyle === "auto" ? parsed.glyphStyle : defaults.glyphStyle;
      const cursorMode = parsed.cursorMode === "off" || parsed.cursorMode === "toggle" || parsed.cursorMode === "always" ? parsed.cursorMode : defaults.cursorMode;
      return {
        version: CONFIG_VERSION,
        enabled: Boolean(parsed.enabled),
        ignoreUnfocused: parsed.ignoreUnfocused !== false,
        leftDeadzone: clamp(parsed.leftDeadzone, 0.05, 0.6, defaults.leftDeadzone),
        rightDeadzone: clamp(parsed.rightDeadzone, 0.05, 0.6, defaults.rightDeadzone),
        repeatDelayMs: clamp(parsed.repeatDelayMs, 150, 800, defaults.repeatDelayMs),
        repeatIntervalMs: clamp(parsed.repeatIntervalMs, 40, 300, defaults.repeatIntervalMs),
        glyphStyle,
        cursorMode,
        cursorSpeed: clamp(parsed.cursorSpeed, 4, 28, defaults.cursorSpeed),
        navBindings: mergeBindings(DEFAULT_NAV_BINDINGS, parsed.navBindings),
        playerBindings: mergeBindings(DEFAULT_PLAYER_BINDINGS, parsed.playerBindings)
      };
    } catch {
      return defaults;
    }
  }
  function saveControllerConfig(config) {
    try {
      localStorage.setItem(CONTROLLER_CONFIG_STORAGE_KEY, JSON.stringify(config));
    } catch {
    }
  }
  var BUTTON_LABELS = {
    xbox: {
      a: "A",
      b: "B",
      x: "X",
      y: "Y",
      lb: "LB",
      rb: "RB",
      lt: "LT",
      rt: "RT",
      select: "View",
      start: "Menu",
      l3: "LS",
      r3: "RS",
      dpup: "D-Up",
      dpdown: "D-Down",
      dpleft: "D-Left",
      dpright: "D-Right"
    },
    playstation: {
      a: "Cross (\u2715)",
      b: "Circle (\u25CB)",
      x: "Square (\u25A1)",
      y: "Triangle (\u25B3)",
      lb: "L1",
      rb: "R1",
      lt: "L2",
      rt: "R2",
      select: "Select / Share",
      start: "Start / Options",
      l3: "L3",
      r3: "R3",
      dpup: "D-Up",
      dpdown: "D-Down",
      dpleft: "D-Left",
      dpright: "D-Right"
    },
    nintendo: {
      a: "B",
      b: "A",
      x: "Y",
      y: "X",
      lb: "L",
      rb: "R",
      lt: "ZL",
      rt: "ZR",
      select: "Minus (-)",
      start: "Plus (+)",
      l3: "L3",
      r3: "R3",
      dpup: "D-Up",
      dpdown: "D-Down",
      dpleft: "D-Left",
      dpright: "D-Right"
    },
    generic: {
      a: "South (A)",
      b: "East (B)",
      x: "West (X)",
      y: "North (Y)",
      lb: "L1 / LB",
      rb: "R1 / RB",
      lt: "L2 / LT",
      rt: "R2 / RT",
      select: "Select",
      start: "Start",
      l3: "L3",
      r3: "R3",
      dpup: "D-Up",
      dpdown: "D-Down",
      dpleft: "D-Left",
      dpright: "D-Right"
    }
  };
  function formatButtonLabel(button, style) {
    return BUTTON_LABELS[style]?.[button] || BUTTON_LABELS.xbox[button] || button;
  }
  var NAV_ACTION_LABELS = {
    navUp: "Move Up",
    navDown: "Move Down",
    navLeft: "Move Left",
    navRight: "Move Right",
    confirm: "Select / Confirm",
    back: "Back / Close Modal",
    prevTab: "Previous Sidebar Tab",
    nextTab: "Next Sidebar Tab",
    pageUp: "Scroll Page Up",
    pageDown: "Scroll Page Down",
    focusSearch: "Focus Search Bar",
    openSettings: "Open Settings",
    toggleCursor: "Toggle Virtual Mouse Cursor"
  };
  var PLAYER_ACTION_LABELS = {
    playPause: "Play / Pause",
    exitPlayer: "Exit Player / Close Menu",
    focusPlayerControls: "Focus Bottom Player Bar",
    seekBack: "Seek Backward (-10s)",
    seekForward: "Seek Forward (+10s)",
    seekBackLong: "Seek Backward Long (-60s)",
    seekForwardLong: "Seek Forward Long (+60s)",
    volumeUp: "Volume Up",
    volumeDown: "Volume Down",
    prevChapter: "Previous Chapter",
    nextChapter: "Next Chapter",
    cycleSubtitles: "Open / Toggle Subtitles",
    toggleFullscreen: "Toggle Fullscreen",
    toggleStats: "Toggle Stats for Nerds",
    cycleAspectRatio: "Cycle Aspect Ratio",
    openShaderMenu: "Open Quick Shader Menu"
  };

  // src/controller/controllerTypes.ts
  var CANONICAL_BUTTONS = [
    "a",
    "b",
    "x",
    "y",
    "lb",
    "rb",
    "lt",
    "rt",
    "select",
    "start",
    "l3",
    "r3",
    "dpup",
    "dpdown",
    "dpleft",
    "dpright"
  ];

  // src/controller/controllerShim.ts
  var shimInstalled = false;
  var suppressed = false;
  function readInitialEnabledFromStorage() {
    try {
      const raw = localStorage.getItem(CONTROLLER_CONFIG_STORAGE_KEY);
      if (!raw) return isGamescopeEnvironment();
      const parsed = JSON.parse(raw);
      return Boolean(parsed?.enabled);
    } catch {
      return isGamescopeEnvironment();
    }
  }
  function setupControllerShim() {
    if (shimInstalled) return;
    shimInstalled = true;
    suppressed = readInitialEnabledFromStorage();
    const origGetGamepads = typeof Navigator !== "undefined" && Navigator.prototype && typeof Navigator.prototype.getGamepads === "function" ? Navigator.prototype.getGamepads : navigator && typeof navigator.getGamepads === "function" ? navigator.getGamepads.bind(navigator) : null;
    if (typeof Navigator !== "undefined" && Navigator.prototype && origGetGamepads) {
      try {
        Object.defineProperty(Navigator.prototype, "getGamepads", {
          configurable: true,
          writable: true,
          value: function getGamepads() {
            if (suppressed) {
              return [null, null, null, null];
            }
            return origGetGamepads.call(this);
          }
        });
      } catch (_) {
      }
    }
    const blockEvent = (e) => {
      if (suppressed) {
        e.stopImmediatePropagation();
      }
    };
    window.addEventListener("gamepadconnected", blockEvent, true);
    window.addEventListener("gamepaddisconnected", blockEvent, true);
    window.__STREMIO_ENHANCED_GAMEPAD_SHIM__ = {
      setSuppressed(next) {
        suppressed = Boolean(next);
      },
      isSuppressed() {
        return suppressed;
      }
    };
  }
  function setNativeGamepadSuppressed(next) {
    suppressed = Boolean(next);
    if (window.__STREMIO_ENHANCED_GAMEPAD_SHIM__) {
      window.__STREMIO_ENHANCED_GAMEPAD_SHIM__.setSuppressed(suppressed);
    }
  }

  // src/controller/controllerEngine.ts
  var BUTTON_PRESS_THRESHOLD = 0.5;
  var STICK_DIR_THRESHOLD = 0.5;
  var CURSOR_ELEMENT_ID = "stremio-enhanced-virtual-cursor";
  var SEARCH_INPUT_SELECTOR = '[class*="search-input-"]';
  var PLAYER_DRAWER_SELECTOR = [
    '[class*="subtitles-menu-container-"]',
    '[class*="audio-menu-container-"]',
    '[class*="videos-menu-container-"]',
    '[class*="speed-menu-container-"]',
    '[class*="options-menu-container-"]',
    '[class*="info-menu-container-"]',
    '[class*="statistics-menu-container-"]',
    '[class*="side-drawer-"]',
    '[class*="modal-dialog-container-"]',
    "#stremio-enhanced-shader-popover",
    "#enhanced-controller-select-modal",
    '[id^="alert-modal-"]'
  ].join(", ");
  var MODAL_SELECTOR = [
    "#enhanced-controller-select-modal",
    '[class*="modal-dialog-container-"]',
    '[id^="alert-modal-"]',
    '[id$="-settings-modal"]',
    '[id^="enhanced-prompt-modal"]',
    '[class*="modals-container-"] > *'
  ].join(", ");
  function createZeroButtons() {
    return {
      a: 0,
      b: 0,
      x: 0,
      y: 0,
      lb: 0,
      rb: 0,
      lt: 0,
      rt: 0,
      select: 0,
      start: 0,
      l3: 0,
      r3: 0,
      dpup: 0,
      dpdown: 0,
      dpleft: 0,
      dpright: 0
    };
  }
  function applyRadialDeadzone(x, y, deadzone) {
    const mag = Math.hypot(x, y);
    if (mag <= deadzone) return { x: 0, y: 0 };
    const scaled = Math.min(1, (mag - deadzone) / Math.max(1e-3, 1 - deadzone));
    return { x: x / mag * scaled, y: y / mag * scaled };
  }
  function isElementVisible(el) {
    if (!el || !el.isConnected) return false;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    if (rect.right <= 4 || rect.left >= window.innerWidth - 4 || rect.bottom <= 4 || rect.top >= window.innerHeight - 4) {
      return false;
    }
    const style = window.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden" || style.visibility === "collapse" || parseFloat(style.opacity) <= 0.05 || style.pointerEvents === "none") {
      return false;
    }
    let anc = el.parentElement;
    while (anc && anc !== document.documentElement) {
      const ancStyle = window.getComputedStyle(anc);
      if (ancStyle.display === "none" || ancStyle.visibility === "hidden" || parseFloat(ancStyle.opacity) <= 0.05) {
        return false;
      }
      anc = anc.parentElement;
    }
    return true;
  }
  function isPlayerRoute6() {
    const hash = window.location.hash || "";
    if (hash.startsWith("#/player") || hash.includes("/player/")) return true;
    return document.querySelector('[class*="player-container"]') !== null;
  }
  function isPlayerDrawerOpen() {
    const matches = document.querySelectorAll(PLAYER_DRAWER_SELECTOR);
    for (let i = 0; i < matches.length; i++) {
      const el = matches[i];
      if (el.closest('[class*="control-bar-container-"], [class*="horizontal-nav-bar"]')) continue;
      if (!isElementVisible(el)) continue;
      if (el.id === "stremio-enhanced-shader-popover" || el.id === "enhanced-controller-select-modal" || el.querySelector('button, a[href], [tabindex], [role="button"], input, [class*="option-"], [class*="item-"]')) {
        return true;
      }
    }
    return false;
  }
  function isAnyModalOpen() {
    const matches = document.querySelectorAll(MODAL_SELECTOR);
    for (let i = 0; i < matches.length; i++) {
      if (isElementVisible(matches[i])) return true;
    }
    return false;
  }
  function dispatchNavCommand(detail) {
    window.dispatchEvent(new CustomEvent("stremio-enhanced-nav", { detail }));
  }
  function dispatchSyntheticKey(key, opts = {}) {
    const code = key === " " ? "Space" : key.length === 1 ? `Key${key.toUpperCase()}` : key;
    const keyCodeMap = {
      " ": 32,
      ArrowLeft: 37,
      ArrowUp: 38,
      ArrowRight: 39,
      ArrowDown: 40,
      Escape: 27
    };
    const numericKeyCode = keyCodeMap[key] || (key.length === 1 ? key.toUpperCase().charCodeAt(0) : 0);
    const init = {
      key,
      code,
      keyCode: numericKeyCode,
      which: numericKeyCode,
      shiftKey: Boolean(opts.shiftKey),
      ctrlKey: Boolean(opts.ctrlKey),
      altKey: Boolean(opts.altKey),
      bubbles: true,
      cancelable: true,
      composed: true
    };
    const target = (document.activeElement instanceof Element ? document.activeElement : null) || document.body || document;
    target.dispatchEvent(new KeyboardEvent("keydown", init));
    target.dispatchEvent(new KeyboardEvent("keyup", init));
  }
  function dispatchDomMouseEvent(ev) {
    const target = document.elementFromPoint(ev.x, ev.y);
    if (!target) return;
    const baseOpts = {
      bubbles: true,
      cancelable: true,
      clientX: ev.x,
      clientY: ev.y,
      button: 0,
      buttons: ev.type === "down" ? 1 : 0
    };
    if (ev.type === "enter" || ev.type === "move") {
      target.dispatchEvent(new MouseEvent("mousemove", baseOpts));
    } else if (ev.type === "down") {
      target.dispatchEvent(new MouseEvent("mousedown", baseOpts));
    } else if (ev.type === "up") {
      target.dispatchEvent(new MouseEvent("mouseup", baseOpts));
      const clickable = target.closest('a, button, [role="button"], [role="switch"], [tabindex], input, label') || target;
      clickable.click();
    } else if (ev.type === "wheel") {
      const deltaY = Math.round(ev.deltaY || 0);
      let cur = target;
      while (cur && cur !== document.documentElement) {
        const style = window.getComputedStyle(cur);
        if ((style.overflowY === "auto" || style.overflowY === "scroll") && cur.scrollHeight > cur.clientHeight + 4) {
          cur.scrollBy({ top: -deltaY, behavior: "auto" });
          return;
        }
        cur = cur.parentElement;
      }
      window.scrollBy({ top: -deltaY, behavior: "auto" });
    }
  }
  function createLinuxShellControllerAdapter() {
    const pendingSetEnabled = /* @__PURE__ */ new Map();
    const pendingGetConnected = /* @__PURE__ */ new Map();
    const eventCallbacks = /* @__PURE__ */ new Set();
    window.__receiveControllerSetEnabled = function(id, res) {
      const resolve = pendingSetEnabled.get(id);
      if (resolve) {
        pendingSetEnabled.delete(id);
        resolve(res || { ok: true });
      }
    };
    window.__receiveConnectedControllers = function(id, list) {
      const resolve = pendingGetConnected.get(id);
      if (resolve) {
        pendingGetConnected.delete(id);
        resolve(Array.isArray(list) ? list : []);
      }
    };
    window.__receiveControllerEvent = function(event) {
      if (!event) return;
      for (const cb of Array.from(eventCallbacks)) {
        try {
          cb(event);
        } catch (_) {
        }
      }
    };
    return {
      setEnabled: (enabled) => new Promise((resolve) => {
        const id = "ce_" + Math.random().toString(36).slice(2, 9);
        const timer = setTimeout(() => {
          pendingSetEnabled.delete(id);
          resolve({ ok: true });
        }, 4e3);
        pendingSetEnabled.set(id, (res) => {
          clearTimeout(timer);
          resolve(res);
        });
        postEnhancedMessage("setControllerEnabled", { id, enabled });
      }),
      getConnectedControllers: () => new Promise((resolve) => {
        const id = "cg_" + Math.random().toString(36).slice(2, 9);
        const timer = setTimeout(() => {
          pendingGetConnected.delete(id);
          resolve([]);
        }, 3e3);
        pendingGetConnected.set(id, (list) => {
          clearTimeout(timer);
          resolve(list);
        });
        postEnhancedMessage("getConnectedControllers", { id });
      }),
      onEvent: (cb) => {
        eventCallbacks.add(cb);
        return () => eventCallbacks.delete(cb);
      },
      sendMouseEvent: (ev) => dispatchDomMouseEvent(ev),
      toggleFullscreen: () => postEnhancedMessage("toggleFullscreen")
    };
  }
  var ControllerEngine = class {
    constructor() {
      this.adapter = null;
      this.setNativeSuppressedFn = null;
      this.unsubHost = null;
      this.config = loadControllerConfig();
      this.controllers = /* @__PURE__ */ new Map();
      this.rafId = null;
      this.lastFrameTs = 0;
      this.listeners = /* @__PURE__ */ new Set();
      this.captureResolve = null;
      this.cursorActive = false;
      this.cursorX = 0;
      this.cursorY = 0;
      this.cursorEl = null;
      this.cursorMouseDown = false;
      this.ignoreMouseHideUntil = 0;
      this.playerControlsFocused = false;
    }
    init(adapter, setNativeSuppressed) {
      if (this.adapter) return;
      this.adapter = adapter;
      this.setNativeSuppressedFn = setNativeSuppressed ?? null;
      this.config = loadControllerConfig();
      this.cursorX = Math.round(window.innerWidth / 2);
      this.cursorY = Math.round(window.innerHeight / 2);
      this.unsubHost = adapter.onEvent((ev) => this.handleHostEvent(ev));
      window.addEventListener("mousemove", () => {
        if (Date.now() < this.ignoreMouseHideUntil) return;
        if (this.cursorActive && this.config.cursorMode !== "always") {
          this.setCursorActive(false, false);
        } else if (this.cursorEl && this.cursorEl.style.display !== "none") {
          this.cursorEl.style.display = "none";
        }
      }, { passive: true });
      window.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && this.captureResolve) {
          e.preventDefault();
          e.stopPropagation();
          this.cancelCapture();
        }
      }, true);
      if (this.config.enabled) {
        this.applyEnabledState(true).then((res) => {
          if (!res.ok) {
            this.config = { ...this.config, enabled: false };
            saveControllerConfig(this.config);
            this.setNativeSuppressedFn?.(false);
            this.notifyListeners();
          }
        }).catch(() => {
          this.setNativeSuppressedFn?.(false);
        });
      } else {
        this.setNativeSuppressedFn?.(false);
      }
    }
    getConfig() {
      return this.config;
    }
    getConnectedControllers() {
      return Array.from(this.controllers.values()).map((c) => c.info);
    }
    getEffectiveGlyphStyle() {
      if (this.config.glyphStyle !== "auto") {
        return this.config.glyphStyle;
      }
      const first = this.controllers.values().next().value;
      return first ? first.info.glyphStyle : "xbox";
    }
    subscribe(listener) {
      this.listeners.add(listener);
      return () => this.listeners.delete(listener);
    }
    notifyListeners() {
      for (const fn of this.listeners) {
        try {
          fn();
        } catch {
        }
      }
    }
    async updateConfig(patch) {
      const prevEnabled = this.config.enabled;
      this.config = { ...this.config, ...patch };
      saveControllerConfig(this.config);
      if (this.config.cursorMode === "off" && this.cursorActive) {
        this.setCursorActive(false, false);
      } else if (this.config.cursorMode === "always" && this.config.enabled) {
        this.setCursorActive(true, false);
      }
      let result = { ok: true };
      if (prevEnabled !== this.config.enabled) {
        result = await this.applyEnabledState(this.config.enabled);
        if (!result.ok && this.config.enabled) {
          this.config = { ...this.config, enabled: false };
          saveControllerConfig(this.config);
          this.setNativeSuppressedFn?.(false);
        }
      }
      this.notifyListeners();
      return result;
    }
    async resetBindingsToDefaults() {
      const defaults = createDefaultControllerConfig();
      await this.updateConfig({
        navBindings: defaults.navBindings,
        playerBindings: defaults.playerBindings
      });
    }
    captureNextButton() {
      this.cancelCapture();
      return new Promise((resolve) => {
        this.captureResolve = resolve;
      });
    }
    cancelCapture() {
      if (this.captureResolve) {
        const fn = this.captureResolve;
        this.captureResolve = null;
        fn(null);
      }
    }
    async applyEnabledState(nextEnabled) {
      this.setNativeSuppressedFn?.(nextEnabled);
      if (!this.adapter) return { ok: false, error: "Controller host adapter not initialized." };
      const res = await this.adapter.setEnabled(nextEnabled);
      if (!res.ok) {
        return res;
      }
      if (nextEnabled) {
        const existing = await this.adapter.getConnectedControllers().catch(() => []);
        for (const info of existing) {
          if (!this.controllers.has(info.id)) {
            this.controllers.set(info.id, {
              info,
              buttons: createZeroButtons(),
              prevButtons: createZeroButtons(),
              axes: { lx: 0, ly: 0, rx: 0, ry: 0 },
              focused: document.hasFocus(),
              repeatStates: /* @__PURE__ */ new Map()
            });
          }
        }
        if (this.config.cursorMode === "always") {
          this.setCursorActive(true, false);
        }
        this.startLoop();
      } else {
        this.stopLoop();
        this.cancelCapture();
        this.setCursorActive(false, false);
        this.controllers.clear();
      }
      this.notifyListeners();
      return { ok: true };
    }
    handleHostEvent(event) {
      if (event.type === "connected") {
        const info = event.controller;
        const isNew = !this.controllers.has(info.id);
        this.controllers.set(info.id, {
          info,
          buttons: createZeroButtons(),
          prevButtons: createZeroButtons(),
          axes: { lx: 0, ly: 0, rx: 0, ry: 0 },
          focused: true,
          repeatStates: /* @__PURE__ */ new Map()
        });
        if (isNew && this.config.enabled) {
          modalManager.showToast("controllerConnectedToast", "Controller Connected", info.name, "info");
        }
        this.notifyListeners();
      } else if (event.type === "disconnected") {
        const existing = this.controllers.get(event.id);
        this.controllers.delete(event.id);
        if (existing && this.config.enabled) {
          modalManager.showToast("controllerDisconnectedToast", "Controller Disconnected", existing.info.name, "info");
        }
        this.notifyListeners();
      } else if (event.type === "state") {
        const entry = this.controllers.get(event.id);
        if (!entry) return;
        entry.buttons = event.buttons;
        entry.axes = event.axes;
        entry.focused = event.focused;
      } else if (event.type === "error") {
        modalManager.showToast("controllerErrorToast", "Controller Error", event.message, "fail");
      }
    }
    startLoop() {
      if (this.rafId !== null) return;
      this.lastFrameTs = performance.now();
      const tick = (now) => {
        if (!this.config.enabled) {
          this.rafId = null;
          return;
        }
        const dt = Math.min(50, Math.max(1, now - this.lastFrameTs));
        this.lastFrameTs = now;
        this.processFrame(now, dt);
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }
    stopLoop() {
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }
    processFrame(now, dtMs) {
      for (const entry of this.controllers.values()) {
        const isFocused = entry.focused || document.hasFocus();
        if (this.config.ignoreUnfocused && !isFocused) {
          entry.prevButtons = { ...entry.buttons };
          entry.repeatStates.clear();
          continue;
        }
        if (this.captureResolve) {
          for (const btn of CANONICAL_BUTTONS) {
            const downNow = entry.buttons[btn] >= BUTTON_PRESS_THRESHOLD;
            const downPrev = entry.prevButtons[btn] >= BUTTON_PRESS_THRESHOLD;
            if (downNow && !downPrev) {
              const resolve = this.captureResolve;
              this.captureResolve = null;
              entry.prevButtons = { ...entry.buttons };
              resolve(btn);
              return;
            }
          }
          entry.prevButtons = { ...entry.buttons };
          continue;
        }
        const leftStick = applyRadialDeadzone(entry.axes.lx, entry.axes.ly, this.config.leftDeadzone);
        const rightStick = applyRadialDeadzone(entry.axes.rx, entry.axes.ry, this.config.rightDeadzone);
        const justPressed = /* @__PURE__ */ new Set();
        const held = /* @__PURE__ */ new Set();
        const justReleased = /* @__PURE__ */ new Set();
        for (const btn of CANONICAL_BUTTONS) {
          const isDown = entry.buttons[btn] >= BUTTON_PRESS_THRESHOLD;
          const wasDown = entry.prevButtons[btn] >= BUTTON_PRESS_THRESHOLD;
          if (isDown) held.add(btn);
          if (isDown && !wasDown) justPressed.add(btn);
          if (!isDown && wasDown) justReleased.add(btn);
        }
        entry.prevButtons = { ...entry.buttons };
        if (this.config.cursorMode === "toggle" && this.matchesAny(justPressed, this.config.navBindings.toggleCursor)) {
          this.setCursorActive(!this.cursorActive, true);
          continue;
        }
        const cursorStick = this.cursorActive ? Math.hypot(leftStick.x, leftStick.y) > Math.hypot(rightStick.x, rightStick.y) ? leftStick : rightStick : this.config.cursorMode === "always" ? rightStick : { x: 0, y: 0 };
        if (Math.hypot(cursorStick.x, cursorStick.y) > 0.01) {
          if (!this.cursorActive && this.config.cursorMode === "always") {
            this.setCursorActive(true, false);
          }
          if (this.cursorActive) {
            this.moveVirtualCursor(cursorStick.x, cursorStick.y, dtMs);
          }
        }
        if (this.cursorActive) {
          const clickPressed = this.matchesAny(justPressed, this.config.navBindings.confirm) || justPressed.has("rt");
          const clickReleased = this.matchesAny(justReleased, this.config.navBindings.confirm) || justReleased.has("rt");
          if (clickPressed && !this.cursorMouseDown) {
            const hitEl = document.elementFromPoint(this.cursorX, this.cursorY);
            const selectEl = hitEl?.closest?.("select");
            if (selectEl) {
              dispatchNavCommand({ cmd: "openSelectAt", x: this.cursorX, y: this.cursorY });
            } else {
              this.cursorMouseDown = true;
              this.sendCursorMouse("down");
            }
          }
          if (clickReleased && this.cursorMouseDown) {
            this.cursorMouseDown = false;
            this.sendCursorMouse("up");
          }
          if (Math.abs(rightStick.y) > 0.35 && cursorStick === leftStick) {
            this.sendCursorMouse("wheel", -rightStick.y * 45);
          }
          if (this.config.cursorMode === "toggle" && this.matchesAny(justPressed, this.config.navBindings.back)) {
            this.setCursorActive(false, true);
            continue;
          }
          if (this.config.cursorMode === "toggle") {
            continue;
          }
        }
        const onPlayer = isPlayerRoute6();
        if (!onPlayer && this.playerControlsFocused) {
          this.playerControlsFocused = false;
        }
        if (onPlayer) {
          const drawerOpen = isPlayerDrawerOpen();
          if (drawerOpen) {
            this.handlePlayerDrawerInput(entry, now, justPressed, held, leftStick);
          } else if (this.playerControlsFocused) {
            this.handlePlayerControlsBarInput(entry, now, justPressed, held, leftStick);
          } else {
            this.handlePlayerInput(entry, now, justPressed, held, leftStick);
          }
        } else {
          this.handleNavInput(entry, now, justPressed, held, leftStick);
        }
      }
    }
    matchesAny(set, bindings) {
      if (!bindings) return false;
      for (let i = 0; i < bindings.length; i++) {
        if (set.has(bindings[i])) return true;
      }
      return false;
    }
    shouldFireRepeat(entry, key, isActive, now) {
      let state = entry.repeatStates.get(key);
      if (!state) {
        state = { active: false, nextFireAt: 0 };
        entry.repeatStates.set(key, state);
      }
      if (!isActive) {
        state.active = false;
        return false;
      }
      if (!state.active) {
        state.active = true;
        state.nextFireAt = now + this.config.repeatDelayMs;
        return true;
      }
      if (now >= state.nextFireAt) {
        state.nextFireAt = now + this.config.repeatIntervalMs;
        return true;
      }
      return false;
    }
    handleNavInput(entry, now, justPressed, held, leftStick) {
      const b = this.config.navBindings;
      const upHeld = this.matchesAny(held, b.navUp) || leftStick.y < -STICK_DIR_THRESHOLD;
      const downHeld = this.matchesAny(held, b.navDown) || leftStick.y > STICK_DIR_THRESHOLD;
      const leftHeld = this.matchesAny(held, b.navLeft) || leftStick.x < -STICK_DIR_THRESHOLD;
      const rightHeld = this.matchesAny(held, b.navRight) || leftStick.x > STICK_DIR_THRESHOLD;
      if (this.shouldFireRepeat(entry, "nav:up", upHeld, now)) dispatchNavCommand({ cmd: "navigate", dir: "up" });
      if (this.shouldFireRepeat(entry, "nav:down", downHeld, now)) dispatchNavCommand({ cmd: "navigate", dir: "down" });
      if (this.shouldFireRepeat(entry, "nav:left", leftHeld, now)) dispatchNavCommand({ cmd: "navigate", dir: "left" });
      if (this.shouldFireRepeat(entry, "nav:right", rightHeld, now)) dispatchNavCommand({ cmd: "navigate", dir: "right" });
      if (this.matchesAny(justPressed, b.confirm)) {
        dispatchNavCommand({ cmd: "activate" });
      }
      if (this.matchesAny(justPressed, b.back)) {
        if (isAnyModalOpen()) {
          dispatchNavCommand({ cmd: "closeModal" });
        } else {
          window.history.back();
        }
      }
      if (this.matchesAny(justPressed, b.prevTab)) {
        dispatchNavCommand({ cmd: "cycleTab", delta: -1 });
      }
      if (this.matchesAny(justPressed, b.nextTab)) {
        dispatchNavCommand({ cmd: "cycleTab", delta: 1 });
      }
      const pageUpHeld = this.matchesAny(held, b.pageUp);
      const pageDownHeld = this.matchesAny(held, b.pageDown);
      if (this.shouldFireRepeat(entry, "nav:pageUp", pageUpHeld && !pageDownHeld, now)) {
        this.scrollActiveContainer(-Math.round(window.innerHeight * 0.6));
      }
      if (this.shouldFireRepeat(entry, "nav:pageDown", pageDownHeld && !pageUpHeld, now)) {
        this.scrollActiveContainer(Math.round(window.innerHeight * 0.6));
      }
      if (this.matchesAny(justPressed, b.focusSearch)) {
        const searchInput = document.querySelector(SEARCH_INPUT_SELECTOR);
        if (searchInput) {
          searchInput.focus();
          searchInput.click();
        } else {
          window.location.hash = "#/search";
        }
      }
      if (this.matchesAny(justPressed, b.openSettings)) {
        if (!window.location.hash.startsWith("#/settings")) {
          window.location.hash = "#/settings";
        } else {
          window.history.back();
        }
      }
    }
    sendPlayerKey(_keyCode, fallbackKey, opts = {}) {
      dispatchSyntheticKey(fallbackKey, opts);
    }
    closePlayerDrawers() {
      const shaderOverlay = document.getElementById("stremio-enhanced-shader-popover");
      if (shaderOverlay && isElementVisible(shaderOverlay)) {
        this.sendPlayerKey("Escape", "Escape");
        return true;
      }
      const selectModal = document.getElementById("enhanced-controller-select-modal");
      if (selectModal) {
        selectModal.remove();
        return true;
      }
      this.sendPlayerKey("Escape", "Escape");
      const drawers = document.querySelectorAll(PLAYER_DRAWER_SELECTOR);
      for (let i = drawers.length - 1; i >= 0; i--) {
        const d = drawers[i];
        if (!isElementVisible(d)) continue;
        const closeBtn = d.querySelector('[class*="close-button"], [aria-label*="Close" i]');
        if (closeBtn && isElementVisible(closeBtn)) {
          closeBtn.click();
          break;
        }
      }
      return true;
    }
    handlePlayerDrawerInput(entry, now, justPressed, held, leftStick) {
      const nb = this.config.navBindings;
      const pb = this.config.playerBindings;
      const upHeld = this.matchesAny(held, nb.navUp) || leftStick.y < -STICK_DIR_THRESHOLD;
      const downHeld = this.matchesAny(held, nb.navDown) || leftStick.y > STICK_DIR_THRESHOLD;
      const leftHeld = this.matchesAny(held, nb.navLeft) || leftStick.x < -STICK_DIR_THRESHOLD;
      const rightHeld = this.matchesAny(held, nb.navRight) || leftStick.x > STICK_DIR_THRESHOLD;
      if (this.shouldFireRepeat(entry, "nav:up", upHeld, now)) dispatchNavCommand({ cmd: "navigate", dir: "up" });
      if (this.shouldFireRepeat(entry, "nav:down", downHeld, now)) dispatchNavCommand({ cmd: "navigate", dir: "down" });
      if (this.shouldFireRepeat(entry, "nav:left", leftHeld, now)) dispatchNavCommand({ cmd: "navigate", dir: "left" });
      if (this.shouldFireRepeat(entry, "nav:right", rightHeld, now)) dispatchNavCommand({ cmd: "navigate", dir: "right" });
      if (this.matchesAny(justPressed, nb.confirm)) {
        dispatchNavCommand({ cmd: "activate" });
      }
      if (this.matchesAny(justPressed, nb.back) || this.matchesAny(justPressed, pb.exitPlayer)) {
        this.closePlayerDrawers();
      }
    }
    handlePlayerControlsBarInput(entry, now, justPressed, held, leftStick) {
      const nb = this.config.navBindings;
      const pb = this.config.playerBindings;
      if (this.matchesAny(justPressed, pb.focusPlayerControls) || this.matchesAny(justPressed, nb.back) || this.matchesAny(justPressed, pb.exitPlayer)) {
        this.playerControlsFocused = false;
        dispatchNavCommand({ cmd: "blurFocus" });
        return;
      }
      const leftHeld = this.matchesAny(held, nb.navLeft) || leftStick.x < -STICK_DIR_THRESHOLD;
      const rightHeld = this.matchesAny(held, nb.navRight) || leftStick.x > STICK_DIR_THRESHOLD;
      const upHeld = this.matchesAny(held, nb.navUp) || leftStick.y < -STICK_DIR_THRESHOLD;
      const downHeld = this.matchesAny(held, nb.navDown) || leftStick.y > STICK_DIR_THRESHOLD;
      if (this.shouldFireRepeat(entry, "pbar:left", leftHeld, now)) {
        dispatchNavCommand({ cmd: "navigatePlayerControls", dir: "left" });
      }
      if (this.shouldFireRepeat(entry, "pbar:right", rightHeld, now)) {
        dispatchNavCommand({ cmd: "navigatePlayerControls", dir: "right" });
      }
      if (this.shouldFireRepeat(entry, "pbar:up", upHeld, now)) {
        dispatchNavCommand({ cmd: "navigatePlayerControls", dir: "up" });
      }
      if (this.shouldFireRepeat(entry, "pbar:down", downHeld, now)) {
        dispatchNavCommand({ cmd: "navigatePlayerControls", dir: "down" });
      }
      if (this.matchesAny(justPressed, nb.confirm)) {
        dispatchNavCommand({ cmd: "activate" });
        setTimeout(() => {
          if (isPlayerDrawerOpen()) {
            dispatchNavCommand({ cmd: "focusFirst" });
          }
        }, 80);
      }
    }
    handlePlayerInput(entry, now, justPressed, held, leftStick) {
      const b = this.config.playerBindings;
      if (this.matchesAny(justPressed, b.focusPlayerControls)) {
        this.playerControlsFocused = true;
        this.adapter?.sendMouseEvent({
          type: "move",
          x: Math.round(window.innerWidth / 2),
          y: Math.max(0, window.innerHeight - 60),
          viewportWidth: window.innerWidth,
          viewportHeight: window.innerHeight
        });
        setTimeout(() => dispatchNavCommand({ cmd: "focusPlayerControls" }), 30);
        return;
      }
      if (this.matchesAny(justPressed, b.playPause)) {
        if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body) {
          document.activeElement.blur();
        }
        this.sendPlayerKey("Space", " ");
      }
      if (this.matchesAny(justPressed, b.exitPlayer)) {
        if (isPlayerDrawerOpen()) {
          this.closePlayerDrawers();
        } else {
          window.history.back();
        }
        return;
      }
      const seekBackHeld = this.matchesAny(held, b.seekBack) || leftStick.x < -STICK_DIR_THRESHOLD;
      const seekFwdHeld = this.matchesAny(held, b.seekForward) || leftStick.x > STICK_DIR_THRESHOLD;
      const volUpHeld = this.matchesAny(held, b.volumeUp) || leftStick.y < -STICK_DIR_THRESHOLD;
      const volDownHeld = this.matchesAny(held, b.volumeDown) || leftStick.y > STICK_DIR_THRESHOLD;
      if (this.shouldFireRepeat(entry, "player:seekBack", seekBackHeld, now)) {
        this.sendPlayerKey("Left", "ArrowLeft");
      }
      if (this.shouldFireRepeat(entry, "player:seekFwd", seekFwdHeld, now)) {
        this.sendPlayerKey("Right", "ArrowRight");
      }
      if (this.shouldFireRepeat(entry, "player:seekBackLong", this.matchesAny(held, b.seekBackLong), now)) {
        this.sendPlayerKey("Left", "ArrowLeft", { shiftKey: true });
      }
      if (this.shouldFireRepeat(entry, "player:seekFwdLong", this.matchesAny(held, b.seekForwardLong), now)) {
        this.sendPlayerKey("Right", "ArrowRight", { shiftKey: true });
      }
      if (this.shouldFireRepeat(entry, "player:volUp", volUpHeld, now)) {
        this.sendPlayerKey("Up", "ArrowUp");
      }
      if (this.shouldFireRepeat(entry, "player:volDown", volDownHeld, now)) {
        this.sendPlayerKey("Down", "ArrowDown");
      }
      if (this.matchesAny(justPressed, b.prevChapter)) {
        this.sendPlayerKey("Left", "ArrowLeft", { altKey: true });
      }
      if (this.matchesAny(justPressed, b.nextChapter)) {
        this.sendPlayerKey("Right", "ArrowRight", { altKey: true });
      }
      if (this.matchesAny(justPressed, b.cycleSubtitles)) {
        const subBtn = document.querySelector(
          '[title*="Subtitle" i], [aria-label*="Subtitle" i], [class*="subtitles-button"]'
        );
        if (subBtn) subBtn.click();
        else this.sendPlayerKey("S", "s");
      }
      if (this.matchesAny(justPressed, b.toggleFullscreen)) {
        if (this.adapter?.toggleFullscreen) {
          this.adapter.toggleFullscreen();
        } else {
          this.sendPlayerKey("F", "f");
        }
      }
      if (this.matchesAny(justPressed, b.toggleStats)) {
        toggleStatsOverlay();
      }
      if (this.matchesAny(justPressed, b.cycleAspectRatio)) {
        cycleAspectRatio();
      }
      if (this.matchesAny(justPressed, b.openShaderMenu)) {
        toggleShaderPopover();
      }
    }
    scrollActiveContainer(deltaY) {
      const active = document.activeElement;
      let cur = active;
      while (cur && cur !== document.documentElement) {
        const style = window.getComputedStyle(cur);
        if ((style.overflowY === "auto" || style.overflowY === "scroll") && cur.scrollHeight > cur.clientHeight + 4) {
          cur.scrollBy({ top: deltaY, behavior: "smooth" });
          return;
        }
        cur = cur.parentElement;
      }
      window.scrollBy({ top: deltaY, behavior: "smooth" });
    }
    sendCursorMouse(type, deltaY) {
      this.ignoreMouseHideUntil = Date.now() + 180;
      this.adapter?.sendMouseEvent({
        type,
        x: this.cursorX,
        y: this.cursorY,
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        deltaY
      });
    }
    ensureCursorElement() {
      if (this.cursorEl && this.cursorEl.isConnected) return this.cursorEl;
      const el = document.createElement("div");
      el.id = CURSOR_ELEMENT_ID;
      Object.assign(el.style, {
        position: "fixed",
        left: "0px",
        top: "0px",
        width: "22px",
        height: "22px",
        borderRadius: "50%",
        border: "2px solid #ffffff",
        background: "rgba(123, 91, 245, 0.35)",
        boxShadow: "0 0 0 2px rgba(0,0,0,0.65), 0 4px 12px rgba(0,0,0,0.45)",
        pointerEvents: "none",
        zIndex: "2147483647",
        transform: "translate(-50%, -50%)",
        display: "none"
      });
      const dot = document.createElement("div");
      Object.assign(dot.style, {
        position: "absolute",
        left: "50%",
        top: "50%",
        width: "4px",
        height: "4px",
        borderRadius: "50%",
        background: "#ffffff",
        transform: "translate(-50%, -50%)"
      });
      el.appendChild(dot);
      document.body.appendChild(el);
      this.cursorEl = el;
      return el;
    }
    setCursorActive(active, showToast) {
      this.cursorActive = active;
      if (!active && this.cursorMouseDown) {
        this.cursorMouseDown = false;
        this.sendCursorMouse("up");
      }
      if (active) {
        const el = this.ensureCursorElement();
        el.style.left = `${this.cursorX}px`;
        el.style.top = `${this.cursorY}px`;
        el.style.display = "block";
        this.sendCursorMouse("enter");
      } else if (this.cursorEl) {
        this.cursorEl.style.display = "none";
      }
      if (showToast) {
        modalManager.showToast(
          "controllerCursorToast",
          "Virtual Mouse Cursor",
          active ? "Enabled (Stick to move, Confirm to click, Back to exit)" : "Disabled",
          "info"
        );
      }
    }
    moveVirtualCursor(dx, dy, dtMs) {
      const speed = this.config.cursorSpeed * (dtMs / 16.67);
      const curveX = Math.sign(dx) * Math.pow(Math.abs(dx), 1.35);
      const curveY = Math.sign(dy) * Math.pow(Math.abs(dy), 1.35);
      this.cursorX = Math.max(0, Math.min(window.innerWidth - 1, this.cursorX + curveX * speed));
      this.cursorY = Math.max(0, Math.min(window.innerHeight - 1, this.cursorY + curveY * speed));
      const el = this.ensureCursorElement();
      el.style.left = `${this.cursorX}px`;
      el.style.top = `${this.cursorY}px`;
      el.style.display = "block";
      this.sendCursorMouse("move");
    }
    destroy() {
      this.stopLoop();
      this.cancelCapture();
      this.unsubHost?.();
      this.unsubHost = null;
      this.cursorEl?.remove();
      this.cursorEl = null;
    }
  };
  var controllerEngine = new ControllerEngine();
  function setupControllerEngine() {
    const adapter = createLinuxShellControllerAdapter();
    controllerEngine.init(adapter, setNativeGamepadSuppressed);
  }

  // src/controller/controllerSettings.ts
  function createSub(title) {
    const sub = document.createElement("div");
    sub.className = "enhanced-subsection-title";
    sub.textContent = title;
    return sub;
  }
  function createToggleOption(id, label, description, initialValue, onToggle) {
    const option = document.createElement("div");
    option.className = "enhanced-option";
    option.innerHTML = `
        <div class="enhanced-option-heading">
            <div class="enhanced-option-label">${escapeHtml(label)}</div>
            <div class="enhanced-option-description">${escapeHtml(description)}</div>
        </div>
        <div class="enhanced-option-content">
            <div id="${escapeHtml(id)}" tabindex="0" role="switch" title="${escapeHtml(label)}"
                class="toggle-container-lZfHP button-container-zVLH6${initialValue ? " checked" : ""}"
                aria-checked="${initialValue ? "true" : "false"}"
                style="outline: none; cursor: pointer;">
                <div class="toggle-toOWM"></div>
            </div>
        </div>
    `;
    const toggleEl = option.querySelector(`#${id}`);
    let current = initialValue;
    const setChecked = (val) => {
      current = val;
      toggleEl.classList.toggle("checked", val);
      toggleEl.setAttribute("aria-checked", val ? "true" : "false");
    };
    const handleToggle = () => {
      const next = !current;
      setChecked(next);
      onToggle(next, toggleEl);
    };
    toggleEl.addEventListener("click", handleToggle);
    toggleEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        handleToggle();
      }
    });
    return { container: option, toggleEl, setChecked };
  }
  function createSliderOption(id, label, description, min, max, step, initialValue, formatValue, onChange) {
    const option = document.createElement("div");
    option.className = "enhanced-option";
    option.innerHTML = `
        <div class="enhanced-option-heading">
            <div class="enhanced-option-label">${escapeHtml(label)}</div>
            <div class="enhanced-option-description">${escapeHtml(description)}</div>
        </div>
        <div class="enhanced-option-content" style="display: flex; align-items: center; gap: 12px;">
            <input id="${escapeHtml(id)}" type="range" min="${min}" max="${max}" step="${step}" value="${initialValue}"
                style="width: 140px; accent-color: var(--accent-color, #7b5bf5); cursor: pointer;" />
            <span id="${escapeHtml(id)}-value" style="min-width: 48px; text-align: right; font-variant-numeric: tabular-nums; opacity: 0.9;">
                ${escapeHtml(formatValue(initialValue))}
            </span>
        </div>
    `;
    const input = option.querySelector(`#${id}`);
    const valueEl = option.querySelector(`#${id}-value`);
    input.addEventListener("input", () => {
      const val = parseFloat(input.value);
      valueEl.textContent = formatValue(val);
      onChange(val);
    });
    return option;
  }
  function buildControllerCategoryContent(category) {
    const cfg = controllerEngine.getConfig();
    category.appendChild(createSub("General"));
    const masterToggle = createToggleOption(
      "enhancedControllerEnabledToggle",
      "Enable Enhanced Controller Support",
      "Replaces Stremio's built-in gamepad handler with a native Linux evdev controller engine supporting Xbox, PlayStation, Switch, Steam Input / Gamescope, and USB adapters with custom bindings, deadzones, and virtual mouse cursor.",
      cfg.enabled,
      async (next) => {
        const res = await controllerEngine.updateConfig({ enabled: next });
        if (!res.ok) {
          masterToggle.setChecked(false);
          modalManager.showToast(
            "controllerEnableError",
            "Controller Backend Error",
            res.error || "Could not initialize controller backend.",
            "fail"
          );
        }
        syncConnectedStatus();
        syncBindingsList();
      }
    );
    category.appendChild(masterToggle.container);
    const statusOption = document.createElement("div");
    statusOption.className = "enhanced-option";
    statusOption.innerHTML = `
        <div class="enhanced-option-heading">
            <div class="enhanced-option-label">Connected Controllers</div>
            <div id="enhanced-controller-status-list" class="enhanced-option-description"></div>
        </div>
    `;
    const statusListEl = statusOption.querySelector("#enhanced-controller-status-list");
    const syncConnectedStatus = () => {
      const currentCfg = controllerEngine.getConfig();
      if (!currentCfg.enabled) {
        statusListEl.textContent = "Enable Enhanced Controller Support above to detect connected controllers.";
        return;
      }
      const list = controllerEngine.getConnectedControllers();
      if (list.length === 0) {
        statusListEl.textContent = "No controllers detected. Plug in or wake your controller (supports Xbox, PlayStation, Switch, Steam Input, and USB adapters).";
        return;
      }
      statusListEl.innerHTML = list.map((c) => `<b>${escapeHtml(c.name)}</b> <span style="opacity:0.7;">(${escapeHtml(c.glyphStyle)}, ${c.isStandardMapped ? "evdev gamepad" : "generic joystick"})</span>`).join("<br/>");
    };
    category.appendChild(statusOption);
    const focusToggle = createToggleOption(
      "enhancedControllerIgnoreUnfocusedToggle",
      "Ignore Input When Window Unfocused",
      "Prevents controller inputs from controlling Stremio while another app or game has focus. (Automatically adjusted for Gamescope.)",
      cfg.ignoreUnfocused,
      (next) => {
        controllerEngine.updateConfig({ ignoreUnfocused: next }).catch(() => {
        });
      }
    );
    category.appendChild(focusToggle.container);
    const glyphOption = document.createElement("div");
    glyphOption.className = "enhanced-option";
    glyphOption.innerHTML = `
        <div class="enhanced-option-heading">
            <div class="enhanced-option-label">Button Labels / Glyph Style</div>
            <div class="enhanced-option-description">Choose how controller buttons are labeled in badges and the remapper.</div>
        </div>
        <div class="enhanced-option-content">
            <select id="enhancedControllerGlyphSelect" class="enhanced-select">
                <option value="auto">Auto-detect</option>
                <option value="xbox">Xbox (A / B / X / Y)</option>
                <option value="playstation">PlayStation (\u2715 / \u25CB / \u25A1 / \u25B3)</option>
                <option value="nintendo">Nintendo (B / A / Y / X)</option>
                <option value="generic">Generic</option>
            </select>
        </div>
    `;
    const glyphSelect = glyphOption.querySelector("#enhancedControllerGlyphSelect");
    glyphSelect.value = cfg.glyphStyle;
    glyphSelect.addEventListener("change", () => {
      controllerEngine.updateConfig({ glyphStyle: glyphSelect.value }).then(() => {
        syncBindingsList();
      }).catch(() => {
      });
    });
    category.appendChild(glyphOption);
    category.appendChild(createSub("Stick & Virtual Cursor Tuning"));
    category.appendChild(createSliderOption(
      "enhancedControllerLeftDeadzone",
      "Left Stick Deadzone",
      "Ignore small stick drift on the left analog stick.",
      0.05,
      0.6,
      0.05,
      cfg.leftDeadzone,
      (v) => `${Math.round(v * 100)}%`,
      (v) => {
        controllerEngine.updateConfig({ leftDeadzone: v }).catch(() => {
        });
      }
    ));
    category.appendChild(createSliderOption(
      "enhancedControllerRightDeadzone",
      "Right Stick Deadzone",
      "Ignore small stick drift on the right analog stick (used for virtual cursor / scrolling).",
      0.05,
      0.6,
      0.05,
      cfg.rightDeadzone,
      (v) => `${Math.round(v * 100)}%`,
      (v) => {
        controllerEngine.updateConfig({ rightDeadzone: v }).catch(() => {
        });
      }
    ));
    category.appendChild(createSliderOption(
      "enhancedControllerRepeatDelay",
      "Navigation Repeat Delay",
      "Time before holding a direction starts repeating.",
      150,
      700,
      25,
      cfg.repeatDelayMs,
      (v) => `${Math.round(v)}ms`,
      (v) => {
        controllerEngine.updateConfig({ repeatDelayMs: v }).catch(() => {
        });
      }
    ));
    category.appendChild(createSliderOption(
      "enhancedControllerRepeatInterval",
      "Navigation Repeat Interval",
      "Speed of repeated movement while holding a direction.",
      40,
      250,
      5,
      cfg.repeatIntervalMs,
      (v) => `${Math.round(v)}ms`,
      (v) => {
        controllerEngine.updateConfig({ repeatIntervalMs: v }).catch(() => {
        });
      }
    ));
    const cursorModeOption = document.createElement("div");
    cursorModeOption.className = "enhanced-option";
    cursorModeOption.innerHTML = `
        <div class="enhanced-option-heading">
            <div class="enhanced-option-label">Virtual Mouse Cursor</div>
            <div class="enhanced-option-description">Move an on-screen mouse cursor with your analog stick to click anything that isn't keyboard-focusable.</div>
        </div>
        <div class="enhanced-option-content">
            <select id="enhancedControllerCursorMode" class="enhanced-select">
                <option value="toggle">Toggle with R3 (Recommended)</option>
                <option value="always">Right Stick Always On</option>
                <option value="off">Disabled</option>
            </select>
        </div>
    `;
    const cursorModeSelect = cursorModeOption.querySelector("#enhancedControllerCursorMode");
    cursorModeSelect.value = cfg.cursorMode;
    cursorModeSelect.addEventListener("change", () => {
      controllerEngine.updateConfig({ cursorMode: cursorModeSelect.value }).catch(() => {
      });
    });
    category.appendChild(cursorModeOption);
    category.appendChild(createSliderOption(
      "enhancedControllerCursorSpeed",
      "Virtual Cursor Speed",
      "Pointer movement speed when using the Virtual Mouse Cursor.",
      4,
      28,
      1,
      cfg.cursorSpeed,
      (v) => `${Math.round(v)}`,
      (v) => {
        controllerEngine.updateConfig({ cursorSpeed: v }).catch(() => {
        });
      }
    ));
    category.appendChild(createSub("Button Remapping"));
    let activeTab = "nav";
    const tabBar = document.createElement("div");
    tabBar.className = "enhanced-option";
    tabBar.style.display = "flex";
    tabBar.style.justifyContent = "space-between";
    tabBar.style.alignItems = "center";
    tabBar.innerHTML = `
        <div style="display: flex; gap: 8px;">
            <div id="controllerTabNav" tabindex="0" role="button" class="enhanced-button button-container-zVLH6 button">Navigation</div>
            <div id="controllerTabPlayer" tabindex="0" role="button" class="enhanced-button button-container-zVLH6 button">Video Player</div>
        </div>
        <div id="controllerResetBindingsBtn" tabindex="0" role="button" class="enhanced-button button-container-zVLH6 button">Reset to Defaults</div>
    `;
    category.appendChild(tabBar);
    const bindingsContainer = document.createElement("div");
    bindingsContainer.id = "enhanced-controller-bindings-list";
    category.appendChild(bindingsContainer);
    const navTabBtn = tabBar.querySelector("#controllerTabNav");
    const playerTabBtn = tabBar.querySelector("#controllerTabPlayer");
    const resetBtn = tabBar.querySelector("#controllerResetBindingsBtn");
    const syncTabStyles = () => {
      navTabBtn.style.opacity = activeTab === "nav" ? "1" : "0.6";
      playerTabBtn.style.opacity = activeTab === "player" ? "1" : "0.6";
    };
    const syncBindingsList = () => {
      syncTabStyles();
      const currentCfg = controllerEngine.getConfig();
      const style = controllerEngine.getEffectiveGlyphStyle();
      bindingsContainer.innerHTML = "";
      const entries = activeTab === "nav" ? Object.keys(NAV_ACTION_LABELS).map((a) => ({
        action: a,
        label: NAV_ACTION_LABELS[a],
        buttons: currentCfg.navBindings[a] || []
      })) : Object.keys(PLAYER_ACTION_LABELS).map((a) => ({
        action: a,
        label: PLAYER_ACTION_LABELS[a],
        buttons: currentCfg.playerBindings[a] || []
      }));
      for (const item of entries) {
        const row = document.createElement("div");
        row.className = "enhanced-option";
        const btnText = item.buttons.length > 0 ? item.buttons.map((b) => formatButtonLabel(b, style)).join(" / ") : "Unbound";
        row.innerHTML = `
                <div class="enhanced-option-heading">
                    <div class="enhanced-option-label">${escapeHtml(item.label)}</div>
                </div>
                <div class="enhanced-option-content">
                    <div tabindex="0" role="button" class="enhanced-button button-container-zVLH6 button enhanced-remap-btn"
                        style="min-width: 130px; justify-content: center;">
                        ${escapeHtml(btnText)}
                    </div>
                </div>
            `;
        const remapBtn = row.querySelector(".enhanced-remap-btn");
        const startRemap = async () => {
          if (!controllerEngine.getConfig().enabled) {
            modalManager.showToast(
              "controllerRemapDisabled",
              "Controller Support Disabled",
              "Enable Enhanced Controller Support first to remap buttons.",
              "info"
            );
            return;
          }
          remapBtn.textContent = "Press button... (Esc)";
          const captured = await controllerEngine.captureNextButton();
          if (!captured) {
            syncBindingsList();
            return;
          }
          const latest = controllerEngine.getConfig();
          if (activeTab === "nav") {
            await controllerEngine.updateConfig({
              navBindings: { ...latest.navBindings, [item.action]: [captured] }
            });
          } else {
            await controllerEngine.updateConfig({
              playerBindings: { ...latest.playerBindings, [item.action]: [captured] }
            });
          }
          syncBindingsList();
        };
        remapBtn.addEventListener("click", startRemap);
        remapBtn.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            startRemap();
          }
        });
        bindingsContainer.appendChild(row);
      }
    };
    navTabBtn.addEventListener("click", () => {
      activeTab = "nav";
      syncBindingsList();
    });
    playerTabBtn.addEventListener("click", () => {
      activeTab = "player";
      syncBindingsList();
    });
    resetBtn.addEventListener("click", async () => {
      await controllerEngine.resetBindingsToDefaults();
      syncBindingsList();
      modalManager.showToast("controllerResetToast", "Controller Bindings", "Reset to defaults.", "info");
    });
    const unsubscribe = controllerEngine.subscribe(() => {
      if (!category.isConnected) {
        unsubscribe();
        return;
      }
      syncConnectedStatus();
    });
    syncConnectedStatus();
    syncBindingsList();
  }

  // src/settings/enhancedSettings.ts
  var discordRpcEnabled = true;
  var handlersInitialized = false;
  var pendingExports = /* @__PURE__ */ new Map();
  var pendingImports = /* @__PURE__ */ new Map();
  function isDiscordRpcEnabled() {
    return discordRpcEnabled;
  }
  function syncDiscordRpcToggle() {
    const toggle = document.getElementById("discordrpcToggle");
    if (!toggle) return;
    toggle.classList.toggle("checked", discordRpcEnabled);
    toggle.setAttribute("aria-checked", discordRpcEnabled ? "true" : "false");
  }
  function syncDiscordRpcToCore(enabled) {
    try {
      const getState = getActiveGetState();
      const dispatch = getActiveDispatch();
      const settings = getState?.("ctx")?.profile?.settings;
      if (settings && dispatch && settings.discordRpcEnabled !== enabled) {
        dispatch({
          action: "Ctx",
          args: {
            action: "UpdateSettings",
            args: {
              ...settings,
              discordRpcEnabled: enabled
            }
          }
        });
      }
    } catch (_) {
    }
  }
  function updateEnhancedSettingsData(data) {
    if (typeof data.discordRpc === "boolean") {
      discordRpcEnabled = data.discordRpc;
      syncDiscordRpcToggle();
    }
  }
  function setDiscordRpc(enabled) {
    discordRpcEnabled = enabled;
    syncDiscordRpcToggle();
    postEnhancedMessage("setDiscordRpc", { enabled });
    syncDiscordRpcToCore(enabled);
  }
  function setupSettingsTransferHandlers() {
    if (handlersInitialized) return;
    handlersInitialized = true;
    window.__receiveExportSettingsResult = function(id, result) {
      const resolve = pendingExports.get(id);
      if (resolve) {
        pendingExports.delete(id);
        resolve(result);
      }
    };
    window.__receiveImportSettingsResult = function(id, result) {
      const resolve = pendingImports.get(id);
      if (resolve) {
        pendingImports.delete(id);
        resolve(result);
      }
    };
  }
  function collectPluginSettingsFromStorage() {
    const pluginSettings = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key || !key.startsWith("plugin_setting:")) continue;
        const raw = localStorage.getItem(key);
        if (raw === null) continue;
        try {
          pluginSettings[key] = JSON.parse(raw);
        } catch (_) {
          pluginSettings[key] = raw;
        }
      }
    } catch (_) {
    }
    return pluginSettings;
  }
  function applyPluginSettingsToStorage(pluginSettings) {
    if (!pluginSettings || typeof pluginSettings !== "object") return;
    try {
      for (const [key, value] of Object.entries(pluginSettings)) {
        if (!key.startsWith("plugin_setting:")) continue;
        try {
          localStorage.setItem(key, JSON.stringify(value));
        } catch (_) {
          localStorage.setItem(key, String(value));
        }
      }
    } catch (_) {
    }
  }
  function exportEnhancedSetup() {
    setupSettingsTransferHandlers();
    const id = `exp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const pluginSettings = collectPluginSettingsFromStorage();
    return new Promise((resolve) => {
      pendingExports.set(id, (result) => {
        if (result?.ok) {
          modalManager.showToast(
            "settings-export",
            "Setup Exported",
            `Saved setup to ${result.path || "settings file"}.`,
            "success"
          );
        } else if (!result?.cancelled) {
          modalManager.showToast(
            "settings-export-err",
            "Export Failed",
            result?.error || "Could not export settings.",
            "fail"
          );
        }
        resolve();
      });
      postEnhancedMessage("exportSettings", { id, pluginSettings });
    });
  }
  function importEnhancedSetup() {
    setupSettingsTransferHandlers();
    const id = `imp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    return new Promise((resolve) => {
      pendingImports.set(id, (result) => {
        if (result?.ok) {
          applyPluginSettingsToStorage(result.pluginSettings);
          syncDiscordRpcToggle();
          syncDiscordRpcToCore(discordRpcEnabled);
          modalManager.showToast(
            "settings-import",
            "Setup Imported",
            "Settings imported successfully. Reload if plugin changes require restart.",
            "success"
          );
        } else if (!result?.cancelled) {
          modalManager.showToast(
            "settings-import-err",
            "Import Failed",
            result?.error || "Could not import settings.",
            "fail"
          );
        }
        resolve();
      });
      postEnhancedMessage("importSettings", { id });
    });
  }

  // src/components/settings/settingsInjector.ts
  var SELECTORS = {
    SETTINGS_CONTENT: '[class*="settings-content-"]',
    NAV_MENU: '[class*="settings-content-"] > nav',
    NAV_GROUP: '[class*="settings-content-"] > nav > div[class*="group-"]',
    SETTINGS_PANE: '[class*="settings-content-"] > [class*="pane-"]',
    SETTINGS_PAGE_CONTAINER: '[class*="settings-content-"] > [class*="pane-"] > [class*="page-container-"]',
    SETTINGS_PAGE: '[class*="settings-content-"] > [class*="pane-"] > [class*="page-container-"] > [class*="page-"]',
    SETTINGS_HUB: '[class*="settings-content-"] > [class*="pane-"] > [class*="page-container-"] > [class*="hub-"]',
    SETTINGS_GROUP: '[class*="page-container-"] > [class*="page-"] > section[class*="group-"]'
  };
  var ENHANCED_ROUTE2 = "#/settings/enhanced";
  var DEFAULT_SELECTED_CLASS = "selected-S7SeK";
  var LIST_COLUMNS_STORAGE_KEY = "enhanced_list_columns";
  var LIST_WIDTH_STORAGE_KEY = "enhanced_list_width";
  var LIST_LAYOUT_CATEGORIES = /* @__PURE__ */ new Set(["themes", "plugins", "marketplace"]);
  var listColumns = (() => {
    try {
      return localStorage.getItem(LIST_COLUMNS_STORAGE_KEY) === "1" ? "1" : "2";
    } catch (_) {
      return "2";
    }
  })();
  var listWidth = (() => {
    try {
      return localStorage.getItem(LIST_WIDTH_STORAGE_KEY) === "wide" ? "wide" : "narrow";
    } catch (_) {
      return "narrow";
    }
  })();
  function syncListLayoutUI(activeCategory) {
    const page = document.getElementById("enhanced");
    if (page) {
      page.setAttribute("data-list-columns", listColumns);
    }
    const current = activeCategory ?? page?.getAttribute("data-show") ?? "";
    const container = document.querySelector(".enhanced-page-container");
    if (container) {
      container.classList.toggle(
        "enhanced-wide-layout",
        listWidth === "wide" && LIST_LAYOUT_CATEGORIES.has(current)
      );
    }
    for (const btn of Array.from(document.querySelectorAll(".enhanced-columns-toggle-btn"))) {
      btn.innerHTML = listColumns === "2" ? TWO_COLUMNS_ICON : ONE_COLUMN_ICON;
      const label = listColumns === "2" ? "Switch to 1 column" : "Switch to 2 columns";
      btn.setAttribute("title", label);
      btn.setAttribute("aria-label", label);
      btn.setAttribute("aria-pressed", listColumns === "1" ? "true" : "false");
      btn.classList.toggle("active", listColumns === "1");
    }
    for (const btn of Array.from(document.querySelectorAll(".enhanced-width-toggle-btn"))) {
      btn.innerHTML = listWidth === "wide" ? NARROW_LIST_ICON : WIDE_LIST_ICON;
      const label = listWidth === "wide" ? "Switch to narrow list" : "Switch to wide list";
      btn.setAttribute("title", label);
      btn.setAttribute("aria-label", label);
      btn.setAttribute("aria-pressed", listWidth === "wide" ? "true" : "false");
      btn.classList.toggle("active", listWidth === "wide");
    }
  }
  function createLayoutControls(sectionKey) {
    const controls = document.createElement("div");
    controls.className = "enhanced-layout-controls";
    const columnsBtn = createOptionButton(`enhanced-${sectionKey}-columns-btn`, "Switch to 1 column");
    columnsBtn.classList.add("enhanced-columns-toggle-btn", "enhanced-icon-button");
    columnsBtn.textContent = "";
    columnsBtn.setAttribute("role", "button");
    const toggleColumns = () => {
      listColumns = listColumns === "2" ? "1" : "2";
      try {
        localStorage.setItem(LIST_COLUMNS_STORAGE_KEY, listColumns);
      } catch (_) {
      }
      syncListLayoutUI();
    };
    columnsBtn.addEventListener("click", toggleColumns);
    columnsBtn.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        toggleColumns();
      }
    });
    const widthBtn = createOptionButton(`enhanced-${sectionKey}-width-btn`, "Switch to wide list");
    widthBtn.classList.add("enhanced-width-toggle-btn", "enhanced-icon-button");
    widthBtn.textContent = "";
    widthBtn.setAttribute("role", "button");
    const toggleWidth = () => {
      listWidth = listWidth === "narrow" ? "wide" : "narrow";
      try {
        localStorage.setItem(LIST_WIDTH_STORAGE_KEY, listWidth);
      } catch (_) {
      }
      syncListLayoutUI();
    };
    widthBtn.addEventListener("click", toggleWidth);
    widthBtn.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        toggleWidth();
      }
    });
    controls.appendChild(columnsBtn);
    controls.appendChild(widthBtn);
    return controls;
  }
  var currentShellPreferences = {
    rememberWindowState: true,
    closeToTray: true,
    noWindowDecorations: false,
    nativeTitlebar: false,
    systemTheme: true,
    kdeTheme: true,
    isDesktopKde: false,
    mpvConfigLocation: "~/.config/mpv/mpv.conf"
  };
  function updateShellPreferencesData(data) {
    if (data.shellPreferences) {
      currentShellPreferences = { ...currentShellPreferences, ...data.shellPreferences };
      syncShellPreferencesUI();
    }
  }
  function syncShellPreferencesUI() {
    const boolKeys = [
      "rememberWindowState",
      "closeToTray",
      "nativeTitlebar",
      "systemTheme",
      "kdeTheme",
      "noWindowDecorations"
    ];
    for (const key of boolKeys) {
      const toggle = document.getElementById(`pref-${key}-toggle`);
      if (toggle) {
        const active = Boolean(currentShellPreferences[key]);
        toggle.classList.toggle("checked", active);
        toggle.setAttribute("aria-checked", active ? "true" : "false");
      }
    }
    const kdeRow = document.getElementById("pref-kdeTheme-row");
    if (kdeRow) {
      kdeRow.style.display = currentShellPreferences.isDesktopKde ? "" : "none";
    }
    const csdInactive = currentShellPreferences.nativeTitlebar || currentShellPreferences.noWindowDecorations;
    const sysThemeRow = document.getElementById("pref-systemTheme-row");
    if (sysThemeRow) {
      sysThemeRow.classList.toggle("enhanced-option-muted", csdInactive);
    }
    if (kdeRow) {
      kdeRow.classList.toggle("enhanced-option-muted", csdInactive);
    }
    const nativeRow = document.getElementById("pref-nativeTitlebar-row");
    if (nativeRow) {
      nativeRow.classList.toggle("enhanced-option-muted", currentShellPreferences.noWindowDecorations);
    }
    const mpvInput = document.getElementById("pref-mpvConfigLocation-input");
    if (mpvInput && document.activeElement !== mpvInput) {
      mpvInput.value = currentShellPreferences.mpvConfigLocation || "";
    }
  }
  var ENHANCED_NAV_ITEMS = [
    { id: "themes", label: "Themes", icon: THEME_ICON, summary: "Customize the look and feel" },
    { id: "plugins", label: "Plugins", icon: PLUGIN_ICON, summary: "Manage installed plugins" },
    { id: "marketplace", label: "Marketplace", icon: MARKETPLACE_ICON, summary: "Browse community themes and plugins" },
    { id: "player", label: "Player", icon: PLAYER_ICON, summary: "Thumbnails, chapters, shaders, and playback" },
    { id: "controller", label: "Controller", icon: CONTROLLER_ICON, summary: "Gamepad navigation and bindings" },
    { id: "general", label: "General", icon: GENERAL_ICON, summary: "Discord RPC, external player, and backup" },
    { id: "server", label: "Streaming Server", icon: SERVER_ICON, summary: "Manage local streaming server and FFmpeg" },
    { id: "preferences", label: "Preferences", icon: PREFERENCES_ICON, summary: "Window, tray, theme, and MPV config" },
    { id: "updates", label: "Client Updates", icon: UPDATE_ICON, summary: "Check for updates and view release notes" }
  ];
  var navObserver = null;
  var observedSettingsContent = null;
  var navAttrObserver = null;
  var observedNavMenu = null;
  var cachedSelectedClass = null;
  var isApplyingRouteState = false;
  var classOf = (el) => el?.getAttribute("class") ?? "";
  function syncSelectedClass(el, activeClass) {
    const toRemove = [];
    for (const cls of Array.from(el.classList)) {
      if ((cls === "selected" || cls.startsWith("selected-")) && cls !== activeClass) {
        toRemove.push(cls);
      }
    }
    if (toRemove.length > 0) {
      el.classList.remove(...toRemove);
    }
    if (activeClass && !el.classList.contains(activeClass)) {
      el.classList.add(activeClass);
    }
  }
  function hasAnySelectedMarker(el) {
    if (el.getAttribute("aria-current") === "page" || el.getAttribute("aria-selected") === "true") {
      return true;
    }
    for (const cls of Array.from(el.classList)) {
      if (cls === "selected" || cls.startsWith("selected-")) {
        return true;
      }
    }
    return false;
  }
  function selectedClass() {
    for (const item of Array.from(document.querySelectorAll(`${SELECTORS.NAV_MENU} a:not([data-enhanced-item])`))) {
      const found = Array.from(item.classList).find((c) => c.startsWith("selected-"));
      if (found) {
        cachedSelectedClass = found;
        return found;
      }
    }
    if (cachedSelectedClass) return cachedSelectedClass;
    for (const item of Array.from(document.querySelectorAll(`${SELECTORS.NAV_MENU} a`))) {
      const found = Array.from(item.classList).find((c) => c.startsWith("selected-"));
      if (found) return found;
    }
    return DEFAULT_SELECTED_CLASS;
  }
  function injectSettingsStyles() {
    if (document.getElementById(SETTINGS_STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = SETTINGS_STYLE_ID;
    style.textContent = SETTINGS_STYLES;
    (document.head || document.documentElement).appendChild(style);
  }
  function applyRouteState() {
    const content = document.querySelector(SELECTORS.SETTINGS_CONTENT);
    if (!content) return false;
    const match = location.hash.match(/^#\/settings\/enhanced(?:\/([a-z]+))?/);
    const current = match ? match[1] || "themes" : "";
    const selected = selectedClass();
    isApplyingRouteState = true;
    try {
      if (content.classList.contains("enhanced-open") !== !!match) {
        content.classList.toggle("enhanced-open", !!match);
      }
      const pane = document.querySelector(SELECTORS.SETTINGS_PANE);
      if (pane && !pane.classList.contains("enhanced-settings-pane")) {
        pane.classList.add("enhanced-settings-pane");
      }
      const page = document.getElementById("enhanced");
      if (page && page.getAttribute("data-show") !== current) {
        page.setAttribute("data-show", current);
      }
      syncListLayoutUI(current);
      for (const link of Array.from(document.querySelectorAll(`${SELECTORS.NAV_MENU} [data-enhanced-item]`))) {
        const isActive = !!match && link.getAttribute("data-enhanced-item") === current;
        syncSelectedClass(link, isActive ? selected : null);
        if (isActive) {
          if (link.getAttribute("aria-current") !== "page") {
            link.setAttribute("aria-current", "page");
          }
        } else if (link.hasAttribute("aria-current")) {
          link.removeAttribute("aria-current");
        }
      }
      if (match) {
        for (const link of Array.from(document.querySelectorAll(`${SELECTORS.NAV_MENU} a:not([data-enhanced-item])`))) {
          syncSelectedClass(link, null);
          if (link.getAttribute("aria-current") === "page") {
            link.removeAttribute("aria-current");
          }
          if (link.getAttribute("aria-selected") === "true") {
            link.removeAttribute("aria-selected");
          }
        }
        if (current === "marketplace") {
          renderMarketplaceInline();
        }
      }
    } finally {
      navAttrObserver?.takeRecords();
      isApplyingRouteState = false;
    }
    return !!match;
  }
  function updateRoute() {
    const isEnhancedRoute = applyRouteState();
    if (isEnhancedRoute) {
      requestAnimationFrame(() => {
        applyRouteState();
      });
    }
  }
  window.__STREMIO_ENHANCED_UPDATE_SETTINGS_ROUTE__ = updateRoute;
  function createCategory(id, categoryKey, title, sampleGroup) {
    const category = document.createElement("div");
    category.id = id;
    category.className = `${classOf(sampleGroup)} enhanced-category`.trim();
    category.setAttribute("data-category", categoryKey);
    const heading = document.createElement("div");
    heading.className = classOf(sampleGroup?.firstElementChild);
    const headingTitle = document.createElement("h2");
    headingTitle.className = classOf(sampleGroup?.querySelector("h2"));
    headingTitle.textContent = title;
    heading.appendChild(headingTitle);
    category.appendChild(heading);
    return category;
  }
  function createOptionButton(id, title) {
    const btn = document.createElement("div");
    btn.setAttribute("tabindex", "0");
    btn.setAttribute("title", title);
    btn.className = "enhanced-button button-container-zVLH6 button";
    btn.id = id;
    btn.textContent = title;
    return btn;
  }
  function createOptionRow(buttons) {
    const option = document.createElement("div");
    option.className = "enhanced-option";
    const content = document.createElement("div");
    content.className = "enhanced-option-content";
    buttons.forEach((btn) => content.appendChild(btn));
    option.appendChild(content);
    return option;
  }
  function injectDesktopNav() {
    const nav = document.querySelector(SELECTORS.NAV_MENU);
    if (!nav || nav.querySelector("[data-enhanced-nav]")) return false;
    const groups = Array.from(nav.querySelectorAll(':scope > div[class*="group-"]'));
    const sampleGroup = groups[0];
    const sampleItem = sampleGroup?.querySelector("a");
    if (!sampleGroup || !sampleItem) return false;
    const group = document.createElement("div");
    group.className = classOf(sampleGroup);
    group.setAttribute("data-enhanced-nav", "");
    const label = document.createElement("div");
    label.className = classOf(sampleGroup.firstElementChild);
    label.textContent = "Stremio Enhanced";
    group.appendChild(label);
    const itemClass = Array.from(sampleItem.classList).filter((c) => !c.startsWith("selected-")).join(" ");
    const iconClass = classOf(sampleItem.querySelector("svg"));
    const labelClass = classOf(sampleItem.querySelector("div"));
    for (const item of ENHANCED_NAV_ITEMS) {
      const link = document.createElement("a");
      link.setAttribute("tabindex", "0");
      link.className = itemClass;
      link.href = `${ENHANCED_ROUTE2}/${item.id}`;
      link.setAttribute("data-enhanced-item", item.id);
      link.innerHTML = item.icon;
      const svg = link.querySelector("svg");
      if (svg) {
        if (iconClass) svg.setAttribute("class", iconClass);
        svg.style.removeProperty("width");
        svg.style.removeProperty("height");
      }
      const text = document.createElement("div");
      text.className = labelClass;
      text.textContent = item.label;
      link.appendChild(text);
      group.appendChild(link);
    }
    nav.insertBefore(group, groups[groups.length - 1]);
    return true;
  }
  function injectHubNav() {
    const hub = document.querySelector(SELECTORS.SETTINGS_HUB);
    if (!hub || hub.querySelector("[data-enhanced-hub-nav]")) return false;
    const labels = Array.from(hub.querySelectorAll(':scope > div[class*="label-"]'));
    const cards = Array.from(hub.querySelectorAll(':scope > div[class*="card-"]'));
    const sampleLabel = labels[0];
    const sampleCard = cards[0];
    const sampleRow = sampleCard?.querySelector("a");
    if (!sampleLabel || !sampleCard || !sampleRow) return false;
    const label = document.createElement("div");
    label.className = classOf(sampleLabel);
    label.setAttribute("data-enhanced-hub-nav", "label");
    label.textContent = "Stremio Enhanced";
    const card = document.createElement("div");
    card.className = classOf(sampleCard);
    card.setAttribute("data-enhanced-hub-nav", "card");
    const rowClass = Array.from(sampleRow.classList).filter((c) => !c.startsWith("selected-")).join(" ");
    const rowSvgs = Array.from(sampleRow.querySelectorAll("svg"));
    const iconClass = classOf(sampleRow.querySelector('svg[class*="icon-"]') ?? rowSvgs[0]);
    const textContainer = sampleRow.querySelector('div[class*="text-"]');
    const textClass = classOf(textContainer);
    const titleClass = classOf(textContainer?.querySelector('div[class*="title-"]') ?? textContainer?.firstElementChild);
    const summaryClass = classOf(textContainer?.querySelector('div[class*="summary-"]'));
    const sampleChevron = sampleRow.querySelector('svg[class*="chevron-"]') ?? (rowSvgs.length > 1 ? rowSvgs[rowSvgs.length - 1] : null);
    for (const item of ENHANCED_NAV_ITEMS) {
      const link = document.createElement("a");
      link.setAttribute("tabindex", "0");
      link.setAttribute("title", item.label);
      link.className = rowClass;
      link.href = `${ENHANCED_ROUTE2}/${item.id}`;
      link.setAttribute("data-enhanced-item", item.id);
      link.innerHTML = item.icon;
      const svg = link.querySelector("svg");
      if (svg) {
        if (iconClass) svg.setAttribute("class", iconClass);
        svg.style.removeProperty("width");
        svg.style.removeProperty("height");
      }
      const text = document.createElement("div");
      text.className = textClass;
      const titleEl = document.createElement("div");
      titleEl.className = titleClass;
      titleEl.textContent = item.label;
      text.appendChild(titleEl);
      if (item.summary && summaryClass) {
        const summaryEl = document.createElement("div");
        summaryEl.className = summaryClass;
        summaryEl.textContent = item.summary;
        text.appendChild(summaryEl);
      }
      link.appendChild(text);
      if (sampleChevron) {
        link.appendChild(sampleChevron.cloneNode(true));
      }
      card.appendChild(link);
    }
    const insertBeforeEl = labels.length > 0 ? labels[labels.length - 1] : null;
    if (insertBeforeEl && insertBeforeEl.parentElement === hub) {
      hub.insertBefore(label, insertBeforeEl);
      hub.insertBefore(card, insertBeforeEl);
    } else {
      hub.appendChild(label);
      hub.appendChild(card);
    }
    return true;
  }
  function observeNavMenuSelection(nav) {
    if (!nav) {
      navAttrObserver?.disconnect();
      navAttrObserver = null;
      observedNavMenu = null;
      return;
    }
    if (observedNavMenu === nav && navAttrObserver) return;
    navAttrObserver?.disconnect();
    observedNavMenu = nav;
    navAttrObserver = new MutationObserver(() => {
      if (isApplyingRouteState) return;
      if (!observedNavMenu?.isConnected) {
        navAttrObserver?.disconnect();
        navAttrObserver = null;
        observedNavMenu = null;
        return;
      }
      if (!/^#\/settings\/enhanced(?:\/|$)/.test(location.hash)) return;
      const nativeLinks = observedNavMenu.querySelectorAll("a:not([data-enhanced-item])");
      let needsSync = false;
      for (let i = 0; i < nativeLinks.length; i++) {
        if (hasAnySelectedMarker(nativeLinks[i])) {
          needsSync = true;
          break;
        }
      }
      if (needsSync) {
        applyRouteState();
      }
    });
    navAttrObserver.observe(nav, {
      attributes: true,
      subtree: true,
      attributeFilter: ["class", "aria-current", "aria-selected"]
    });
  }
  function syncNav() {
    const content = document.querySelector(SELECTORS.SETTINGS_CONTENT);
    if (content) {
      observeSettingsNav(content);
    }
    const navMenu = document.querySelector(SELECTORS.NAV_MENU);
    observeNavMenuSelection(navMenu);
    const injectedDesktop = injectDesktopNav();
    const injectedHub = injectHubNav();
    if (injectedDesktop || injectedHub) {
      updateRoute();
    }
  }
  function observeSettingsNav(content) {
    if (observedSettingsContent === content && navObserver) return;
    navObserver?.disconnect();
    observedSettingsContent = content;
    navObserver = new MutationObserver(() => {
      if (!observedSettingsContent?.isConnected) {
        navObserver?.disconnect();
        navObserver = null;
        observedSettingsContent = null;
        return;
      }
      syncNav();
      settingsSearch.sync(observedSettingsContent);
    });
    settingsSearch.attach(content);
    navObserver.observe(content, { childList: true, subtree: true });
  }
  function buildNavGroup() {
    settingsSearch.setNavSummaries(ENHANCED_NAV_ITEMS.map(({ id, label, summary }) => ({ id, label, summary })));
    return waitForElement(SELECTORS.SETTINGS_CONTENT, 1e4).then((content) => {
      if (!location.href.includes("#/settings")) return;
      observeSettingsNav(content);
      syncNav();
      settingsSearch.sync(content);
    }).catch((err) => {
      console.warn("[Enhanced] Failed to add settings nav group:", err);
    });
  }
  function buildSettingsPage() {
    return waitForElement(SELECTORS.SETTINGS_PAGE_CONTAINER, 1e4).then(() => {
      if (!location.href.includes("#/settings")) return;
      if (document.getElementById("enhanced")) return;
      injectSettingsStyles();
      const pane = document.querySelector(SELECTORS.SETTINGS_PANE);
      const stremioContainer = document.querySelector(SELECTORS.SETTINGS_PAGE_CONTAINER);
      const stremioPage = document.querySelector(SELECTORS.SETTINGS_PAGE);
      if (!pane || !stremioContainer) return;
      pane.classList.add("enhanced-settings-pane");
      const stremioHead = stremioPage?.querySelector('[class*="head-"]') ?? stremioPage?.firstElementChild;
      const sampleGroup = document.querySelector(SELECTORS.SETTINGS_GROUP);
      const container = document.createElement("div");
      container.className = `${classOf(stremioContainer)} enhanced-page-container`.trim();
      const page = document.createElement("div");
      page.className = classOf(stremioPage);
      page.id = "enhanced";
      const backLink = document.createElement("a");
      backLink.setAttribute("tabindex", "0");
      backLink.setAttribute("title", "Settings");
      backLink.setAttribute("data-back", "true");
      backLink.className = "enhanced-back-link button-container-zVLH6";
      backLink.href = "#/settings";
      backLink.innerHTML = `<svg class="enhanced-back-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z"/></svg><div>Settings</div>`;
      page.appendChild(backLink);
      const head = document.createElement("div");
      head.className = classOf(stremioHead);
      const heading = document.createElement("h1");
      heading.className = classOf(stremioHead?.querySelector("h1"));
      heading.textContent = "Stremio Enhanced";
      head.appendChild(heading);
      page.appendChild(head);
      const themesCategory = createCategory("enhanced-themes-category", "themes", "Themes", sampleGroup);
      const openThemesBtn = createOptionButton("openthemesfolderBtn", "Open Themes Folder");
      openThemesBtn.onclick = () => {
        window.StremioEnhancedAPI.openThemesFolder();
      };
      const themesRow = createOptionRow([openThemesBtn]);
      themesRow.classList.add("enhanced-toolbar-row");
      themesRow.appendChild(createLayoutControls("themes"));
      themesCategory.appendChild(themesRow);
      const themesList = document.createElement("div");
      themesList.id = "enhanced-themes-list";
      themesCategory.appendChild(themesList);
      page.appendChild(themesCategory);
      const pluginsCategory = createCategory("enhanced-plugins-category", "plugins", "Plugins", sampleGroup);
      const openPluginsBtn = createOptionButton("openpluginsfolderBtn", "Open Plugins Folder");
      openPluginsBtn.onclick = () => {
        window.StremioEnhancedAPI.openPluginsFolder();
      };
      const toggleAllPluginsBtn = createOptionButton("toggleallpluginsBtn", "Toggle All Plugins");
      toggleAllPluginsBtn.onclick = () => {
        toggleAllPlugins();
      };
      const pluginsRow = createOptionRow([openPluginsBtn, toggleAllPluginsBtn]);
      pluginsRow.classList.add("enhanced-toolbar-row");
      pluginsRow.appendChild(createLayoutControls("plugins"));
      pluginsCategory.appendChild(pluginsRow);
      const pluginsList = document.createElement("div");
      pluginsList.id = "enhanced-plugins-list";
      pluginsCategory.appendChild(pluginsList);
      page.appendChild(pluginsCategory);
      const marketplaceCategory = createCategory("enhanced-marketplace-category", "marketplace", "Community Marketplace", sampleGroup);
      const marketplaceRow = document.createElement("div");
      marketplaceRow.className = "enhanced-option enhanced-toolbar-row";
      const marketplaceLayoutLabel = document.createElement("div");
      marketplaceLayoutLabel.className = "enhanced-option-heading";
      const marketplaceLayoutTitle = document.createElement("div");
      marketplaceLayoutTitle.className = "enhanced-option-label";
      marketplaceLayoutTitle.textContent = "View Layout";
      marketplaceLayoutLabel.appendChild(marketplaceLayoutTitle);
      marketplaceRow.appendChild(marketplaceLayoutLabel);
      marketplaceRow.appendChild(createLayoutControls("marketplace"));
      marketplaceCategory.appendChild(marketplaceRow);
      const marketplaceContent = document.createElement("div");
      marketplaceContent.id = "enhanced-marketplace-content";
      marketplaceCategory.appendChild(marketplaceContent);
      page.appendChild(marketplaceCategory);
      const playerCategory = createCategory("enhanced-player-category", "player", "Player", sampleGroup);
      const createPlayerSubsection = (title) => {
        const sub = document.createElement("div");
        sub.className = "enhanced-subsection-title";
        sub.textContent = title;
        return sub;
      };
      playerCategory.appendChild(createPlayerSubsection("Playback & Overlay"));
      const thumbOption = document.createElement("div");
      thumbOption.className = "enhanced-option";
      const thumbHeading = document.createElement("div");
      thumbHeading.className = "enhanced-option-heading";
      const thumbLabel = document.createElement("div");
      thumbLabel.className = "enhanced-option-label";
      thumbLabel.textContent = "Thumbnail Preview (ThumbFast)";
      const thumbDesc = document.createElement("div");
      thumbDesc.className = "enhanced-option-description";
      thumbDesc.textContent = "Show frame preview thumbnails when hovering or scrubbing the seek bar.";
      thumbHeading.appendChild(thumbLabel);
      thumbHeading.appendChild(thumbDesc);
      const thumbContent = document.createElement("div");
      thumbContent.className = "enhanced-option-content";
      const thumbToggle = document.createElement("div");
      thumbToggle.id = "thumbnailpreviewToggle";
      thumbToggle.setAttribute("tabindex", "0");
      thumbToggle.setAttribute("role", "switch");
      thumbToggle.setAttribute("title", "Thumbnail Preview (ThumbFast)");
      thumbToggle.className = `toggle-container-lZfHP button-container-zVLH6${isThumbnailPreviewEnabled() ? " checked" : ""}`;
      thumbToggle.setAttribute("aria-checked", isThumbnailPreviewEnabled() ? "true" : "false");
      thumbToggle.style.cssText = "outline: none; cursor: pointer;";
      const thumbKnob = document.createElement("div");
      thumbKnob.className = "toggle-toOWM";
      thumbToggle.appendChild(thumbKnob);
      const onToggleThumbPreview = () => {
        const next = !isThumbnailPreviewEnabled();
        setThumbnailPreviewEnabledLocal(next);
        thumbToggle.classList.toggle("checked", next);
        thumbToggle.setAttribute("aria-checked", next ? "true" : "false");
        postEnhancedMessage("setThumbnailPreview", { enabled: next });
      };
      thumbToggle.addEventListener("click", onToggleThumbPreview);
      thumbToggle.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onToggleThumbPreview();
        }
      });
      thumbContent.appendChild(thumbToggle);
      thumbOption.appendChild(thumbHeading);
      thumbOption.appendChild(thumbContent);
      playerCategory.appendChild(thumbOption);
      const thumbSizeOption = document.createElement("div");
      thumbSizeOption.className = "enhanced-option";
      const thumbSizeHeading = document.createElement("div");
      thumbSizeHeading.className = "enhanced-option-heading";
      const thumbSizeLabel = document.createElement("div");
      thumbSizeLabel.className = "enhanced-option-label";
      thumbSizeLabel.textContent = "Thumbnail Preview Size";
      const thumbSizeDesc = document.createElement("div");
      thumbSizeDesc.className = "enhanced-option-description";
      thumbSizeDesc.textContent = "Width of the seek-bar preview popup in standard player mode.";
      thumbSizeHeading.appendChild(thumbSizeLabel);
      thumbSizeHeading.appendChild(thumbSizeDesc);
      const thumbSizeContent = document.createElement("div");
      thumbSizeContent.className = "enhanced-option-content";
      const thumbSizeSelect = document.createElement("select");
      thumbSizeSelect.id = "thumbnailpreviewSizeSelect";
      thumbSizeSelect.className = "enhanced-select";
      thumbSizeSelect.setAttribute("title", "Thumbnail Preview Size");
      [
        { value: "160", label: "Small (160px)" },
        { value: "240", label: "Medium (240px)" },
        { value: "320", label: "Large (320px)" }
      ].forEach((optData) => {
        const opt = document.createElement("option");
        opt.value = optData.value;
        opt.textContent = optData.label;
        thumbSizeSelect.appendChild(opt);
      });
      thumbSizeSelect.value = String(getThumbnailPreviewSize());
      thumbSizeSelect.addEventListener("change", () => {
        const parsed = Number(thumbSizeSelect.value);
        if (Number.isFinite(parsed) && parsed > 0) {
          postEnhancedMessage("setThumbnailPreviewSize", { size: parsed });
        }
      });
      thumbSizeContent.appendChild(thumbSizeSelect);
      thumbSizeOption.appendChild(thumbSizeHeading);
      thumbSizeOption.appendChild(thumbSizeContent);
      playerCategory.appendChild(thumbSizeOption);
      const precacheOption = document.createElement("div");
      precacheOption.className = "enhanced-option";
      const precacheHeading = document.createElement("div");
      precacheHeading.className = "enhanced-option-heading";
      const precacheLabel = document.createElement("div");
      precacheLabel.className = "enhanced-option-label";
      precacheLabel.textContent = "Pre-cache Thumbnails";
      const precacheDesc = document.createElement("div");
      precacheDesc.className = "enhanced-option-description";
      precacheDesc.textContent = "Pre-load sparse preview frames in the background on direct/HTTP streams for instant scrubbing (skipped for P2P torrents).";
      precacheHeading.appendChild(precacheLabel);
      precacheHeading.appendChild(precacheDesc);
      const precacheContent = document.createElement("div");
      precacheContent.className = "enhanced-option-content";
      const precacheToggle = document.createElement("div");
      precacheToggle.id = "thumbnailprecacheToggle";
      precacheToggle.setAttribute("tabindex", "0");
      precacheToggle.setAttribute("role", "switch");
      precacheToggle.setAttribute("title", "Pre-cache Thumbnails");
      precacheToggle.className = `toggle-container-lZfHP button-container-zVLH6${isThumbnailPrecacheEnabled() ? " checked" : ""}`;
      precacheToggle.setAttribute("aria-checked", isThumbnailPrecacheEnabled() ? "true" : "false");
      precacheToggle.style.cssText = "outline: none; cursor: pointer;";
      const precacheKnob = document.createElement("div");
      precacheKnob.className = "toggle-toOWM";
      precacheToggle.appendChild(precacheKnob);
      const onToggleThumbPrecache = () => {
        const next = !isThumbnailPrecacheEnabled();
        precacheToggle.classList.toggle("checked", next);
        precacheToggle.setAttribute("aria-checked", next ? "true" : "false");
        postEnhancedMessage("setThumbnailPrecache", { enabled: next });
      };
      precacheToggle.addEventListener("click", onToggleThumbPrecache);
      precacheToggle.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onToggleThumbPrecache();
        }
      });
      precacheContent.appendChild(precacheToggle);
      precacheOption.appendChild(precacheHeading);
      precacheOption.appendChild(precacheContent);
      playerCategory.appendChild(precacheOption);
      const chapterOption = document.createElement("div");
      chapterOption.className = "enhanced-option";
      const chapterHeading = document.createElement("div");
      chapterHeading.className = "enhanced-option-heading";
      const chapterLabel = document.createElement("div");
      chapterLabel.className = "enhanced-option-label";
      chapterLabel.textContent = "Chapter Markers on Seek Bar";
      const chapterDesc = document.createElement("div");
      chapterDesc.className = "enhanced-option-description";
      chapterDesc.textContent = "Show chapter ticks on the seek bar, chapter titles in tooltips, and skip chapters with Alt+Left / Alt+Right.";
      chapterHeading.appendChild(chapterLabel);
      chapterHeading.appendChild(chapterDesc);
      const chapterContent = document.createElement("div");
      chapterContent.className = "enhanced-option-content";
      const chapterToggle = document.createElement("div");
      chapterToggle.id = "chaptermarkersToggle";
      chapterToggle.setAttribute("tabindex", "0");
      chapterToggle.setAttribute("role", "switch");
      chapterToggle.setAttribute("title", "Chapter Markers on Seek Bar");
      chapterToggle.className = `toggle-container-lZfHP button-container-zVLH6${isChapterMarkersEnabled() ? " checked" : ""}`;
      chapterToggle.setAttribute("aria-checked", isChapterMarkersEnabled() ? "true" : "false");
      chapterToggle.style.cssText = "outline: none; cursor: pointer;";
      const chapterKnob = document.createElement("div");
      chapterKnob.className = "toggle-toOWM";
      chapterToggle.appendChild(chapterKnob);
      const onToggleChapterMarkers = () => {
        const next = !isChapterMarkersEnabled();
        chapterToggle.classList.toggle("checked", next);
        chapterToggle.setAttribute("aria-checked", next ? "true" : "false");
        postEnhancedMessage("setChapterMarkers", { enabled: next });
      };
      chapterToggle.addEventListener("click", onToggleChapterMarkers);
      chapterToggle.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onToggleChapterMarkers();
        }
      });
      chapterContent.appendChild(chapterToggle);
      chapterOption.appendChild(chapterHeading);
      chapterOption.appendChild(chapterContent);
      playerCategory.appendChild(chapterOption);
      const interpOption = document.createElement("div");
      interpOption.className = "enhanced-option";
      const interpHeading = document.createElement("div");
      interpHeading.className = "enhanced-option-heading";
      const interpLabel = document.createElement("div");
      interpLabel.className = "enhanced-option-label";
      interpLabel.textContent = "Frame Interpolation (Smooth Motion)";
      const interpDesc = document.createElement("div");
      interpDesc.className = "enhanced-option-description";
      interpDesc.textContent = "Blend intermediate frames using MPV temporal interpolation (video-sync=display-resample, tscale=oversample) synced to your monitor refresh rate.";
      interpHeading.appendChild(interpLabel);
      interpHeading.appendChild(interpDesc);
      const interpContent = document.createElement("div");
      interpContent.className = "enhanced-option-content";
      const interpToggle = document.createElement("div");
      interpToggle.id = "frameinterpolationToggle";
      interpToggle.setAttribute("tabindex", "0");
      interpToggle.setAttribute("role", "switch");
      interpToggle.setAttribute("title", "Frame Interpolation (Smooth Motion)");
      interpToggle.className = `toggle-container-lZfHP button-container-zVLH6${isFrameInterpolationEnabled() ? " checked" : ""}`;
      interpToggle.setAttribute("aria-checked", isFrameInterpolationEnabled() ? "true" : "false");
      interpToggle.style.cssText = "outline: none; cursor: pointer;";
      const interpKnob = document.createElement("div");
      interpKnob.className = "toggle-toOWM";
      interpToggle.appendChild(interpKnob);
      const onToggleInterp = () => {
        setFrameInterpolation(!isFrameInterpolationEnabled());
      };
      interpToggle.addEventListener("click", onToggleInterp);
      interpToggle.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onToggleInterp();
        }
      });
      interpContent.appendChild(interpToggle);
      interpOption.appendChild(interpHeading);
      interpOption.appendChild(interpContent);
      playerCategory.appendChild(interpOption);
      const aspectOption = document.createElement("div");
      aspectOption.className = "enhanced-option";
      const aspectHeading = document.createElement("div");
      aspectHeading.className = "enhanced-option-heading";
      const aspectLabel = document.createElement("div");
      aspectLabel.className = "enhanced-option-label";
      aspectLabel.textContent = "Video Aspect Ratio";
      const aspectDesc = document.createElement("div");
      aspectDesc.className = "enhanced-option-description";
      aspectDesc.innerHTML = "Override the video aspect ratio or crop to fill ultrawide screens. During playback, press <b>Shift+A</b> to cycle presets live.";
      aspectHeading.appendChild(aspectLabel);
      aspectHeading.appendChild(aspectDesc);
      const aspectContent = document.createElement("div");
      aspectContent.className = "enhanced-option-content";
      const aspectSelect = document.createElement("select");
      aspectSelect.id = "aspectratioSelect";
      aspectSelect.className = "enhanced-select";
      aspectSelect.setAttribute("title", "Video Aspect Ratio");
      ASPECT_RATIO_PRESETS.forEach((optData) => {
        const opt = document.createElement("option");
        opt.value = optData.id;
        opt.textContent = optData.label;
        aspectSelect.appendChild(opt);
      });
      aspectSelect.value = getAspectRatio();
      aspectSelect.addEventListener("change", () => {
        setAspectRatio(aspectSelect.value);
      });
      aspectContent.appendChild(aspectSelect);
      aspectOption.appendChild(aspectHeading);
      aspectOption.appendChild(aspectContent);
      playerCategory.appendChild(aspectOption);
      const subStepOption = document.createElement("div");
      subStepOption.className = "enhanced-option";
      const subStepHeading = document.createElement("div");
      subStepHeading.className = "enhanced-option-heading";
      const subStepLabel = document.createElement("div");
      subStepLabel.className = "enhanced-option-label";
      subStepLabel.textContent = "Subtitle Size Increment";
      const subStepDesc = document.createElement("div");
      subStepDesc.className = "enhanced-option-description";
      subStepDesc.innerHTML = "Step amount used by the <b>-</b> / <b>+</b> buttons in the player Subtitles menu (10%\u2013400%). Click the percentage in the menu to enter any custom size.";
      subStepHeading.appendChild(subStepLabel);
      subStepHeading.appendChild(subStepDesc);
      const subStepContent = document.createElement("div");
      subStepContent.className = "enhanced-option-content";
      const subStepSelect = document.createElement("select");
      subStepSelect.id = "subsizestepSelect";
      subStepSelect.className = "enhanced-select";
      subStepSelect.setAttribute("title", "Subtitle Size Increment");
      SUBTITLE_SIZE_STEP_PRESETS.forEach((step) => {
        const opt = document.createElement("option");
        opt.value = String(step);
        opt.textContent = `${step}%${step === 5 ? " (Default)" : ""}`;
        subStepSelect.appendChild(opt);
      });
      subStepSelect.value = String(getSubtitleSizeStep());
      subStepSelect.addEventListener("change", () => {
        const nextStep = Number(subStepSelect.value);
        if (Number.isFinite(nextStep) && nextStep >= 1) {
          setSubtitleSizeStepState(nextStep);
          postEnhancedMessage("setSubSizeStep", { step: nextStep });
        }
      });
      subStepContent.appendChild(subStepSelect);
      subStepOption.appendChild(subStepHeading);
      subStepOption.appendChild(subStepContent);
      playerCategory.appendChild(subStepOption);
      const statsOption = document.createElement("div");
      statsOption.className = "enhanced-option";
      const statsHeading = document.createElement("div");
      statsHeading.className = "enhanced-option-heading";
      const statsLabel = document.createElement("div");
      statsLabel.className = "enhanced-option-label";
      statsLabel.textContent = "Stats for Nerds & Quick Shader Menu";
      const statsDesc = document.createElement("div");
      statsDesc.className = "enhanced-option-description";
      statsDesc.innerHTML = "During playback, press <b>I</b> to toggle live codec/HDR/hwdec/cache telemetry, <b>Shift+A</b> to cycle aspect ratio, or <b>Ctrl+Shift+U</b> to switch GLSL shaders live.";
      statsHeading.appendChild(statsLabel);
      statsHeading.appendChild(statsDesc);
      statsOption.appendChild(statsHeading);
      playerCategory.appendChild(statsOption);
      playerCategory.appendChild(createPlayerSubsection("Upscaling & GLSL Shaders"));
      const openShadersBtn = createOptionButton("openshadersfolderBtn", "Open Shaders Folder");
      openShadersBtn.onclick = () => {
        postEnhancedMessage("openShadersFolder");
      };
      playerCategory.appendChild(createOptionRow([openShadersBtn]));
      const shadersGrid = document.createElement("div");
      shadersGrid.id = "enhanced-shaders-grid";
      playerCategory.appendChild(shadersGrid);
      page.appendChild(playerCategory);
      const controllerCategory = createCategory("enhanced-controller-category", "controller", "Controller", sampleGroup);
      buildControllerCategoryContent(controllerCategory);
      page.appendChild(controllerCategory);
      const generalCategory = createCategory("enhanced-general-category", "general", "General", sampleGroup);
      const discordOption = document.createElement("div");
      discordOption.className = "enhanced-option";
      const discordHeading = document.createElement("div");
      discordHeading.className = "enhanced-option-heading";
      const discordLabel = document.createElement("div");
      discordLabel.className = "enhanced-option-label";
      discordLabel.textContent = "Discord Rich Presence";
      const discordDesc = document.createElement("div");
      discordDesc.className = "enhanced-option-description";
      discordDesc.textContent = "Show what you are watching on your Discord profile.";
      discordHeading.appendChild(discordLabel);
      discordHeading.appendChild(discordDesc);
      const discordContent = document.createElement("div");
      discordContent.className = "enhanced-option-content";
      const discordToggle = document.createElement("div");
      discordToggle.id = "discordrpcToggle";
      discordToggle.setAttribute("tabindex", "0");
      discordToggle.setAttribute("role", "switch");
      discordToggle.setAttribute("title", "Discord Rich Presence");
      discordToggle.className = `toggle-container-lZfHP button-container-zVLH6${isDiscordRpcEnabled() ? " checked" : ""}`;
      discordToggle.setAttribute("aria-checked", isDiscordRpcEnabled() ? "true" : "false");
      discordToggle.style.cssText = "outline: none; cursor: pointer;";
      const discordKnob = document.createElement("div");
      discordKnob.className = "toggle-toOWM";
      discordToggle.appendChild(discordKnob);
      const onToggleDiscordRpc = () => {
        setDiscordRpc(!isDiscordRpcEnabled());
      };
      discordToggle.addEventListener("click", onToggleDiscordRpc);
      discordToggle.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onToggleDiscordRpc();
        }
      });
      discordContent.appendChild(discordToggle);
      discordOption.appendChild(discordHeading);
      discordOption.appendChild(discordContent);
      generalCategory.appendChild(discordOption);
      const backupOption = document.createElement("div");
      backupOption.className = "enhanced-option";
      const backupHeading = document.createElement("div");
      backupHeading.className = "enhanced-option-heading";
      const backupLabel = document.createElement("div");
      backupLabel.className = "enhanced-option-label";
      backupLabel.textContent = "Backup & Restore";
      const backupDesc = document.createElement("div");
      backupDesc.className = "enhanced-option-description";
      backupDesc.textContent = "Export or import settings.json along with saved plugin settings.";
      backupHeading.appendChild(backupLabel);
      backupHeading.appendChild(backupDesc);
      const backupContent = document.createElement("div");
      backupContent.className = "enhanced-option-content";
      const exportBtn = createOptionButton("exportsettingsBtn", "Export Setup");
      exportBtn.onclick = () => {
        exportEnhancedSetup();
      };
      const importBtn = createOptionButton("importsettingsBtn", "Import Setup");
      importBtn.onclick = () => {
        importEnhancedSetup();
      };
      backupContent.appendChild(exportBtn);
      backupContent.appendChild(importBtn);
      backupOption.appendChild(backupHeading);
      backupOption.appendChild(backupContent);
      generalCategory.appendChild(backupOption);
      const extPlayerOption = document.createElement("div");
      extPlayerOption.className = "enhanced-option";
      const extPlayerHeading = document.createElement("div");
      extPlayerHeading.className = "enhanced-option-heading";
      const extPlayerLabel = document.createElement("div");
      extPlayerLabel.className = "enhanced-option-label";
      extPlayerLabel.textContent = "External Player";
      const extPlayerDesc = document.createElement("div");
      extPlayerDesc.className = "enhanced-option-description";
      extPlayerDesc.textContent = "Open streams in an external player (VLC or standalone MPV) with resume seek, subtitles, Discord RPC, and automatic Continue Watching sync.";
      extPlayerHeading.appendChild(extPlayerLabel);
      extPlayerHeading.appendChild(extPlayerDesc);
      const extPlayerContent = document.createElement("div");
      extPlayerContent.className = "enhanced-option-content";
      const extPlayerSelect = document.createElement("select");
      extPlayerSelect.id = "external-player-dropdown";
      extPlayerSelect.className = "enhanced-select";
      extPlayerSelect.setAttribute("title", "External Player");
      [
        { value: "disabled", label: "Disabled (Built-in MPV)" },
        { value: "mpv", label: "MPV" },
        { value: "vlc", label: "VLC" }
      ].forEach((optData) => {
        const opt = document.createElement("option");
        opt.value = optData.value;
        opt.textContent = optData.label;
        extPlayerSelect.appendChild(opt);
      });
      extPlayerSelect.value = getExternalPlayer();
      extPlayerSelect.addEventListener("change", () => {
        setExternalPlayer(extPlayerSelect.value);
      });
      extPlayerContent.appendChild(extPlayerSelect);
      extPlayerOption.appendChild(extPlayerHeading);
      extPlayerOption.appendChild(extPlayerContent);
      generalCategory.appendChild(extPlayerOption);
      const buildExtPathRow = (player, title, placeholder) => {
        const row = document.createElement("div");
        row.id = `${player}-path-option`;
        row.className = "enhanced-option";
        row.style.display = getExternalPlayer() === player ? "" : "none";
        const heading2 = document.createElement("div");
        heading2.className = "enhanced-option-heading";
        const label = document.createElement("div");
        label.className = "enhanced-option-label";
        label.textContent = title;
        const desc = document.createElement("div");
        desc.className = "enhanced-option-description";
        desc.textContent = "Leave blank to auto-detect from system PATH.";
        heading2.appendChild(label);
        heading2.appendChild(desc);
        const group = document.createElement("div");
        group.className = "enhanced-option-input-group";
        const input = document.createElement("input");
        input.id = `external-player-${player}-path`;
        input.type = "text";
        input.className = "enhanced-text-input";
        input.placeholder = placeholder;
        input.spellcheck = false;
        input.autocomplete = "off";
        input.value = getExternalPlayerPath(player);
        input.addEventListener("change", () => {
          setExternalPlayerPath(player, input.value);
        });
        group.appendChild(input);
        row.appendChild(heading2);
        row.appendChild(group);
        return row;
      };
      generalCategory.appendChild(buildExtPathRow("vlc", "Custom VLC Executable Path", "/usr/bin/vlc"));
      generalCategory.appendChild(buildExtPathRow("mpv", "Custom MPV Executable Path", "/usr/bin/mpv"));
      page.appendChild(generalCategory);
      const serverCategory = createCategory("enhanced-server-category", "server", "Streaming Server", sampleGroup);
      const openServerBtn = createOptionButton("openserverfolderBtn", "Open Server Folder");
      openServerBtn.setAttribute("title", "Open Streaming Server Folder");
      const checkServerUpdatesBtn = createOptionButton("checkserverupdatesBtn", "Check for Server Updates");
      const serverStatusInfo = document.createElement("div");
      serverStatusInfo.id = "enhanced-server-status-info";
      serverStatusInfo.style.cssText = "font-size: 0.9rem; color: #a0a0a0; margin-top: 0.5rem; margin-left: 0.2rem;";
      const renderServerInfo = (status) => {
        if (!status || !status.exists) {
          serverStatusInfo.innerHTML = `<span style="color: #ff6b6b; font-weight: 600;">Status:</span> Not installed / missing (server.js required)`;
        } else {
          const ver = status.currentVersion ? `v${status.currentVersion.replace(/^v/, "")}` : "Installed";
          const runningBadge = status.running ? '<span style="color: #51cf66;">\u25CF Running</span>' : '<span style="color: #fcc419;">\u25CF Stopped</span>';
          const actionBtn = status.running && window.location.hostname !== "127.0.0.1" ? `<button id="enhanced-switch-to-local-btn" style="margin-left: 0.8rem; cursor: pointer; padding: 0.3rem 0.8rem; background: #5c7cfa; color: #fff; border: none; border-radius: 4px; font-weight: 600;">Switch to Local Server (127.0.0.1)</button>` : !status.running ? `<button id="enhanced-start-server-btn" style="margin-left: 0.8rem; cursor: pointer; padding: 0.3rem 0.8rem; background: #51cf66; color: #111; border: none; border-radius: 4px; font-weight: 600;">Start Server</button>` : "";
          serverStatusInfo.innerHTML = `<span style="color: #ddd; font-weight: 600;">Status:</span> ${ver} (${runningBadge}) &bull; <span style="color: #888; font-size: 0.85rem;">${status.serverDir}</span>${actionBtn}`;
          const startBtn = serverStatusInfo.querySelector("#enhanced-start-server-btn");
          if (startBtn) {
            startBtn.onclick = async () => {
              startBtn.textContent = "Starting...";
              await startStreamingServer();
              const updated = await getServerStatus();
              renderServerInfo(updated);
            };
          }
          const switchLocalBtn = serverStatusInfo.querySelector("#enhanced-switch-to-local-btn");
          if (switchLocalBtn) {
            switchLocalBtn.onclick = () => {
              reloadToLocalStreamingServer();
            };
          }
        }
      };
      openServerBtn.onclick = () => {
        openStreamingServerFolder();
      };
      checkServerUpdatesBtn.onclick = () => {
        checkServerJsUpdateAndSetup(true).then(() => {
          renderServerInfo(getCurrentServerStatus());
        });
      };
      serverCategory.appendChild(createOptionRow([openServerBtn, checkServerUpdatesBtn]));
      serverCategory.appendChild(serverStatusInfo);
      page.appendChild(serverCategory);
      const preferencesCategory = createCategory("enhanced-preferences-category", "preferences", "Preferences", sampleGroup);
      const createSubsectionTitle = (title) => {
        const sub = document.createElement("div");
        sub.className = "enhanced-subsection-title";
        sub.textContent = title;
        return sub;
      };
      const createShellToggleOption = (key, title, description, requiresRestart) => {
        const option = document.createElement("div");
        option.id = `pref-${key}-row`;
        option.className = "enhanced-option";
        const optHeading = document.createElement("div");
        optHeading.className = "enhanced-option-heading";
        const optLabel = document.createElement("div");
        optLabel.className = "enhanced-option-label";
        optLabel.textContent = title;
        const optDesc = document.createElement("div");
        optDesc.className = "enhanced-option-description";
        optDesc.textContent = description;
        optHeading.appendChild(optLabel);
        optHeading.appendChild(optDesc);
        const optContent = document.createElement("div");
        optContent.className = "enhanced-option-content";
        const toggle = document.createElement("div");
        toggle.id = `pref-${key}-toggle`;
        toggle.setAttribute("tabindex", "0");
        toggle.setAttribute("role", "switch");
        toggle.setAttribute("title", title);
        const initialActive = Boolean(currentShellPreferences[key]);
        toggle.className = `toggle-container-lZfHP button-container-zVLH6${initialActive ? " checked" : ""}`;
        toggle.setAttribute("aria-checked", initialActive ? "true" : "false");
        toggle.style.cssText = "outline: none; cursor: pointer;";
        const knob = document.createElement("div");
        knob.className = "toggle-toOWM";
        toggle.appendChild(knob);
        const onToggle = () => {
          const next = !Boolean(currentShellPreferences[key]);
          currentShellPreferences[key] = next;
          syncShellPreferencesUI();
          postEnhancedMessage("setShellPreference", { key, value: next });
          if (requiresRestart) {
            modalManager.showToast(
              `pref-restart-${key}`,
              "Restart Required",
              "Restart Stremio Enhanced Shell for this change to take effect.",
              "info"
            );
          }
        };
        toggle.addEventListener("click", onToggle);
        toggle.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onToggle();
          }
        });
        optContent.appendChild(toggle);
        option.appendChild(optHeading);
        option.appendChild(optContent);
        return option;
      };
      preferencesCategory.appendChild(createSubsectionTitle("Interface"));
      preferencesCategory.appendChild(createShellToggleOption(
        "rememberWindowState",
        "Remember window state",
        "Save and restore window dimensions, maximized and fullscreen state.",
        false
      ));
      preferencesCategory.appendChild(createShellToggleOption(
        "closeToTray",
        "Close to system tray",
        "Hide the window to the system tray instead of quitting when clicking the close button.",
        false
      ));
      preferencesCategory.appendChild(createShellToggleOption(
        "nativeTitlebar",
        "Native window titlebar (Server-Side / OS frame)",
        "Disable the built-in titlebar (CSD) and let your OS window manager draw a native titlebar (SSD). Best supported on X11; Wayland compositors may still fall back to CSD. Requires restarting the application.",
        true
      ));
      preferencesCategory.appendChild(createShellToggleOption(
        "systemTheme",
        "System theme (Client-Side / GTK4 titlebar)",
        "Apply your system GTK4 theme colors and controls to the built-in client-side titlebar (CSD) instead of Libadwaita. Only applies when Native window titlebar is off.",
        false
      ));
      preferencesCategory.appendChild(createShellToggleOption(
        "kdeTheme",
        "KDE theme (Compact Client-Side titlebar)",
        "Use a slimmer titlebar layout tailored for KDE Plasma when using the built-in titlebar. Requires restarting the application.",
        true
      ));
      preferencesCategory.appendChild(createShellToggleOption(
        "noWindowDecorations",
        "Remove window decorations",
        "Removes the titlebar, rounded corners, and drop shadow completely. Requires restarting the application.",
        true
      ));
      preferencesCategory.appendChild(createSubsectionTitle("MPV"));
      const mpvOption = document.createElement("div");
      mpvOption.id = "pref-mpvConfigLocation-row";
      mpvOption.className = "enhanced-option";
      const mpvHeading = document.createElement("div");
      mpvHeading.className = "enhanced-option-heading";
      const mpvLabel = document.createElement("div");
      mpvLabel.className = "enhanced-option-label";
      mpvLabel.textContent = "Configuration file location";
      const mpvDesc = document.createElement("div");
      mpvDesc.className = "enhanced-option-description";
      mpvDesc.textContent = "Path to custom mpv.conf file (takes effect after restarting the application).";
      mpvHeading.appendChild(mpvLabel);
      mpvHeading.appendChild(mpvDesc);
      const mpvInputGroup = document.createElement("div");
      mpvInputGroup.className = "enhanced-option-input-group";
      const mpvInput = document.createElement("input");
      mpvInput.id = "pref-mpvConfigLocation-input";
      mpvInput.type = "text";
      mpvInput.className = "enhanced-text-input";
      mpvInput.placeholder = "~/.config/mpv/mpv.conf";
      mpvInput.spellcheck = false;
      mpvInput.autocomplete = "off";
      mpvInput.value = currentShellPreferences.mpvConfigLocation || "";
      const commitMpvPath = () => {
        const value = mpvInput.value;
        currentShellPreferences.mpvConfigLocation = value;
        postEnhancedMessage("setShellPreference", { key: "mpvConfigLocation", value });
      };
      mpvInput.addEventListener("change", commitMpvPath);
      mpvInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          commitMpvPath();
          mpvInput.blur();
        }
      });
      const mpvBrowseBtn = createOptionButton("pref-mpvConfigLocation-browse", "Browse");
      mpvBrowseBtn.onclick = () => {
        postEnhancedMessage("browseMpvConfigFile");
      };
      mpvInputGroup.appendChild(mpvInput);
      mpvInputGroup.appendChild(mpvBrowseBtn);
      mpvOption.appendChild(mpvHeading);
      mpvOption.appendChild(mpvInputGroup);
      preferencesCategory.appendChild(mpvOption);
      page.appendChild(preferencesCategory);
      const updatesCategory = createCategory("enhanced-updates-category", "updates", "Client Updates", sampleGroup);
      const checkClientUpdatesBtn = createOptionButton("checkclientupdatesBtn", "Check for Client Updates");
      const installClientUpdateBtn = createOptionButton("installclientupdateBtn", "Download & Install Update");
      installClientUpdateBtn.style.display = "none";
      installClientUpdateBtn.style.backgroundColor = "var(--accent-color, var(--primary-accent-color, #7b5bf5))";
      const viewPatchNotesBtn = createOptionButton("viewpatchnotesBtn", "View Patch Notes");
      const openClientReleasesBtn = createOptionButton("openclientreleasesBtn", "View Releases");
      openClientReleasesBtn.setAttribute("title", "View Releases on GitHub");
      const clientVersionInfo = document.createElement("div");
      clientVersionInfo.id = "enhanced-client-version-info";
      clientVersionInfo.style.cssText = "font-size: 0.9rem; color: #a0a0a0; margin-top: 0.5rem; margin-left: 0.2rem;";
      const patchNotesContainer = document.createElement("div");
      patchNotesContainer.id = "enhanced-client-patch-notes";
      patchNotesContainer.className = "enhanced-patch-notes";
      patchNotesContainer.style.display = "none";
      const renderClientVersionInfo = () => {
        const currentVer = getCurrentClientVersion();
        const latest = getLatestClientVersion();
        const info = getInstallInfo();
        const installLabel = info.installType === "appimage" ? info.canSelfUpdate ? "AppImage (Auto-Update Ready)" : "AppImage (Read-Only)" : info.installType === "flatpak" ? "Flatpak" : "Native";
        const installPill = `<span style="margin-left:0.5rem;padding:0.12rem 0.55rem;border-radius:999px;font-size:0.78rem;background:rgba(255,255,255,0.09);color:#d4d4d8;">${escapeHtml(installLabel)}</span>`;
        if (!latest) {
          clientVersionInfo.innerHTML = `<span style="color: #ddd; font-weight: 600;">Installed Version:</span> v${escapeHtml(currentVer)}${installPill}`;
          installClientUpdateBtn.style.display = "none";
          patchNotesContainer.style.display = "none";
          return;
        }
        const hasUpdate = isNewerVersion(latest.version, currentVer);
        const badge = hasUpdate ? `<span style="color: #fcc419; font-weight: 600;">\u25CF Update available: v${escapeHtml(latest.version)}</span>` : `<span style="color: #51cf66;">\u25CF Up to date (v${escapeHtml(latest.version)})</span>`;
        clientVersionInfo.innerHTML = `<span style="color: #ddd; font-weight: 600;">Installed Version:</span> v${escapeHtml(currentVer)} &bull; ${badge}${installPill}`;
        installClientUpdateBtn.style.display = hasUpdate && canSelfUpdateAppImage(latest) ? "inline-flex" : "none";
        if (latest.body && latest.body.trim()) {
          const releaseTitle = latest.releaseName || `Release v${latest.version}`;
          patchNotesContainer.innerHTML = `
                        <div style="font-weight:700;font-size:0.94rem;color:#fff;margin-bottom:8px;">Latest Release Notes \u2014 ${escapeHtml(releaseTitle)}</div>
                        ${renderPatchNotesMarkdown(latest.body)}
                    `;
          patchNotesContainer.style.display = "block";
        } else {
          patchNotesContainer.style.display = "none";
        }
      };
      checkClientUpdatesBtn.onclick = async () => {
        await checkClientUpdate(true);
        renderClientVersionInfo();
      };
      installClientUpdateBtn.onclick = async () => {
        const latest = getLatestClientVersion() || await fetchLatestClientVersion();
        if (latest && canSelfUpdateAppImage(latest)) {
          await startAppImageSelfUpdate(latest);
        }
      };
      viewPatchNotesBtn.onclick = async () => {
        await showPatchNotesModal(getLatestClientVersion());
      };
      openClientReleasesBtn.onclick = () => {
        const url = getLatestClientVersion()?.releaseUrl || CLIENT_RELEASES_URL;
        try {
          window.open(url, "_blank");
        } catch (_) {
        }
      };
      updatesCategory.appendChild(
        createOptionRow([checkClientUpdatesBtn, installClientUpdateBtn, viewPatchNotesBtn, openClientReleasesBtn])
      );
      updatesCategory.appendChild(clientVersionInfo);
      updatesCategory.appendChild(patchNotesContainer);
      page.appendChild(updatesCategory);
      container.appendChild(page);
      pane.appendChild(container);
      syncListLayoutUI();
      renderServerInfo(getCurrentServerStatus());
      getServerStatus().then(renderServerInfo);
      renderClientVersionInfo();
      if (!getLatestClientVersion()) {
        fetchLatestClientVersion().then(() => renderClientVersionInfo());
      }
      renderThemesList((fileName) => {
        window.StremioEnhancedAPI.applyTheme(fileName);
      });
      renderPluginsList((fileName, enabled) => {
        window.StremioEnhancedAPI.togglePlugin(fileName, enabled);
      });
      syncThumbnailPreviewToggle();
      syncThumbnailPrecacheToggle();
      syncThumbnailPreviewSizeSelect();
      syncDiscordRpcToggle();
      syncChapterMarkersToggle();
      syncFrameInterpolationToggle();
      syncAspectRatioSelect();
      syncSubtitleSizeStepSelect();
      syncExternalPlayerUI();
      syncShaderSettingsUI();
      syncShellPreferencesUI();
      updateRoute();
      settingsSearch.sync();
    }).catch((err) => {
      console.warn("[Enhanced] Waiting for settings page:", err);
    });
  }
  var isBuilding = false;
  var buildStartedAt = 0;
  function checkSettings() {
    if (!location.href.includes("#/settings")) {
      isBuilding = false;
      document.getElementById(SETTINGS_STYLE_ID)?.remove();
      return;
    }
    injectSettingsStyles();
    updateRoute();
    if (document.getElementById("enhanced")) {
      syncNav();
      settingsSearch.sync();
      return;
    }
    if (isBuilding && Date.now() - buildStartedAt < 1e4) return;
    isBuilding = true;
    buildStartedAt = Date.now();
    document.getElementById("enhanced")?.closest(".enhanced-page-container")?.remove();
    document.querySelectorAll("[data-enhanced-nav], [data-enhanced-hub-nav]").forEach((el) => el.remove());
    postEnhancedMessage("getData");
    Promise.allSettled([buildSettingsPage(), buildNavGroup()]).finally(() => {
      isBuilding = false;
    });
  }

  // src/navigation/keyboardNavFix.ts
  var STYLE_ID = "stremio-enhanced-spatial-nav-fix";
  var PATCH_POLL_INTERVAL_MS = 100;
  var PATCH_TIMEOUT_MS = 15e3;
  var NAV_INPUT_TTL_MS = 1200;
  var NAV_KEYS = /* @__PURE__ */ new Set([
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    "Tab",
    "PageUp",
    "PageDown",
    "Home",
    "End"
  ]);
  var ARROW_TO_DIR = {
    ArrowUp: "up",
    ArrowDown: "down",
    ArrowLeft: "left",
    ArrowRight: "right"
  };
  var FOCUSABLE_SELECTOR = [
    'a[href]:not([tabindex="-1"]):not([data-gamepad-skip])',
    'button:not([disabled]):not([tabindex="-1"]):not([data-gamepad-skip])',
    'input:not([disabled]):not([type="hidden"]):not([tabindex="-1"]):not([data-gamepad-skip])',
    'select:not([disabled]):not([tabindex="-1"]):not([data-gamepad-skip])',
    'textarea:not([disabled]):not([tabindex="-1"]):not([data-gamepad-skip])',
    '[tabindex]:not([tabindex="-1"]):not([data-gamepad-skip])',
    '[role="button"]:not([aria-disabled="true"]):not([tabindex="-1"]):not([data-gamepad-skip])',
    '[role="switch"]:not([aria-disabled="true"]):not([tabindex="-1"]):not([data-gamepad-skip])'
  ].join(", ");
  var CARD_CONTAINER_SELECTOR = [
    '[class*="meta-item-container-"]',
    '[class*="meta-item-"]:not([class*="meta-item-link-"])',
    '[class*="video-container-"]',
    '[class*="addon-container-"]',
    ".marketplace-item-card",
    ".enhanced-option",
    ".enhanced-shader-card"
  ].join(", ");
  var MODAL_SELECTOR2 = [
    "#enhanced-controller-select-modal",
    "#stremio-enhanced-shader-popover",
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
    '[class*="modals-container-"] > *'
  ].join(", ");
  var initialized10 = false;
  var patchedSearch = false;
  var patchedFocus = false;
  var lastInputWasNav = false;
  var lastNavTimestamp = 0;
  var lastNavDir = null;
  var lastNavOrigin = null;
  var pendingSpatialTarget = null;
  var lastContentFocus = null;
  var lastCycleTabAt = 0;
  var lastCycleTabDelta = 0;
  function isPlayerRoute7() {
    const hash = window.location.hash || "";
    return hash.startsWith("#/player") || hash.includes("/player/");
  }
  function markNavInput(dir, origin) {
    lastInputWasNav = true;
    lastNavTimestamp = Date.now();
    if (dir !== void 0) lastNavDir = dir;
    if (origin !== void 0) lastNavOrigin = origin;
  }
  function getInterfaceScale() {
    const raw = parseFloat(
      window.getComputedStyle(document.documentElement).getPropertyValue("--interface-scale")
    );
    return Number.isFinite(raw) && raw > 0 ? raw : 1;
  }
  function toInterfaceRect(rect, scale) {
    if (scale === 1) {
      return {
        left: rect.left,
        right: rect.right,
        top: rect.top,
        bottom: rect.bottom,
        width: rect.width,
        height: rect.height
      };
    }
    return {
      left: rect.left / scale,
      right: rect.right / scale,
      top: rect.top / scale,
      bottom: rect.bottom / scale,
      width: rect.width / scale,
      height: rect.height / scale
    };
  }
  function getHorizontalRowContainer(el) {
    if (!(el instanceof Element)) return null;
    const items = el.closest('[class*="meta-items-container-"]');
    if (!items) return null;
    const style = window.getComputedStyle(items);
    const isScrollableX = style.overflowX === "auto" || style.overflowX === "scroll" || style.overflowX === "overlay";
    const isSingleRowFlex = (style.display === "flex" || style.display === "inline-flex") && style.flexDirection === "row" && style.flexWrap !== "wrap";
    return isScrollableX || isSingleRowFlex ? items : null;
  }
  function isActiveRouteElement(el) {
    const rc = el.closest(".route-container");
    if (!rc || !rc.parentElement) return true;
    return rc === rc.parentElement.lastElementChild;
  }
  function isCandidateVisibleForSpatialNav(el) {
    if (!(el instanceof Element)) return false;
    if (!el.isConnected) return false;
    if (el.hasAttribute("disabled")) return false;
    if (el.getAttribute("aria-disabled") === "true") return false;
    if (el.getAttribute("aria-hidden") === "true") return false;
    if (el.closest('[inert], [aria-hidden="true"]')) return false;
    if (!isActiveRouteElement(el)) return false;
    if (el.getClientRects().length === 0) return false;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    const style = window.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden" || style.visibility === "collapse" || parseFloat(style.opacity) === 0) {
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
  function findHorizontalRowCandidate(origin, row, dir) {
    if (dir !== "left" && dir !== "right") return null;
    const candidates = Array.from(row.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
      (el) => el !== origin && isCandidateVisibleForSpatialNav(el)
    );
    if (!candidates.length) return null;
    const originRect = origin.getBoundingClientRect();
    const originCx = originRect.left + originRect.width / 2;
    const originCy = originRect.top + originRect.height / 2;
    let best = null;
    let bestScore = Infinity;
    for (let i = 0; i < candidates.length; i++) {
      const el = candidates[i];
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      let primary = 0;
      if (dir === "right") {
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
  function getActiveModalContainer() {
    const matches = Array.from(document.querySelectorAll(MODAL_SELECTOR2));
    for (let i = matches.length - 1; i >= 0; i--) {
      const modal = matches[i];
      if (isCandidateVisibleForSpatialNav(modal)) {
        return modal;
      }
    }
    return null;
  }
  function isRootSearchContainer(container) {
    return !container || container === document || container === document.documentElement || container === document.body;
  }
  function ensureNavBarsFocusable() {
    const navItems = document.querySelectorAll(
      '[class*="vertical-nav-bar"] [class*="nav-tab-button"], [class*="horizontal-nav-bar"] [class*="back-button"], [class*="horizontal-nav-bar"] [class*="button-container"]'
    );
    for (let i = 0; i < navItems.length; i++) {
      const item = navItems[i];
      if (!(item instanceof HTMLElement)) continue;
      if (!isCandidateVisibleForSpatialNav(item)) continue;
      if (item.querySelector(FOCUSABLE_SELECTOR)) continue;
      if (item.tabIndex < 0) {
        item.setAttribute("tabindex", "0");
      }
    }
  }
  function getElementCenter(rect) {
    return {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2
    };
  }
  function pickNearestElement(candidates, refEl) {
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
  function normalizeRouteHash(hash) {
    return (hash || "").trim().replace(/\/+$/, "").toLowerCase();
  }
  function isExternalSettingsLink(el) {
    if (el.getAttribute("target") === "_blank") return true;
    const href = (el.getAttribute("href") || "").trim();
    if (!href) return false;
    return /^(https?:|mailto:|tel:|javascript:)/i.test(href);
  }
  function isNavItemMarkedSelected(el) {
    return Array.from(el.classList).some((c) => c === "selected" || c.startsWith("selected-")) || el.getAttribute("aria-selected") === "true" || el.getAttribute("aria-current") === "page";
  }
  function findActiveSettingsNavIndex(items) {
    const rawHash = window.location.hash || "";
    const enhancedMatch = rawHash.match(/^#\/settings\/enhanced(?:\/([a-z]+))?/i);
    if (enhancedMatch) {
      const cat = (enhancedMatch[1] || "themes").toLowerCase();
      const byData = items.findIndex(
        (el) => (el.getAttribute("data-enhanced-item") || "").toLowerCase() === cat
      );
      if (byData >= 0) return byData;
      const expectedHref = `#/settings/enhanced/${cat}`;
      const byHref = items.findIndex(
        (el) => normalizeRouteHash(el.getAttribute("href")) === expectedHref
      );
      if (byHref >= 0) return byHref;
    }
    const normHash = normalizeRouteHash(rawHash);
    if (normHash.startsWith("#/settings")) {
      const byHref = items.findIndex(
        (el) => !el.hasAttribute("data-enhanced-item") && normalizeRouteHash(el.getAttribute("href")) === normHash
      );
      if (byHref >= 0) return byHref;
      const nativeSelected = items.findIndex(
        (el) => !el.hasAttribute("data-enhanced-item") && isNavItemMarkedSelected(el)
      );
      if (nativeSelected >= 0) return nativeSelected;
    }
    return items.findIndex(isNavItemMarkedSelected);
  }
  function pickSelectedOrNearest(container, selector, refEl) {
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
  function getActiveContentRoot() {
    const routeContainers = document.querySelectorAll(".route-container");
    if (routeContainers.length > 0) {
      return routeContainers[routeContainers.length - 1];
    }
    return document.body;
  }
  function isNavOrModalElement(el) {
    if (!(el instanceof Element)) return false;
    return Boolean(
      el.closest('[class*="vertical-nav-bar"]') || el.closest('[class*="horizontal-nav-bar"]') || el.closest('[class*="settings-content-"] > nav') || el.closest(MODAL_SELECTOR2)
    );
  }
  function getVisibleContentFocusables() {
    const root = getActiveContentRoot();
    if (!root) return [];
    const all = Array.from(root.querySelectorAll(FOCUSABLE_SELECTOR));
    return all.filter((el) => !isNavOrModalElement(el) && isCandidateVisibleForSpatialNav(el));
  }
  function pickBestContentTarget(refEl, preferTopLeft) {
    if (lastContentFocus && lastContentFocus.isConnected && !isNavOrModalElement(lastContentFocus) && isCandidateVisibleForSpatialNav(lastContentFocus)) {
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
      let bestScore2 = Infinity;
      for (let i = 0; i < pool.length; i++) {
        const r = pool[i].getBoundingClientRect();
        const dy = Math.abs(r.top + r.height / 2 - refY);
        const score = r.left + dy * 0.65;
        if (score < bestScore2) {
          bestScore2 = score;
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
  function getActiveSettingsPane() {
    const settingsContent = document.querySelector('[class*="settings-content-"]');
    if (!settingsContent || !isCandidateVisibleForSpatialNav(settingsContent)) return null;
    if (settingsContent.classList.contains("enhanced-open") && !settingsContent.classList.contains("enhanced-searching")) {
      const page = document.getElementById("enhanced");
      const activeCat = page && page.getAttribute("data-show");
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
  function findDirectionalFallback(originEl, dir) {
    if (isPlayerRoute7()) return null;
    if (getActiveModalContainer()) return null;
    const origin = originEl instanceof Element ? originEl : document.activeElement;
    if (origin instanceof HTMLElement) {
      if (origin.tagName === "SELECT") return null;
      if ((dir === "left" || dir === "right") && (origin.tagName === "INPUT" || origin.tagName === "TEXTAREA" || origin.isContentEditable)) {
        return null;
      }
    }
    ensureNavBarsFocusable();
    const verticalNav = Array.from(document.querySelectorAll('[class*="vertical-nav-bar"]')).find(isCandidateVisibleForSpatialNav) || null;
    const horizontalNav = Array.from(document.querySelectorAll('[class*="horizontal-nav-bar"]')).find(isCandidateVisibleForSpatialNav) || null;
    const settingsNav = Array.from(document.querySelectorAll('[class*="settings-content-"] > nav')).find(isCandidateVisibleForSpatialNav) || null;
    const settingsPane = getActiveSettingsPane();
    const inVerticalNav = Boolean(origin && verticalNav && verticalNav.contains(origin));
    const inHorizontalNav = Boolean(origin && horizontalNav && horizontalNav.contains(origin));
    const inSettingsNav = Boolean(origin && settingsNav && settingsNav.contains(origin));
    const inSettingsPane = Boolean(
      origin && (settingsPane && settingsPane.contains(origin) || origin.closest('[class*="settings-content-"] > [class*="pane-"]'))
    );
    if (dir === "left") {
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
    if (dir === "right") {
      if (inVerticalNav) {
        if (settingsNav) {
          return pickSelectedOrNearest(settingsNav, FOCUSABLE_SELECTOR, origin);
        }
        return pickBestContentTarget(origin, false);
      }
      if (inSettingsNav && settingsPane) {
        const paneFocusables = Array.from(settingsPane.querySelectorAll(FOCUSABLE_SELECTOR)).filter(isCandidateVisibleForSpatialNav);
        return pickNearestElement(paneFocusables, origin);
      }
      return null;
    }
    if (dir === "up") {
      if (!inHorizontalNav && !inVerticalNav && horizontalNav) {
        const hItems = Array.from(horizontalNav.querySelectorAll(FOCUSABLE_SELECTOR)).filter(isCandidateVisibleForSpatialNav);
        return pickNearestElement(hItems, origin);
      }
      return null;
    }
    if (dir === "down") {
      if (inHorizontalNav) {
        return pickBestContentTarget(origin, true);
      }
      return null;
    }
    return null;
  }
  function getTopOverlayBottom(scale) {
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
  function getScrollableAncestors(el) {
    const scrollers = [];
    const root = document.scrollingElement || document.documentElement;
    let cur = el.parentElement;
    while (cur && cur !== document.documentElement) {
      const style = window.getComputedStyle(cur);
      const canY = (style.overflowY === "auto" || style.overflowY === "scroll" || style.overflowY === "overlay") && cur.scrollHeight > cur.clientHeight + 2;
      const canX = (style.overflowX === "auto" || style.overflowX === "scroll" || style.overflowX === "overlay") && cur.scrollWidth > cur.clientWidth + 2;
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
        isRoot: true
      });
    }
    return scrollers;
  }
  function smoothScrollElementIntoView(el) {
    if (!(el instanceof Element) || !el.isConnected || isPlayerRoute7()) return;
    const scale = getInterfaceScale();
    const vpWidth = window.innerWidth / scale;
    const vpHeight = window.innerHeight / scale;
    const originRow = lastNavOrigin ? getHorizontalRowContainer(lastNavOrigin) : null;
    const targetRow = getHorizontalRowContainer(el);
    const stayHorizontalOnly = (lastNavDir === "left" || lastNavDir === "right") && Boolean(originRow && targetRow && originRow === targetRow);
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
    const overlayBottom = isInsideTopBar || stayHorizontalOnly ? 0 : getTopOverlayBottom(scale);
    const prefersReduced = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const behavior = prefersReduced ? "auto" : "smooth";
    const padTop = Math.max(20, headerExtraTop);
    const padBottom = 24;
    const padX = 24;
    const scrollers = getScrollableAncestors(el);
    for (let i = 0; i < scrollers.length; i++) {
      const { el: scroller, canY, canX, isRoot } = scrollers[i];
      const allowY = canY && !stayHorizontalOnly;
      if (!allowY && !canX) continue;
      const sRect = isRoot ? { left: 0, right: vpWidth, top: 0, bottom: vpHeight } : toInterfaceRect(scroller.getBoundingClientRect(), scale);
      const visTop = overlayBottom > 0 ? Math.max(sRect.top, overlayBottom + 8) : sRect.top;
      const visBottom = isRoot ? vpHeight : sRect.bottom;
      const visLeft = isRoot ? 0 : sRect.left;
      const visRight = isRoot ? vpWidth : sRect.right;
      let deltaY = 0;
      if (allowY) {
        const topBoundary = visTop + padTop;
        const bottomBoundary = visBottom - padBottom;
        const topAlign = frameRect.height <= bottomBoundary - topBoundary ? topBoundary : visTop + 8;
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
      const appliedY = allowY ? targetTop - scroller.scrollTop : 0;
      const appliedX = canX ? targetLeft - scroller.scrollLeft : 0;
      const shouldScrollY = Math.abs(appliedY) >= 1;
      const shouldScrollX = Math.abs(appliedX) >= 1;
      if (!shouldScrollX && !shouldScrollY) continue;
      if (typeof scroller.scrollTo === "function") {
        const scrollOpts = { behavior };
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
  function tryPatchFocus() {
    if (patchedFocus) return true;
    const proto = HTMLElement.prototype;
    const origFocus = proto.focus;
    if (typeof origFocus !== "function") return false;
    if (origFocus.__isEnhancedFocusPatched) {
      patchedFocus = true;
      return true;
    }
    const wrappedFocus = function(options) {
      if (this === pendingSpatialTarget && !isPlayerRoute7() && (!options || options.preventScroll === void 0)) {
        pendingSpatialTarget = null;
        return origFocus.call(this, Object.assign({}, options || {}, { preventScroll: true }));
      }
      return origFocus.call(this, options);
    };
    wrappedFocus.__isEnhancedFocusPatched = true;
    proto.focus = wrappedFocus;
    const elProto = Element.prototype;
    const origScrollIntoView = elProto.scrollIntoView;
    if (typeof origScrollIntoView === "function" && !origScrollIntoView.__isEnhancedScrollPatched) {
      const wrappedScrollIntoView = function(...args) {
        if (this === pendingSpatialTarget && !isPlayerRoute7()) {
          return;
        }
        return origScrollIntoView.apply(this, args);
      };
      wrappedScrollIntoView.__isEnhancedScrollPatched = true;
      elProto.scrollIntoView = wrappedScrollIntoView;
    }
    patchedFocus = true;
    return true;
  }
  function tryPatchSpatialNavigationSearch() {
    if (patchedSearch) return true;
    const proto = Element.prototype;
    const orig = proto.spatialNavigationSearch;
    if (typeof orig !== "function") return false;
    if (orig.__isEnhancedPatched) {
      patchedSearch = true;
      return true;
    }
    const wrapped = function(dir, opts) {
      injectSpatialNavStyle();
      markNavInput(dir, this);
      let nextOpts = opts;
      if (opts && Array.isArray(opts.candidates)) {
        let filtered = opts.candidates.filter(isCandidateVisibleForSpatialNav);
        const modal = getActiveModalContainer();
        if (modal && filtered.some((c) => modal.contains(c))) {
          filtered = filtered.filter((c) => modal.contains(c));
        }
        nextOpts = Object.assign({}, opts, { candidates: filtered });
      }
      let result = orig.call(this, dir, nextOpts);
      if (!result && !isPlayerRoute7() && isRootSearchContainer(nextOpts && nextOpts.container)) {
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
    wrapped.__isEnhancedPatched = true;
    proto.spatialNavigationSearch = wrapped;
    patchedSearch = true;
    return true;
  }
  function injectSpatialNavStyle() {
    const existing = document.getElementById(STYLE_ID);
    if (existing) {
      if (document.head && existing.parentNode !== document.head) {
        document.head.appendChild(existing);
      }
      return;
    }
    const parent = document.head || document.documentElement;
    if (!parent) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = [
      ":root, *, *::before, *::after {",
      "    --spatial-navigation-action: focus !important;",
      "}",
      '[class*="vertical-nav-bar"] [class*="nav-tab-button"]:focus-visible,',
      '[class*="horizontal-nav-bar"] [class*="back-button"]:focus-visible,',
      '[class*="horizontal-nav-bar"] [class*="button-container"]:focus-visible,',
      '[class*="settings-content-"] > nav a:focus-visible,',
      'html.enhanced-controller-nav [class*="vertical-nav-bar"] [class*="nav-tab-button"]:focus,',
      'html.enhanced-controller-nav [class*="horizontal-nav-bar"] [class*="back-button"]:focus,',
      'html.enhanced-controller-nav [class*="horizontal-nav-bar"] [class*="button-container"]:focus,',
      'html.enhanced-controller-nav [class*="settings-content-"] > nav a:focus,',
      "html.enhanced-controller-nav a[href]:focus,",
      "html.enhanced-controller-nav button:focus,",
      "html.enhanced-controller-nav input:focus,",
      "html.enhanced-controller-nav select:focus,",
      'html.enhanced-controller-nav [tabindex]:not([tabindex="-1"]):focus,',
      'html.enhanced-controller-nav [role="button"]:focus,',
      'html.enhanced-controller-nav [role="switch"]:focus {',
      "    outline: 2px solid var(--accent-color, var(--primary-accent-color, #7b5bf5)) !important;",
      "    outline-offset: 2px !important;",
      "    border-radius: var(--border-radius, 0.5rem);",
      "}",
      'html.enhanced-controller-nav [class*="vertical-nav-bar"] [class*="nav-tab-button"]:focus,',
      'html.enhanced-controller-nav [class*="settings-content-"] > nav a:focus {',
      "    background-color: rgba(123, 91, 245, 0.22) !important;",
      "}"
    ].join("\n");
    parent.appendChild(style);
  }
  function openSelectPicker(selectEl) {
    const existing = document.getElementById("enhanced-controller-select-modal");
    if (existing) existing.remove();
    const overlay = document.createElement("div");
    overlay.id = "enhanced-controller-select-modal";
    overlay.className = "enhanced-select-modal-overlay";
    Object.assign(overlay.style, {
      position: "fixed",
      inset: "0",
      background: "rgba(0, 0, 0, 0.65)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      zIndex: "2147483646"
    });
    const dialog = document.createElement("div");
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    Object.assign(dialog.style, {
      background: "#181720",
      border: "1px solid rgba(255, 255, 255, 0.14)",
      borderRadius: "14px",
      padding: "16px",
      minWidth: "280px",
      maxWidth: "440px",
      maxHeight: "70vh",
      overflowY: "auto",
      boxShadow: "0 16px 48px rgba(0, 0, 0, 0.6)",
      display: "flex",
      flexDirection: "column",
      gap: "6px"
    });
    const closePicker = () => {
      overlay.remove();
      if (selectEl.isConnected) {
        selectEl.focus({ preventScroll: true });
      }
    };
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) closePicker();
    });
    let selectedBtn = null;
    const options = Array.from(selectEl.options);
    for (let i = 0; i < options.length; i++) {
      const opt = options[i];
      if (opt.disabled) continue;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = opt.textContent || opt.value;
      const isSelected = opt.value === selectEl.value;
      Object.assign(btn.style, {
        textAlign: "left",
        padding: "10px 14px",
        borderRadius: "8px",
        border: "1px solid transparent",
        background: isSelected ? "rgba(123, 91, 245, 0.32)" : "rgba(255, 255, 255, 0.06)",
        color: "#ffffff",
        fontSize: "0.95rem",
        cursor: "pointer",
        width: "100%"
      });
      btn.addEventListener("mouseenter", () => {
        btn.style.background = "rgba(123, 91, 245, 0.45)";
      });
      btn.addEventListener("mouseleave", () => {
        btn.style.background = isSelected ? "rgba(123, 91, 245, 0.32)" : "rgba(255, 255, 255, 0.06)";
      });
      btn.addEventListener("click", () => {
        if (selectEl.value !== opt.value) {
          selectEl.value = opt.value;
          selectEl.dispatchEvent(new Event("input", { bubbles: true }));
          selectEl.dispatchEvent(new Event("change", { bubbles: true }));
        }
        closePicker();
      });
      dialog.appendChild(btn);
      if (isSelected) selectedBtn = btn;
    }
    overlay.appendChild(dialog);
    document.body.appendChild(overlay);
    const toFocus = selectedBtn || dialog.querySelector("button");
    if (toFocus instanceof HTMLElement) {
      markNavInput();
      toFocus.focus({ preventScroll: true });
    }
    return true;
  }
  function activateElement(el) {
    if (!(el instanceof HTMLElement)) return false;
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
      el.focus();
      if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio" || el.type === "button" || el.type === "submit")) {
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
  function findOffscreenDirectionalCandidate(origin, dir, modal, excludeNav) {
    const originRect = origin.getBoundingClientRect();
    const originCx = originRect.left + originRect.width / 2;
    const originCy = originRect.top + originRect.height / 2;
    let scope = modal;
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
    let best = null;
    let bestScore = Infinity;
    for (let i = 0; i < candidates.length; i++) {
      const el = candidates[i];
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      let primary = 0;
      let secondary = 0;
      if (dir === "down") {
        if (cy <= originCy + 4 || r.top < originRect.top + 4) continue;
        primary = Math.max(0, r.top - originRect.bottom) + (cy - originCy) * 0.25;
        secondary = Math.abs(cx - originCx);
      } else if (dir === "up") {
        if (cy >= originCy - 4 || r.bottom > originRect.bottom - 4) continue;
        primary = Math.max(0, originRect.top - r.bottom) + (originCy - cy) * 0.25;
        secondary = Math.abs(cx - originCx);
      } else if (dir === "right") {
        if (cx <= originCx + 4 || r.left < originRect.left + 4) continue;
        primary = Math.max(0, r.left - originRect.right) + (cx - originCx) * 0.25;
        secondary = Math.abs(cy - originCy);
      } else if (dir === "left") {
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
  function navigateDirection(dir) {
    if (!dir) return false;
    injectSpatialNavStyle();
    ensureNavBarsFocusable();
    const modal = getActiveModalContainer();
    const active = document.activeElement;
    markNavInput(dir, active);
    const hasValidFocus = Boolean(
      active && active !== document.body && active !== document.documentElement && isCandidateVisibleForSpatialNav(active) && (!modal || modal.contains(active))
    );
    if (!hasValidFocus || !active) {
      if (modal) {
        const modalFocusables = Array.from(modal.querySelectorAll(FOCUSABLE_SELECTOR)).filter(isCandidateVisibleForSpatialNav);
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
    let next = null;
    const originInNav = isNavOrModalElement(active);
    const originRow = !modal && !originInNav ? getHorizontalRowContainer(active) : null;
    if (originRow && (dir === "left" || dir === "right")) {
      next = findHorizontalRowCandidate(active, originRow, dir);
      if (next instanceof HTMLElement) {
        next.focus({ preventScroll: true });
        return true;
      }
      if (dir === "left") {
        const sidebarFallback = findDirectionalFallback(active, "left");
        if (sidebarFallback instanceof HTMLElement) {
          sidebarFallback.focus({ preventScroll: true });
          return true;
        }
      }
      return false;
    }
    if (typeof active.spatialNavigationSearch === "function") {
      next = active.spatialNavigationSearch(dir, modal ? { container: modal } : void 0);
    }
    if (dir === "up" && !modal && !originInNav && next instanceof Element && Boolean(next.closest('[class*="horizontal-nav-bar"], #title-bar, .title-bar'))) {
      const contentAbove = findOffscreenDirectionalCandidate(active, "up", null, true);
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
    if (dir === "down" || dir === "up") {
      const scrollers = getScrollableAncestors(active);
      const yScroller = scrollers.find((s) => s.canY);
      if (yScroller) {
        yScroller.el.scrollBy({ top: dir === "down" ? 280 : -280, behavior: "smooth" });
        return true;
      }
    }
    return false;
  }
  function closeActiveModal() {
    const selectModal = document.getElementById("enhanced-controller-select-modal");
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
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, cancelable: true }));
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, cancelable: true }));
    return true;
  }
  function cycleNavTab(delta) {
    const now = performance.now();
    if (delta === lastCycleTabDelta && now - lastCycleTabAt < 35) {
      return false;
    }
    lastCycleTabAt = now;
    lastCycleTabDelta = delta;
    ensureNavBarsFocusable();
    const settingsNav = Array.from(document.querySelectorAll('[class*="settings-content-"] > nav')).find(isCandidateVisibleForSpatialNav);
    const verticalNav = Array.from(document.querySelectorAll('[class*="vertical-nav-bar"]')).find(isCandidateVisibleForSpatialNav);
    const isSettingsNav = Boolean(window.location.hash.startsWith("#/settings") && settingsNav);
    const navContainer = isSettingsNav ? settingsNav : verticalNav;
    if (!navContainer) return false;
    const items = Array.from(navContainer.querySelectorAll('a, [class*="nav-tab-button"]')).filter((el) => isCandidateVisibleForSpatialNav(el) && (!isSettingsNav || !isExternalSettingsLink(el)));
    if (!items.length) return false;
    let currentIdx = isSettingsNav ? findActiveSettingsNavIndex(items) : items.findIndex(isNavItemMarkedSelected);
    if (currentIdx < 0) currentIdx = 0;
    const nextIdx = (currentIdx + delta + items.length) % items.length;
    const target = items[nextIdx];
    if (target instanceof HTMLElement) {
      markNavInput();
      const isEnhancedItem = target.hasAttribute("data-enhanced-item");
      const rawHref = target.getAttribute("href") || "";
      target.click();
      if (isEnhancedItem && rawHref.startsWith("#") && window.location.hash !== rawHref) {
        window.location.hash = rawHref;
      }
      if (isSettingsNav && typeof window.__STREMIO_ENHANCED_UPDATE_SETTINGS_ROUTE__ === "function") {
        window.__STREMIO_ENHANCED_UPDATE_SETTINGS_ROUTE__();
      }
      target.focus({ preventScroll: true });
      return true;
    }
    return false;
  }
  var PLAYER_CONTROL_BTN_SELECTOR = [
    '[class*="control-bar-buttons-container-"] [class*="control-bar-button-"]',
    '[class*="control-bar-container-"] [class*="control-bar-button-"]',
    '[class*="control-bar-container-"] [class*="button-container"]',
    '[class*="control-bar-container-"] button',
    '[class*="player-container"] [class*="back-button"]'
  ].join(", ");
  function getPlayerControlButtons() {
    const all = Array.from(document.querySelectorAll(PLAYER_CONTROL_BTN_SELECTOR));
    const unique = [];
    const seen = /* @__PURE__ */ new Set();
    for (let i = 0; i < all.length; i++) {
      const el = all[i];
      if (!(el instanceof HTMLElement)) continue;
      if (seen.has(el)) continue;
      if (!isCandidateVisibleForSpatialNav(el)) continue;
      seen.add(el);
      if (el.tabIndex < 0) el.setAttribute("tabindex", "0");
      unique.push(el);
    }
    return unique;
  }
  function focusPlayerControlBar() {
    injectSpatialNavStyle();
    markNavInput();
    const player = document.querySelector('[class*="player-container"]');
    if (player) {
      player.dispatchEvent(new MouseEvent("mousemove", { bubbles: true, clientX: window.innerWidth / 2, clientY: window.innerHeight - 60 }));
    }
    const buttons = getPlayerControlButtons();
    if (!buttons.length) return false;
    const bottomBtn = buttons.find((b) => Boolean(b.closest('[class*="control-bar-"]'))) || buttons[0];
    bottomBtn.focus({ preventScroll: true });
    return true;
  }
  function navigatePlayerControlBar(dir) {
    const buttons = getPlayerControlButtons();
    if (!buttons.length) return false;
    const active = document.activeElement;
    const idx = active ? buttons.indexOf(active) : -1;
    if (idx < 0) {
      const bottomBtn = buttons.find((b) => Boolean(b.closest('[class*="control-bar-"]'))) || buttons[0];
      bottomBtn.focus({ preventScroll: true });
      return true;
    }
    if (dir === "left" || dir === "up") {
      const prev = buttons[(idx - 1 + buttons.length) % buttons.length];
      prev.focus({ preventScroll: true });
      return true;
    }
    if (dir === "right" || dir === "down") {
      const next = buttons[(idx + 1) % buttons.length];
      next.focus({ preventScroll: true });
      return true;
    }
    return false;
  }
  function setupKeyboardNavigationFix() {
    if (initialized10) return;
    initialized10 = true;
    window.addEventListener("keydown", (e) => {
      if (!e.ctrlKey && !e.altKey && !e.metaKey && NAV_KEYS.has(e.key)) {
        markNavInput(ARROW_TO_DIR[e.key] || null, document.activeElement);
      }
    }, true);
    const clearNavMode = () => {
      lastInputWasNav = false;
      lastNavDir = null;
      lastNavOrigin = null;
      pendingSpatialTarget = null;
      document.documentElement.classList.remove("enhanced-controller-nav");
    };
    window.addEventListener("pointerdown", clearNavMode, { capture: true, passive: true });
    window.addEventListener("mousedown", clearNavMode, { capture: true, passive: true });
    window.addEventListener("wheel", clearNavMode, { capture: true, passive: true });
    document.addEventListener("focusin", (e) => {
      const target = e.target;
      if (!(target instanceof Element)) return;
      if (!isNavOrModalElement(target) && isCandidateVisibleForSpatialNav(target)) {
        const routeRoot = getActiveContentRoot();
        if (routeRoot && routeRoot.contains(target)) {
          lastContentFocus = target;
        }
      }
      if (lastInputWasNav && Date.now() - lastNavTimestamp < NAV_INPUT_TTL_MS && !isPlayerRoute7()) {
        smoothScrollElementIntoView(target);
      }
    }, true);
    window.addEventListener("navnotarget", (e) => {
      if (e.defaultPrevented || isPlayerRoute7()) return;
      const target = e.target;
      const isRootTarget = target === document || target === document.documentElement || target === document.body;
      if (!isRootTarget) return;
      const dir = e.dir;
      if (!dir) return;
      const fallback = findDirectionalFallback(document.activeElement, dir);
      if (fallback instanceof HTMLElement) {
        e.preventDefault();
        fallback.focus({ preventScroll: true });
      }
    }, false);
    window.addEventListener("keydown", (e) => {
      if (e.defaultPrevented || isPlayerRoute7()) return;
      if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
      const dir = ARROW_TO_DIR[e.key];
      if (!dir) return;
      const active = document.activeElement;
      if (active && active !== document.body && active !== document.documentElement) return;
      const modal = getActiveModalContainer();
      if (modal) {
        const modalFocusables = Array.from(modal.querySelectorAll(FOCUSABLE_SELECTOR)).filter(isCandidateVisibleForSpatialNav);
        if (modalFocusables.length && modalFocusables[0] instanceof HTMLElement) {
          e.preventDefault();
          modalFocusables[0].focus({ preventScroll: true });
        }
        return;
      }
      let target = null;
      if (typeof document.body?.spatialNavigationSearch === "function") {
        target = document.body.spatialNavigationSearch(dir);
      }
      if (!target) {
        target = pickBestContentTarget(document.body, true) || findDirectionalFallback(document.body, dir);
      }
      if (target instanceof HTMLElement) {
        e.preventDefault();
        target.focus({ preventScroll: true });
      }
    }, false);
    document.addEventListener("keydown", (e) => {
      if (e.defaultPrevented || isPlayerRoute7()) return;
      if (e.key !== "Enter" && e.key !== " ") return;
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
      cycleNavTab
    };
    window.__STREMIO_ENHANCED_NAV__ = navApi;
    window.addEventListener("stremio-enhanced-nav", (e) => {
      const detail = e?.detail;
      if (!detail || typeof detail.cmd !== "string") return;
      document.documentElement.classList.add("enhanced-controller-nav");
      if (detail.cmd === "navigate") navApi.navigate(detail.dir);
      else if (detail.cmd === "activate") navApi.activateFocused();
      else if (detail.cmd === "focusFirst") navApi.focusFirst();
      else if (detail.cmd === "closeModal") navApi.closeActiveModal();
      else if (detail.cmd === "cycleTab") navApi.cycleNavTab(detail.delta || 1);
      else if (detail.cmd === "focusPlayerControls") focusPlayerControlBar();
      else if (detail.cmd === "navigatePlayerControls") navigatePlayerControlBar(detail.dir);
      else if (detail.cmd === "blurFocus") {
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
      } else if (detail.cmd === "openSelectAt" && typeof detail.x === "number" && typeof detail.y === "number") {
        const hit = document.elementFromPoint(detail.x, detail.y);
        const sel = hit && hit.closest ? hit.closest("select") : null;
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
    window.addEventListener("DOMContentLoaded", onReady, { once: true });
    window.addEventListener("load", onReady);
    window.addEventListener("hashchange", () => {
      setTimeout(ensureNavBarsFocusable, 50);
    });
    if (!patchedSearch || !patchedFocus) {
      const startedAt = Date.now();
      const timer = setInterval(() => {
        injectSpatialNavStyle();
        tryPatchFocus();
        tryPatchSpatialNavigationSearch();
        if (patchedSearch && patchedFocus || Date.now() - startedAt >= PATCH_TIMEOUT_MS) {
          clearInterval(timer);
        }
      }, PATCH_POLL_INTERVAL_MS);
    }
  }

  // src/controller/controllerBadges.ts
  var BADGE_STYLE_ID = "stremio-enhanced-controller-badges-style";
  var BADGE_CLASS = "enhanced-controller-badge";
  function getButtonGlyphVisual(button, style) {
    if (style === "playstation") {
      switch (button) {
        case "a":
          return { text: "\u2715", bg: "rgba(32, 68, 130, 0.92)", fg: "#8ec5ff", border: "#5c9ce6", round: true };
        case "b":
          return { text: "\u25CB", bg: "rgba(128, 36, 52, 0.92)", fg: "#ff99aa", border: "#e85d75", round: true };
        case "x":
          return { text: "\u25A1", bg: "rgba(104, 42, 118, 0.92)", fg: "#f1b5ff", border: "#d97be8", round: true };
        case "y":
          return { text: "\u25B3", bg: "rgba(24, 96, 76, 0.92)", fg: "#8ff5d6", border: "#4fd1a5", round: true };
        case "lb":
          return { text: "L1", bg: "rgba(20, 20, 28, 0.92)", fg: "#fff", border: "rgba(255,255,255,0.45)", round: false };
        case "rb":
          return { text: "R1", bg: "rgba(20, 20, 28, 0.92)", fg: "#fff", border: "rgba(255,255,255,0.45)", round: false };
        case "lt":
          return { text: "L2", bg: "rgba(20, 20, 28, 0.92)", fg: "#fff", border: "rgba(255,255,255,0.45)", round: false };
        case "rt":
          return { text: "R2", bg: "rgba(20, 20, 28, 0.92)", fg: "#fff", border: "rgba(255,255,255,0.45)", round: false };
        case "select":
          return { text: "SEL", bg: "rgba(20, 20, 28, 0.92)", fg: "#fff", border: "rgba(255,255,255,0.45)", round: false };
        case "start":
          return { text: "OPT", bg: "rgba(20, 20, 28, 0.92)", fg: "#fff", border: "rgba(255,255,255,0.45)", round: false };
        case "l3":
          return { text: "L3", bg: "rgba(20, 20, 28, 0.92)", fg: "#fff", border: "rgba(255,255,255,0.45)", round: true };
        case "r3":
          return { text: "R3", bg: "rgba(20, 20, 28, 0.92)", fg: "#fff", border: "rgba(255,255,255,0.45)", round: true };
        default:
          break;
      }
    } else if (style === "xbox") {
      switch (button) {
        case "a":
          return { text: "A", bg: "rgba(26, 98, 44, 0.94)", fg: "#a8ffba", border: "#4ec968", round: true };
        case "b":
          return { text: "B", bg: "rgba(128, 30, 30, 0.94)", fg: "#ffb0b0", border: "#e05555", round: true };
        case "x":
          return { text: "X", bg: "rgba(28, 66, 134, 0.94)", fg: "#a8ccff", border: "#4b8df8", round: true };
        case "y":
          return { text: "Y", bg: "rgba(128, 96, 18, 0.94)", fg: "#ffe89a", border: "#f0c43d", round: true };
        case "lb":
          return { text: "LB", bg: "rgba(20, 20, 28, 0.92)", fg: "#fff", border: "rgba(255,255,255,0.45)", round: false };
        case "rb":
          return { text: "RB", bg: "rgba(20, 20, 28, 0.92)", fg: "#fff", border: "rgba(255,255,255,0.45)", round: false };
        case "lt":
          return { text: "LT", bg: "rgba(20, 20, 28, 0.92)", fg: "#fff", border: "rgba(255,255,255,0.45)", round: false };
        case "rt":
          return { text: "RT", bg: "rgba(20, 20, 28, 0.92)", fg: "#fff", border: "rgba(255,255,255,0.45)", round: false };
        case "select":
          return { text: "VIEW", bg: "rgba(20, 20, 28, 0.92)", fg: "#fff", border: "rgba(255,255,255,0.45)", round: false };
        case "start":
          return { text: "MENU", bg: "rgba(20, 20, 28, 0.92)", fg: "#fff", border: "rgba(255,255,255,0.45)", round: false };
        case "l3":
          return { text: "LS", bg: "rgba(20, 20, 28, 0.92)", fg: "#fff", border: "rgba(255,255,255,0.45)", round: true };
        case "r3":
          return { text: "RS", bg: "rgba(20, 20, 28, 0.92)", fg: "#fff", border: "rgba(255,255,255,0.45)", round: true };
        default:
          break;
      }
    } else if (style === "nintendo") {
      switch (button) {
        case "a":
          return { text: "B", bg: "rgba(24, 24, 34, 0.94)", fg: "#fff", border: "rgba(255,255,255,0.55)", round: true };
        case "b":
          return { text: "A", bg: "rgba(24, 24, 34, 0.94)", fg: "#fff", border: "rgba(255,255,255,0.55)", round: true };
        case "x":
          return { text: "Y", bg: "rgba(24, 24, 34, 0.94)", fg: "#fff", border: "rgba(255,255,255,0.55)", round: true };
        case "y":
          return { text: "X", bg: "rgba(24, 24, 34, 0.94)", fg: "#fff", border: "rgba(255,255,255,0.55)", round: true };
        case "lb":
          return { text: "L", bg: "rgba(20, 20, 28, 0.92)", fg: "#fff", border: "rgba(255,255,255,0.45)", round: false };
        case "rb":
          return { text: "R", bg: "rgba(20, 20, 28, 0.92)", fg: "#fff", border: "rgba(255,255,255,0.45)", round: false };
        case "lt":
          return { text: "ZL", bg: "rgba(20, 20, 28, 0.92)", fg: "#fff", border: "rgba(255,255,255,0.45)", round: false };
        case "rt":
          return { text: "ZR", bg: "rgba(20, 20, 28, 0.92)", fg: "#fff", border: "rgba(255,255,255,0.45)", round: false };
        case "select":
          return { text: "-", bg: "rgba(20, 20, 28, 0.92)", fg: "#fff", border: "rgba(255,255,255,0.45)", round: true };
        case "start":
          return { text: "+", bg: "rgba(20, 20, 28, 0.92)", fg: "#fff", border: "rgba(255,255,255,0.45)", round: true };
        default:
          break;
      }
    }
    const fallbackText = {
      a: "A",
      b: "B",
      x: "X",
      y: "Y",
      lb: "LB",
      rb: "RB",
      lt: "LT",
      rt: "RT",
      select: "SEL",
      start: "STA",
      l3: "L3",
      r3: "R3",
      dpup: "\u25B2",
      dpdown: "\u25BC",
      dpleft: "\u25C0",
      dpright: "\u25B6"
    };
    return {
      text: fallbackText[button] || button.toUpperCase(),
      bg: "rgba(22, 22, 30, 0.92)",
      fg: "#ffffff",
      border: "rgba(255, 255, 255, 0.45)",
      round: button.length <= 2
    };
  }
  function injectBadgeStyles() {
    if (document.getElementById(BADGE_STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = BADGE_STYLE_ID;
    style.textContent = `
        .${BADGE_CLASS} {
            position: absolute;
            right: -4px;
            bottom: -4px;
            min-width: 18px;
            height: 18px;
            padding: 0 4px;
            border-radius: 9px;
            font-size: 10px;
            font-weight: 800;
            line-height: 16px;
            text-align: center;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            pointer-events: none;
            user-select: none;
            z-index: 5;
            box-shadow: 0 2px 6px rgba(0, 0, 0, 0.65);
            box-sizing: border-box;
            letter-spacing: 0.02em;
        }
        .${BADGE_CLASS}.round {
            width: 18px;
            padding: 0;
            border-radius: 50%;
        }
        .${BADGE_CLASS}.inline {
            position: static;
            margin-left: 6px;
            flex: none;
        }
    `;
    (document.head || document.documentElement).appendChild(style);
  }
  function clearAllBadges() {
    const existing = document.querySelectorAll(`.${BADGE_CLASS}`);
    for (let i = 0; i < existing.length; i++) {
      existing[i].remove();
    }
  }
  function attachBadge(target, button, style, key, inline = false) {
    if (!target || !button) return;
    const visual = getButtonGlyphVisual(button, style);
    let badge = target.querySelector(`.${BADGE_CLASS}[data-badge-key="${key}"]`);
    if (!badge) {
      if (!inline) {
        const computed = window.getComputedStyle(target);
        if (computed.position === "static") {
          target.style.position = "relative";
        }
        if (computed.overflow === "hidden") {
          target.style.overflow = "visible";
        }
      }
      badge = document.createElement("span");
      badge.className = BADGE_CLASS;
      badge.setAttribute("data-badge-key", key);
      badge.setAttribute("aria-hidden", "true");
      target.appendChild(badge);
    }
    badge.classList.toggle("round", visual.round);
    badge.classList.toggle("inline", inline);
    badge.textContent = visual.text;
    badge.style.background = visual.bg;
    badge.style.color = visual.fg;
    badge.style.border = `1.5px solid ${visual.border}`;
  }
  function syncBadgesNow() {
    const cfg = controllerEngine.getConfig();
    if (!cfg.enabled) {
      clearAllBadges();
      return;
    }
    injectBadgeStyles();
    const style = controllerEngine.getEffectiveGlyphStyle();
    const hash = window.location.hash || "";
    const inPlayer = hash.startsWith("#/player") || hash.includes("/player/") || Boolean(document.querySelector('[class*="player-container"]'));
    if (inPlayer) {
      const pb = cfg.playerBindings;
      const playerRoot = document.querySelector('[class*="player-container"]') || document.body;
      const playPauseBtn = playerRoot.querySelector('[class*="control-bar-button-"][title*="Play" i], [class*="control-bar-button-"][title*="Pause" i]') || playerRoot.querySelector('[class*="control-bar-buttons-container-"] [class*="control-bar-button-"]');
      attachBadge(playPauseBtn, pb.playPause[0], style, "playPause");
      const subBtn = playerRoot.querySelector(
        '[title*="Subtitle" i], [aria-label*="Subtitle" i], [class*="subtitles-button"]'
      );
      attachBadge(subBtn, pb.cycleSubtitles[0], style, "cycleSubtitles");
      const fsBtn = playerRoot.querySelector(
        '[title*="Fullscreen" i], [aria-label*="Fullscreen" i], [class*="fullscreen-button"]'
      );
      attachBadge(fsBtn, pb.toggleFullscreen[0], style, "toggleFullscreen");
      const backBtn = playerRoot.querySelector('[class*="back-button"]');
      attachBadge(backBtn, pb.exitPlayer[0], style, "exitPlayer");
    } else {
      const nb = cfg.navBindings;
      const backBtn = document.querySelector('[class*="horizontal-nav-bar"] [class*="back-button"]');
      attachBadge(backBtn, nb.back[0], style, "navBack");
      const searchBar = document.querySelector('[class*="horizontal-nav-bar"] [class*="search-bar-container-"]');
      attachBadge(searchBar, nb.focusSearch[0], style, "navSearch", true);
    }
  }
  var initialized11 = false;
  var syncTimer = null;
  function scheduleSync() {
    if (syncTimer) return;
    syncTimer = setTimeout(() => {
      syncTimer = null;
      syncBadgesNow();
    }, 120);
  }
  function setupControllerBadges() {
    if (initialized11) return;
    initialized11 = true;
    controllerEngine.subscribe(() => {
      syncBadgesNow();
    });
    window.addEventListener("hashchange", scheduleSync);
    const startObserver = () => {
      if (!document.body) return;
      const observer4 = new MutationObserver(() => {
        if (controllerEngine.getConfig().enabled) {
          scheduleSync();
        }
      });
      observer4.observe(document.body, { childList: true, subtree: true });
      syncBadgesNow();
    };
    if (document.body) {
      startObserver();
    } else {
      window.addEventListener("DOMContentLoaded", startObserver, { once: true });
    }
  }

  // src/index.ts
  (function() {
    "use strict";
    if (window.__STREMIO_ENHANCED_INITIALIZED__) return;
    window.__STREMIO_ENHANCED_INITIALIZED__ = true;
    window.__STREMIO_SHELL__ = true;
    console.log("[Enhanced] Stremio Enhanced initialized.");
    setupPermanentCore();
    setupKeyboardNavigationFix();
    setupControllerShim();
    setupLogger();
    setupFetchInterceptor();
    setupEnhancedApi();
    setupServerManager();
    setupMediaCapabilitiesBridge();
    setupTransparencyBridge();
    setupVideoBridge();
    setupThumbnailPreview();
    setupShaderControls();
    setupStatsOverlay();
    setupChapterMarkers();
    setupPlaybackEnhancements();
    setupSubtitleSizeControl();
    setupExternalPlayer();
    setupControllerEngine();
    setupControllerBadges();
    setupSettingsTransferHandlers();
    injectFallbackStyles();
    let currentData = {
      plugins: [],
      themes: [],
      activeTheme: null
    };
    let lastAppliedThemeKey;
    function updateAllSubsystemData(data) {
      currentData = data;
      updateApiData(data);
      updateThemeManagerData(data);
      updatePluginManagerData(data);
      updateMarketplaceData(data);
      updateUpdateManagerData(data);
      updateThumbnailPreviewData(data);
      updateShaderControlsData(data);
      updateChapterMarkersData(data);
      updatePlaybackEnhancementsData(data);
      updateSubtitleSizeData(data);
      updateExternalPlayerData(data);
      updateSubtitleProxyUrl(data);
      updateEnhancedSettingsData(data);
      updateShellPreferencesData(data);
      if (data.serverStatus) {
        updateServerManagerData(data.serverStatus);
      }
    }
    window.__receiveEnhancedData = function(data) {
      if (!data) return;
      updateAllSubsystemData(data);
      const nextTheme = currentData.activeTheme || "Default";
      const activeThemeMissing = nextTheme !== "Default" && !document.getElementById("activeTheme");
      if (nextTheme !== lastAppliedThemeKey || activeThemeMissing) {
        lastAppliedThemeKey = nextTheme;
        applyThemeUI(nextTheme);
      }
      loadEnabledPlugins();
      syncLocalStorage();
      renderThemesList((fileName) => {
        window.StremioEnhancedAPI.applyTheme(fileName);
      });
      renderPluginsList((fileName, enabled) => {
        window.StremioEnhancedAPI.togglePlugin(fileName, enabled);
      });
      if (document.getElementById("enhanced")) {
        checkForAllUpdates(false);
      }
    };
    if (window.__INITIAL_ENHANCED_DATA__) {
      updateAllSubsystemData(window.__INITIAL_ENHANCED_DATA__);
      if (currentData.activeTheme) {
        lastAppliedThemeKey = currentData.activeTheme;
        applyThemeUI(currentData.activeTheme);
      } else {
        lastAppliedThemeKey = "Default";
      }
      syncLocalStorage();
    }
    ["pushState", "replaceState"].forEach((method) => {
      const original = history[method];
      history[method] = function(...args) {
        const result = original.apply(this, args);
        window.dispatchEvent(new Event("hashchange"));
        return result;
      };
    });
    window.addEventListener("hashchange", () => {
      ensureBridgeVideo();
      checkSettings();
      checkExternalPlayer();
    });
    window.addEventListener("popstate", () => {
      ensureBridgeVideo();
      checkSettings();
      checkExternalPlayer();
    });
    window.addEventListener("DOMContentLoaded", () => {
      ensureBridgeVideo();
      ensureActiveTheme();
      loadEnabledPlugins();
      checkSettings();
      checkExternalPlayer();
    });
    window.addEventListener("load", () => {
      ensureBridgeVideo();
      ensureActiveTheme();
      loadEnabledPlugins();
      checkSettings();
      checkExternalPlayer();
    });
    postEnhancedMessage("getData");
    ensureBridgeVideo();
    checkSettings();
    setTimeout(() => {
      checkServerJsUpdateAndSetup(false);
      checkClientUpdate(false);
    }, 1200);
  })();
})();
