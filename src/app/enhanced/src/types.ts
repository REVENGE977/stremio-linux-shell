export interface MetaData {
    name: string;
    description?: string;
    version?: string;
    author?: string;
    updateUrl?: string;
    requirements?: string[];
}

export interface PluginUiData {
    fileName: string;
    name: string;
    description: string;
    version: string;
    author: string;
    updateUrl?: string;
    content: string;
    enabled: boolean;
}

export interface ThemeUiData {
    fileName: string;
    name: string;
    description: string;
    version: string;
    author: string;
    updateUrl?: string;
    requirements?: string[];
    css: string;
    isActive?: boolean;
}

export interface ServerStatusUiData {
    exists: boolean;
    running: boolean;
    ffmpegInstalled?: boolean;
    serverDir: string;
    serverPath: string;
    currentVersion: string | null;
    skippedVersion: string | null;
}

export interface ShellPreferencesUiData {
    rememberWindowState: boolean;
    closeToTray: boolean;
    noWindowDecorations: boolean;
    nativeTitlebar: boolean;
    systemTheme: boolean;
    kdeTheme: boolean;
    isDesktopKde: boolean;
    mpvConfigLocation: string;
}

export interface ExternalPlayerPaths {
    vlc?: string | null;
    mpv?: string | null;
}

export interface ShaderPresetUiData {
    id: string;
    name: string;
    category: string;
    tier: string;
    description: string;
    installed: boolean;
    fileCount: number;
}

export interface InstallInfo {
    installType: 'appimage' | 'flatpak' | 'native';
    canSelfUpdate: boolean;
    appimagePath?: string | null;
    arch: string;
}

export interface ChapterInfo {
    title: string;
    time: number;
}

export interface PlaybackStats {
    mediaTitle?: string | null;
    path?: string | null;
    videoCodec?: string | null;
    videoFormat?: string | null;
    width?: number | null;
    height?: number | null;
    dwidth?: number | null;
    dheight?: number | null;
    outputWidth?: number | null;
    outputHeight?: number | null;
    containerFps?: number | null;
    estimatedVfFps?: number | null;
    displayFps?: number | null;
    hwdecCurrent?: string | null;
    videoBitrate?: number | null;
    colorPrimaries?: string | null;
    colorGamma?: string | null;
    colorMatrix?: string | null;
    sigPeak?: number | null;
    pixelFormat?: string | null;
    audioCodec?: string | null;
    audioChannels?: string | null;
    audioSampleRate?: number | null;
    audioBitrate?: number | null;
    droppedFrames?: number | null;
    decoderDroppedFrames?: number | null;
    mistimedFrames?: number | null;
    avsync?: number | null;
    cacheDuration?: number | null;
    cacheSpeed?: number | null;
    pausedForCache?: boolean;
    speed?: number | null;
    volume?: number | null;
    timePos?: number | null;
    duration?: number | null;
    activeShaders?: string[];
}

export interface AppImageUpdateProgress {
    phase: 'downloading' | 'verifying' | 'ready' | 'error';
    percent: number;
    downloadedBytes: number;
    totalBytes: number;
    message: string;
    error?: string | null;
}

export interface EnhancedData {
    plugins: PluginUiData[];
    themes: ThemeUiData[];
    activeTheme: string | null;
    serverStatus?: ServerStatusUiData;
    clientVersion?: string;
    skippedClientVersion?: string | null;
    thumbnailPreview?: boolean;
    thumbnailPrecache?: boolean;
    thumbnailPreviewSize?: number;
    discordRpc?: boolean;
    shaderPreset?: string;
    shaderPresets?: ShaderPresetUiData[];
    chapterMarkers?: boolean;
    frameInterpolation?: boolean;
    aspectRatio?: string;
    subScale?: number | null;
    subSizeStep?: number;
    externalPlayer?: 'disabled' | 'vlc' | 'mpv' | string;
    externalPlayerVlcPath?: string;
    externalPlayerMpvPath?: string;
    externalPlayerPaths?: ExternalPlayerPaths;
    subtitleProxyUrl?: string | null;
    isGamescope?: boolean;
    installInfo?: InstallInfo;
    shellPreferences?: ShellPreferencesUiData;
}

export interface SettingSchemaItem {
    key: string;
    type?: string;
    title?: string;
    description?: string;
    defaultValue?: any;
    options?: { label: string; value: any }[];
}

export interface MarketplaceMod {
    name: string;
    description: string;
    author: string;
    version?: string;
    preview?: string;
    download: string;
    repo?: string;
}

export interface MarketplaceRegistry {
    plugins: MarketplaceMod[];
    themes: MarketplaceMod[];
}

export interface ThumbnailPayload {
    time: number;
    dataUrl: string;
    width: number;
    height: number;
    precache?: boolean;
}

export type PlayerEventName = 'play' | 'pause' | 'seeked' | 'timeupdate' | 'ended' | 'trackchange';

export interface PlayerTrackChangeEvent {
    property: 'track-list' | 'sid' | 'aid' | 'vid' | 'secondary-sid';
    value: any;
    tracks: any[];
    sid: string | number | boolean | null;
    aid: string | number | boolean | null;
    vid: string | number | boolean | null;
    secondarySid: string | number | boolean | null;
}

export interface PlayerEventMap {
    play: { time: number; duration: number; paused: false };
    pause: { time: number; duration: number; paused: true };
    seeked: { time: number; duration: number };
    timeupdate: { time: number; duration: number };
    ended: { reason: string; error: { message: string; critical: boolean } | null };
    trackchange: PlayerTrackChangeEvent;
}

export interface PlayerStateSnapshot {
    paused: boolean;
    time: number;
    duration: number;
    seeking: boolean;
    ended: boolean;
    path: string;
    tracks: any[];
    sid: string | number | boolean | null;
    aid: string | number | boolean | null;
    vid: string | number | boolean | null;
    secondarySid: string | number | boolean | null;
}


