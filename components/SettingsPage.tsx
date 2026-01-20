
import React, { useState, useEffect, ChangeEvent, useRef } from 'react';
import { createPortal } from 'react-dom';
import { CustomizationSettings, Theme, BackgroundType, AnimationIntensity, UserProfile, AIProfile } from '../types';
import { SFW_PRESET_BACKGROUNDS, NSFW_PRESET_BACKGROUNDS, ADULT_PRESET_BACKGROUNDS, PRESET_VIDEO_BACKGROUNDS, NSFW_PRESET_VIDEO_BACKGROUNDS, LIVE_4K_VIDEO_BACKGROUNDS, ADULT_PRESET_VIDEO_BACKGROUNDS } from '../data/backgrounds';
import { LIVE_CHARACTERS } from '../data/characters';
import { UploadCloudIcon, PaintbrushIcon, SparklesIcon, SunIcon, MoonIcon, ContrastIcon, LinkIcon, LockIcon, ShieldIcon, VideoIcon, LoaderIcon, UserCircleIcon, PlayIcon, AlertTriangleIcon, InfoIcon, StopIcon, HeartIcon, ZapIcon, EyeIcon, CheckIcon, DownloadIcon, XIcon, MinimizeIcon, DatabaseIcon } from './icons';
import { isContentInappropriate } from '../services/moderationService';

const hexToRgb = (hex: string): { r: number; g: number; b: number } | null => {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16),
    } : null;
};


interface SettingsPageProps {
    customization: CustomizationSettings;
    updateSetting: <K extends keyof CustomizationSettings>(key: K, value: CustomizationSettings[K]) => void;
    onCancel: () => void;
    userProfile: UserProfile;
    aiProfile: AIProfile;
    onUserProfileChange: (profile: UserProfile) => void;
    onAiProfileChange: (profile: AIProfile) => void;
    onOpenImagePicker: (title: string, onSave: (url: string) => void, currentItemUrl?: string) => void;
    onSaveUserAvatar: (url: string) => void;
    onSaveAiAvatar: (url: string) => void;
    isAboutSectionUnlocked: boolean;
    onUnlockAboutSection: () => void;
    onShowHornyMode: () => void;
}

type Tab = 'Appearance' | 'Profiles' | 'Content & Safety' | 'Characters' | 'About';

// --- WALLPAPER PRELOADER COMPONENT ---
interface AssetToLoad {
    type: 'image' | 'video';
    url: string;
    name?: string;
}

const CachingToast: React.FC<{ onClose: () => void }> = ({ onClose }) => {
    useEffect(() => {
        const timer = setTimeout(onClose, 5000);
        return () => clearTimeout(timer);
    }, [onClose]);

    return createPortal(
        <div className="fixed bottom-10 right-10 z-[1000] animate-scale-in-pop">
            <div className="relative bg-slate-900/90 border border-cyan-500/50 rounded-xl p-4 shadow-[0_0_30px_rgba(6,182,212,0.3)] backdrop-blur-md overflow-hidden group max-w-sm">
                <div className="absolute inset-0 bg-gradient-to-r from-cyan-500/10 via-transparent to-transparent opacity-50"></div>
                <div className="absolute bottom-0 left-0 h-1 bg-cyan-500 animate-[width_5s_linear_forwards] w-full"></div>
                
                <div className="relative flex items-center gap-4 z-10">
                    <div className="p-2 bg-cyan-500/20 rounded-full border border-cyan-500/30">
                        <DatabaseIcon className="w-6 h-6 text-cyan-400" />
                    </div>
                    <div>
                        <h4 className="font-bold text-cyan-100 uppercase tracking-wider text-sm">System Notification</h4>
                        <p className="text-xs text-cyan-300/80">Visual Database Synchronization Complete.</p>
                    </div>
                    <button onClick={onClose} className="ml-auto p-1 hover:bg-white/10 rounded-full text-slate-400 hover:text-white transition-colors">
                        <XIcon className="w-4 h-4" />
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
};

const WallpaperPreloader: React.FC<{
    onClose: () => void;
    onMinimize: () => void;
    nsfwEnabled: boolean;
    adultEnabled: boolean;
    queue: AssetToLoad[];
    currentIndex: number;
    progress: number;
    isComplete: boolean;
}> = ({ onClose, onMinimize, nsfwEnabled, adultEnabled, queue, currentIndex, progress, isComplete }) => {
    
    // Video Ref for the visual display only
    const videoRef = useRef<HTMLVideoElement>(null);
    const currentAsset = queue[currentIndex];

    // Auto-play preview video in the modal
    useEffect(() => {
        if (currentAsset?.type === 'video' && videoRef.current) {
            videoRef.current.src = currentAsset.url;
            videoRef.current.play().catch(() => {});
        }
    }, [currentAsset]);

    return createPortal(
        <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-slate-950 font-mono text-cyan-400 overflow-hidden">
             {/* Super Blue Animated Background */}
             <div className="absolute inset-0 z-0">
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-blue-900 via-slate-950 to-black opacity-80"></div>
                <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] opacity-20"></div>
                <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-b from-cyan-500/10 to-transparent animate-pulse" style={{ animationDuration: '4s' }}></div>
            </div>

            <div className="absolute top-8 right-8 z-20 flex gap-4">
                 {!isComplete && (
                    <button 
                        onClick={onMinimize}
                        className="flex items-center gap-2 px-4 py-2 bg-slate-800/50 border border-cyan-500/30 text-cyan-400 rounded-lg hover:bg-slate-800 hover:text-white transition-all uppercase text-xs font-bold tracking-widest"
                    >
                        <MinimizeIcon className="w-4 h-4" /> Run in Background
                    </button>
                )}
                <button 
                    onClick={onClose}
                    className="p-2 bg-slate-800/50 border border-red-500/30 text-red-400 rounded-lg hover:bg-red-900/20 hover:text-red-200 transition-all"
                >
                    <XIcon className="w-5 h-5" />
                </button>
            </div>

            <div className="relative z-10 w-full max-w-4xl p-8 flex flex-col items-center gap-8">
                {isComplete ? (
                    <div className="flex flex-col items-center gap-6 animate-scale-in-pop">
                        <div className="w-24 h-24 rounded-full border-4 border-cyan-400 flex items-center justify-center shadow-[0_0_50px_#22d3ee]">
                            <CheckIcon className="w-12 h-12 text-cyan-400" />
                        </div>
                        <h2 className="text-4xl font-bold text-white tracking-widest uppercase">System Synced</h2>
                        <p className="text-cyan-200/80">All visual assets have been cached successfully.</p>
                        <button 
                            onClick={onClose}
                            className="mt-4 px-12 py-4 bg-cyan-600 hover:bg-cyan-500 text-white font-bold rounded-full shadow-[0_0_30px_rgba(8,145,178,0.6)] transition-all transform hover:scale-105"
                        >
                            RETURN TO SETTINGS
                        </button>
                    </div>
                ) : (
                    <>
                        <div className="text-center space-y-2">
                            <h2 className="text-2xl font-bold text-cyan-300 uppercase tracking-[0.2em] animate-pulse">Initializing Assets</h2>
                            <p className="text-sm text-cyan-500/80">Caching visual database... Do not close or minimize to run in background.</p>
                        </div>

                        {/* Central Display */}
                        <div className="relative w-full aspect-video bg-black/50 border border-cyan-500/30 rounded-2xl overflow-hidden shadow-[0_0_60px_rgba(6,182,212,0.15)] flex items-center justify-center">
                            {/* Scanlines */}
                            <div className="absolute inset-0 bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.25)_50%),linear-gradient(90deg,rgba(255,0,0,0.06),rgba(0,255,0,0.02),rgba(0,0,255,0.06))] z-20 bg-[length:100%_2px,3px_100%] pointer-events-none"></div>
                            <div className="absolute inset-0 bg-cyan-500/5 animate-hud-scanline z-20 pointer-events-none"></div>

                            {currentAsset ? (
                                <>
                                    {currentAsset.type === 'image' && (
                                        <img src={currentAsset.url} className="w-full h-full object-cover animate-fade-in-up" alt="loading" />
                                    )}
                                    {currentAsset.type === 'video' && (
                                        <video ref={videoRef} className="w-full h-full object-cover" muted playsInline />
                                    )}
                                    <div className="absolute bottom-4 left-4 bg-black/80 border border-cyan-500/50 px-4 py-2 rounded text-xs font-bold text-cyan-400 z-30">
                                        LOADING: {currentAsset.name || 'Unknown Asset'}
                                    </div>
                                    <div className="absolute top-4 right-4 bg-black/80 border border-cyan-500/50 px-3 py-1 rounded text-[10px] font-mono text-cyan-400 z-30">
                                        {currentAsset.type.toUpperCase()}
                                    </div>
                                </>
                            ) : (
                                <div className="text-cyan-600 font-bold">PREPARING...</div>
                            )}
                        </div>

                        {/* Progress Bar */}
                        <div className="w-full space-y-2">
                            <div className="flex justify-between text-xs font-bold text-cyan-400">
                                <span>PROGRESS</span>
                                <span>{Math.round(progress)}%</span>
                            </div>
                            <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden border border-slate-700">
                                <div 
                                    className="h-full bg-cyan-500 shadow-[0_0_20px_#06b6d4] transition-all duration-300 ease-out" 
                                    style={{ width: `${progress}%` }}
                                ></div>
                            </div>
                            <div className="text-center text-[10px] text-cyan-600 mt-2">
                                PROCESSING ITEM {currentIndex + 1} OF {queue.length}
                            </div>
                        </div>
                    </>
                )}
            </div>
        </div>,
        document.body
    );
};


// Enhanced Settings Card with liquid glass effect
const SettingsCard: React.FC<{ children: React.ReactNode; className?: string; highlight?: boolean }> = ({ children, className, highlight }) => (
    <div className={`liquid-glass-card relative rounded-2xl transition-all duration-300 ${highlight ? 'border-rose-500/30 shadow-[0_0_30px_rgba(225,29,72,0.15)]' : ''} ${className}`}>
        <div className={`liquid-glass--bend ${highlight ? '!bg-rose-900/10' : '!bg-black/40'}`}></div>
        <div className={`liquid-glass--face ${highlight ? '!bg-rose-900/5' : '!bg-black/40'}`}></div>
        <div className="liquid-glass--edge"></div>
        <div className="relative z-10 p-6 space-y-6">
            {children}
        </div>
    </div>
);

const ToggleSwitch: React.FC<{
    checked: boolean;
    onChange: (checked: boolean) => void;
    disabled?: boolean;
    colorClass?: string;
}> = ({ checked, onChange, disabled, colorClass = 'bg-horizon-accent' }) => (
    <label className="relative inline-flex items-center cursor-pointer group">
        <input
            type="checkbox"
            checked={checked}
            onChange={(e) => onChange(e.target.checked)}
            disabled={disabled}
            className="sr-only peer"
        />
        <div className={`
            w-12 h-7 rounded-full flex-shrink-0 transition-all duration-300
            peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-offset-2 peer-focus:ring-offset-black/20
            ${disabled ? 'cursor-not-allowed bg-gray-700/50' : `bg-black/40 border border-white/10 peer-checked:${colorClass} peer-checked:border-transparent`}
        `}>
             <div className={`absolute top-1 left-1 bg-white rounded-full h-5 w-5 transition-all duration-300 shadow-sm ${checked ? 'translate-x-5' : ''}`}></div>
        </div>
    </label>
);

const SliderControl: React.FC<{label: string; value: number; onChange: (value: number) => void; unit: string; min: number; max: number; step: number; color?: string}> = ({label, value, onChange, unit, min, max, step, color = 'accent-horizon-accent'}) => (
    <div className="group">
        <div className="flex justify-between items-center mb-2">
            <label className="text-sm font-medium text-slate-300 group-hover:text-white transition-colors">{label}</label>
            <span className="text-xs font-mono bg-black/30 px-2 py-0.5 rounded text-slate-200">{value}{unit}</span>
        </div>
        <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(parseFloat(e.target.value))} className={`w-full h-1.5 bg-black/40 rounded-lg appearance-none cursor-pointer ${color}`} />
    </div>
);

const SegmentedControl: React.FC<{ options: {value: string, label: string, icon?: React.ReactNode}[], selectedValue: string, onChange: (value: any) => void }> = ({ options, selectedValue, onChange }) => {
    const getActiveClasses = (value: string) => {
        switch (value) {
            case 'safe': return 'bg-horizon-accent text-white shadow-[0_0_15px_rgba(139,92,246,0.3)]';
            case 'nsfw': return 'bg-rose-600 text-white shadow-[0_0_15px_rgba(225,29,72,0.3)]';
            case 'extreme': return 'bg-red-700 text-white shadow-[0_0_15px_rgba(185,28,28,0.3)]';
            default: return 'bg-horizon-accent text-white shadow-md';
        }
    };
    
    return (
        <div className="flex w-full bg-black/40 backdrop-blur-sm rounded-xl p-1 border border-white/5">
            {options.map(opt => (
                <button
                    key={opt.value}
                    onClick={() => onChange(opt.value)}
                    className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-bold transition-all duration-300 ${selectedValue === opt.value ? getActiveClasses(opt.value) : 'text-slate-400 hover:text-white hover:bg-white/5'}`}
                >
                    {opt.icon}<span>{opt.label}</span>
                </button>
            ))}
        </div>
    );
};

// Video Hover Preview Component using React Portal for z-index safety
const VideoHoverPreview: React.FC<{ url: string | null, mousePos: { x: number, y: number } }> = ({ url, mousePos }) => {
    if (!url) return null;

    const offsetX = 20;
    const offsetY = 20;
    let left = mousePos.x + offsetX;
    let top = mousePos.y + offsetY;
    
    // Boundary checks to keep tooltip in viewport
    if (left + 320 > window.innerWidth) left = mousePos.x - 340;
    if (top + 180 > window.innerHeight) top = mousePos.y - 200;

    return createPortal(
        <div 
            className="fixed z-[9999] w-80 aspect-video rounded-xl overflow-hidden border-2 border-horizon-accent shadow-[0_0_30px_rgba(0,0,0,0.8)] bg-black pointer-events-none animate-scale-in-pop"
            style={{ left: left, top: top }}
        >
            <video 
                src={url} 
                autoPlay 
                muted 
                loop 
                className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent flex items-end p-3">
                <span className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                    <PlayIcon className="w-3 h-3 text-horizon-accent"/> Preview
                </span>
            </div>
        </div>,
        document.body
    );
};

const BackgroundPreview: React.FC<{ settings: CustomizationSettings, isUploading: boolean }> = ({ settings, isUploading }) => {
    const videoRef = useRef<HTMLVideoElement>(null);

    useEffect(() => {
        if (videoRef.current) {
            videoRef.current.playbackRate = settings.videoPlaybackSpeed;
        }
    }, [settings.videoPlaybackSpeed, settings.backgroundVideoUrl]);
    
    const contentLayerStyle: React.CSSProperties = {
        position: 'absolute',
        inset: '0',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
    };

    if (settings.backgroundType === 'image' || settings.backgroundType === 'video') {
        contentLayerStyle.filter = `brightness(${settings.bgBrightness}%) contrast(${settings.bgContrast}%) saturate(${settings.bgSaturation}%)`;
    }

    switch (settings.backgroundType) {
        case 'solid':
            contentLayerStyle.backgroundColor = settings.backgroundColor1;
            break;
        case 'gradient':
            contentLayerStyle.backgroundImage = `linear-gradient(${settings.gradientAngle}deg, ${settings.backgroundColor1}, ${settings.backgroundColor2})`;
            break;
        case 'image':
            contentLayerStyle.backgroundImage = `url('${settings.backgroundImageUrl}')`;
            break;
    }
    
    const backdropLayerStyle: React.CSSProperties = {
        position: 'absolute',
        inset: '0',
        backdropFilter: `blur(${settings.backgroundBlur}px)`,
        WebkitBackdropFilter: `blur(${settings.backgroundBlur}px)`,
    };

    if (settings.backgroundType === 'image' || settings.backgroundType === 'video') {
        const rgb = hexToRgb(settings.bgOverlayColor);
        if (rgb) {
            backdropLayerStyle.backgroundColor = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${settings.bgOverlayOpacity})`;
        }
    }

    return (
        <div className={`w-full aspect-video rounded-xl overflow-hidden relative bg-horizon-dark flex items-center justify-center border border-white/10 shadow-lg ${isUploading ? 'file-melt-animation' : ''}`}>
            {isUploading ? (
                 <div className="absolute inset-0 flex flex-col items-center justify-center text-white">
                    <LoaderIcon className="w-12 h-12 animate-spin text-horizon-accent" />
                    <p className="mt-4 font-semibold text-sm tracking-widest uppercase">Transmuting...</p>
                </div>
            ) : (
                <>
                    <div style={contentLayerStyle}></div>
                    
                    {settings.backgroundType === 'aurora' && (
                        <div className="absolute inset-0 overflow-hidden">
                            <div className="absolute -top-1/2 -left-1/2 w-full h-full rounded-full filter blur-xl animate-aurora" style={{ backgroundColor: settings.auroraColor1, animationDuration: `${settings.auroraSpeed}s`}}></div>
                            <div className="absolute -bottom-1/2 -right-1/2 w-full h-full rounded-full filter blur-xl animate-aurora" style={{ backgroundColor: settings.auroraColor2, animationDuration: `${settings.auroraSpeed}s`, animationDelay: `${settings.auroraSpeed / -2}s`}}></div>
                        </div>
                    )}
                    
                    {settings.backgroundType === 'video' && settings.backgroundVideoUrl ? (
                        <video
                            ref={videoRef}
                            key={settings.backgroundVideoUrl}
                            src={settings.backgroundVideoUrl}
                            autoPlay
                            loop
                            muted
                            playsInline
                            className="absolute inset-0 w-full h-full object-cover z-0"
                            style={{
                                filter: `brightness(${settings.bgBrightness}%) contrast(${settings.bgContrast}%) saturate(${settings.bgSaturation}%)`,
                            }}
                        />
                    ) : settings.backgroundType === 'video' && !settings.backgroundVideoUrl && !isUploading && (
                         <div className="relative z-10 flex flex-col items-center text-white/40">
                            <VideoIcon className="w-16 h-16" />
                            <span className="font-semibold mt-2 uppercase tracking-wider text-xs">No Video Selected</span>
                        </div>
                    )}

                    <div style={backdropLayerStyle}></div>

                    <div className="absolute bottom-3 left-3 bg-black/50 backdrop-blur-md px-3 py-1 rounded-full border border-white/10">
                        <p className="text-white text-[10px] font-bold uppercase tracking-wider">Live Preview</p>
                    </div>
                </>
            )}
        </div>
    );
};

const ColorControl: React.FC<{label: string; value: string; onChange: (value: string) => void;}> = ({label, value, onChange}) => (
    <div>
        <label className="text-xs font-bold text-slate-400 uppercase tracking-wide">{label}</label>
        <div className="flex items-center gap-3 mt-1.5 bg-black/20 p-2 rounded-lg border border-white/5">
            <div className="relative w-8 h-8 flex-shrink-0">
                <input type="color" value={value} onChange={e => onChange(e.target.value)} className="absolute inset-0 w-full h-full p-0 border-none rounded-full cursor-pointer bg-transparent appearance-none" style={{'WebkitAppearance': 'none'}} />
                <div className="w-8 h-8 rounded-full border border-white/20 pointer-events-none transition-transform hover:scale-110 shadow-sm" style={{backgroundColor: value}}></div>
            </div>
            <input type="text" value={value} onChange={e => onChange(e.target.value)} className="w-full bg-transparent text-sm font-mono text-white focus:outline-none uppercase"/>
        </div>
    </div>
);

const FormField: React.FC<{
    label: string;
    value: string;
    onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
    placeholder?: string;
    as?: 'input' | 'textarea';
    rows?: number;
}> = ({ label, value, onChange, placeholder, as = 'input', rows = 3 }) => (
    <div>
        <label className="text-sm font-medium text-slate-300">{label}</label>
        {as === 'input' ? (
            <input value={value} onChange={onChange} placeholder={placeholder} className="mt-1.5 w-full bg-black/30 border border-white/10 rounded-xl p-3 focus:outline-none focus:ring-1 focus:ring-horizon-accent transition-all hover:bg-black/40" />
        ) : (
            <textarea value={value} onChange={onChange} placeholder={placeholder} rows={rows} className="mt-1.5 w-full bg-black/30 border border-white/10 rounded-xl p-3 resize-y focus:outline-none focus:ring-1 focus:ring-horizon-accent transition-all hover:bg-black/40" />
        )}
    </div>
);

const SettingsPreview: React.FC<{ settings: CustomizationSettings }> = ({ settings }) => {
    const { fontFamily, fontSize, lineHeight, letterSpacing, animationIntensity, showUserBubble, showGptBubble, accentLight, accentDark, colorfulIcons } = settings;

    const fontStyle = {
        fontFamily: `"${fontFamily}", sans-serif`,
        fontSize: `${fontSize}px`,
        lineHeight: lineHeight,
        letterSpacing: `${letterSpacing}px`,
    };

    const animationClass = {
        default: 'animate-breathing',
        subtle: 'animate-pulse-glow',
        playful: 'animate-bounce',
    }[settings.disableAllAnimations ? 'subtle' : animationIntensity];
    
    const effectiveTheme = settings.theme === 'system' ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : settings.theme;
    
    return (
        <div className={`sticky top-8 w-full h-[80vh] min-h-[700px] rounded-3xl p-8 space-y-6 overflow-hidden border border-white/10 ${effectiveTheme === 'dark' ? 'bg-black/40 dark' : 'bg-white/10'}`}>
            <h3 className="font-bold text-sm uppercase tracking-widest text-center text-slate-400">Live UI Preview</h3>
            <div className="h-full overflow-y-auto custom-scrollbar -mr-4 pr-4 space-y-6">
                
                <div className="space-y-4">
                    <p className="text-xs font-bold text-slate-500 uppercase">Chat Aesthetics</p>
                    {showUserBubble && (
                        <div className="flex justify-end animate-fade-in-up">
                            <div className="p-4 rounded-2xl rounded-br-sm shadow-lg max-w-[80%]" style={{ backgroundColor: effectiveTheme === 'dark' ? accentDark : accentLight }}>
                                <p className="text-sm text-white font-medium" style={fontStyle}>This is how your messages will look.</p>
                            </div>
                        </div>
                    )}
                    {showGptBubble && (
                        <div className="flex justify-start animate-fade-in-up" style={{ animationDelay: '100ms' }}>
                            <div className="p-4 rounded-2xl rounded-bl-sm bg-slate-800 shadow-lg max-w-[80%] border border-white/5">
                                 <p className="text-sm text-slate-200" style={fontStyle}>And this is how the AI will respond to you.</p>
                            </div>
                        </div>
                    )}
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                    <div className="p-5 bg-black/20 rounded-2xl border border-white/5 text-center">
                         <p className="text-xs font-bold text-slate-500 uppercase mb-3">Animation Pulse</p>
                         <div className="flex justify-center items-center h-12">
                            <div className={`w-10 h-10 rounded-full ${animationClass} shadow-lg`} style={{ backgroundColor: accentDark, boxShadow: `0 0 15px ${accentDark}40` }}></div>
                         </div>
                    </div>
                    <div className="p-5 bg-black/20 rounded-2xl border border-white/5 text-center">
                         <p className="text-xs font-bold text-slate-500 uppercase mb-3">Icon Style</p>
                         <div className={`flex justify-center items-center h-12 gap-4 ${colorfulIcons ? 'colorful-icons' : ''}`}>
                            <SparklesIcon className="w-8 h-8" style={{'--horizon-accent': accentDark} as React.CSSProperties}/>
                            <HeartIcon className="w-8 h-8" style={{'--horizon-accent': accentDark} as React.CSSProperties}/>
                         </div>
                    </div>
                </div>

                 <div className="p-5 bg-black/20 rounded-2xl border border-white/5">
                     <p className="text-xs font-bold text-slate-500 uppercase mb-3">Accent Palette</p>
                     <div className="flex justify-center items-center gap-8">
                        <div className="text-center group">
                            <div className="w-12 h-12 rounded-2xl shadow-lg transition-transform group-hover:scale-110" style={{ backgroundColor: accentLight }}></div>
                            <span className="text-[10px] font-bold uppercase mt-2 block text-slate-500">Light Mode</span>
                        </div>
                        <div className="text-center group">
                             <div className="w-12 h-12 rounded-2xl shadow-lg transition-transform group-hover:scale-110" style={{ backgroundColor: accentDark }}></div>
                             <span className="text-[10px] font-bold uppercase mt-2 block text-slate-500">Dark Mode</span>
                        </div>
                     </div>
                </div>
            </div>
        </div>
    );
};


const SettingsPage: React.FC<SettingsPageProps> = ({ customization, updateSetting, onCancel, userProfile, aiProfile, onUserProfileChange, onAiProfileChange, onOpenImagePicker, onSaveUserAvatar, onSaveAiAvatar, isAboutSectionUnlocked, onUnlockAboutSection, onShowHornyMode }) => {
    const [activeTab, setActiveTab] = useState<Tab>('Appearance');
    const [showPasswordPrompt, setShowPasswordPrompt] = useState(false);
    const [passwordAttempt, setPasswordAttempt] = useState('');
    const [passwordAttemptError, setPasswordAttemptError] = useState('');
    const [isUploadingBg, setIsUploadingBg] = useState(false);
    const [playAllPreviews, setPlayAllPreviews] = useState(true);
    const [isHornyModalOpen, setIsHornyModalOpen] = useState(false);
    
    // Caching State
    const [isPreloading, setIsPreloading] = useState(false);
    const [isCachingMinimized, setIsCachingMinimized] = useState(false);
    const [cacheQueue, setCacheQueue] = useState<AssetToLoad[]>([]);
    const [cacheIndex, setCacheIndex] = useState(0);
    const [cacheComplete, setCacheComplete] = useState(false);
    const [showCacheToast, setShowCacheToast] = useState(false);
    
    // Ref to handle caching logic without re-renders for the worker
    const cachingActiveRef = useRef(false);
    const videoElementRef = useRef<HTMLVideoElement | null>(null);

    const [aboutPassword, setAboutPassword] = useState('');
    const [aboutPasswordError, setAboutPasswordError] = useState('');
    const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
    const [isSpeaking, setIsSpeaking] = useState(false);

    // Mouse Position State for Video Preview
    const [hoverVideo, setHoverVideo] = useState<string | null>(null);
    const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

    useEffect(() => {
        const handleMouseMove = (e: MouseEvent) => {
            setMousePos({ x: e.clientX, y: e.clientY });
        };
        window.addEventListener('mousemove', handleMouseMove);
        return () => window.removeEventListener('mousemove', handleMouseMove);
    }, []);

    // --- Caching Logic ---
    const startCaching = () => {
        const assets: AssetToLoad[] = [];
        
        // Build Queue
        SFW_PRESET_BACKGROUNDS.forEach(url => assets.push({ type: 'image', url, name: 'Standard Wallpaper' }));
        if (customization.isNsfwModeEnabled) {
            NSFW_PRESET_BACKGROUNDS.forEach(url => assets.push({ type: 'image', url, name: 'NSFW Wallpaper' }));
        }
        if (customization.showAdultWallpapers) {
            ADULT_PRESET_BACKGROUNDS.forEach(url => assets.push({ type: 'image', url, name: 'Explicit Wallpaper' }));
        }

        PRESET_VIDEO_BACKGROUNDS.forEach(v => assets.push({ type: 'video', url: v.url, name: v.name }));
        LIVE_4K_VIDEO_BACKGROUNDS.forEach(v => assets.push({ type: 'video', url: v.url, name: v.name }));
        
        if (customization.isNsfwModeEnabled) {
            NSFW_PRESET_VIDEO_BACKGROUNDS.forEach(v => assets.push({ type: 'video', url: v.url, name: v.name }));
        }
        if (customization.showAdultWallpapers) {
            ADULT_PRESET_VIDEO_BACKGROUNDS.forEach(v => assets.push({ type: 'video', url: v.url, name: v.name }));
        }

        setCacheQueue(assets);
        setCacheIndex(0);
        setCacheComplete(false);
        setIsPreloading(true);
        setIsCachingMinimized(false); // Start visible
        cachingActiveRef.current = true;
    };

    useEffect(() => {
        if (!cachingActiveRef.current || cacheIndex >= cacheQueue.length) {
            if (cacheIndex >= cacheQueue.length && cacheQueue.length > 0) {
                 setCacheComplete(true);
                 if (isCachingMinimized) {
                     setShowCacheToast(true);
                     setIsPreloading(false); // Close internal logic
                     cachingActiveRef.current = false;
                 }
            }
            return;
        }

        const currentAsset = cacheQueue[cacheIndex];
        let timeoutId: NodeJS.Timeout;

        const next = () => {
            if (cachingActiveRef.current) {
                setCacheIndex(prev => prev + 1);
            }
        };

        if (currentAsset.type === 'image') {
            const img = new Image();
            img.src = currentAsset.url;
            img.onload = () => { timeoutId = setTimeout(next, 200); }; // Fast for images
            img.onerror = next;
        } else {
            // For videos, create a hidden element if minimized, or use the one in the modal
            const video = document.createElement('video');
            video.src = currentAsset.url;
            video.preload = 'auto';
            video.muted = true;
            // Trying to force buffer
            video.onloadeddata = () => {
                 timeoutId = setTimeout(next, 1500); // 1.5s buffer time
            };
            video.onerror = next;
        }

        return () => clearTimeout(timeoutId);
    }, [cacheIndex, cacheQueue, isCachingMinimized]);


    useEffect(() => {
        const loadVoices = () => {
            const availableVoices = window.speechSynthesis.getVoices();
            const sortedVoices = availableVoices
                .filter(v => v.lang.startsWith('en'))
                .sort((a, b) => {
                    const aName = a.name.toLowerCase();
                    const bName = b.name.toLowerCase();
                    let aScore = a.localService ? 0 : 10;
                    let bScore = b.localService ? 0 : 10;
                    if (aName.includes('google')) aScore += 5;
                    if (bName.includes('google')) bScore += 5;
                    if (aName.includes('female') || aName.includes('zira') || aName.includes('susan')) aScore += 2;
                    if (bName.includes('female') || bName.includes('zira') || bName.includes('susan')) bScore += 2;
                    return bScore - aScore;
                });
            setVoices(sortedVoices);
        };
        
        if (speechSynthesis.onvoiceschanged !== undefined) {
             speechSynthesis.onvoiceschanged = loadVoices;
        }
        loadVoices();

        return () => {
            window.speechSynthesis.cancel();
        };
    }, []);

    const handleUnlockAbout = () => {
        if (aboutPassword === 'ERRORISAI') {
            onUnlockAboutSection();
            setAboutPasswordError('');
        } else {
            setAboutPasswordError('Incorrect password.');
        }
    };

    const handleBackgroundFileChange = (file: File) => {
        setIsUploadingBg(true);
        setTimeout(() => {
            const reader = new FileReader();
            reader.onloadend = () => {
                updateSetting('backgroundImageUrl', reader.result as string);
                updateSetting('backgroundType', 'image');
                setIsUploadingBg(false);
            };
            reader.readAsDataURL(file);
        }, 3000);
    };
    
    const handleSafetyToggle = (isNowSafe: boolean) => {
        if (isNowSafe) {
            updateSetting('isNsfwModeEnabled', false);
            updateSetting('showNsfwWallpapers', false);
            updateSetting('showAdultWallpapers', false);
            setShowPasswordPrompt(false);
            setPasswordAttempt('');
            setPasswordAttemptError('');
        } else {
            setShowPasswordPrompt(true);
        }
    };

    const handleUnlock = () => {
        if (passwordAttempt === 'errorisai') {
            updateSetting('isNsfwModeEnabled', true);
            setShowPasswordPrompt(false);
            setPasswordAttempt('');
            setPasswordAttemptError('');
        } else {
            setPasswordAttemptError('Incorrect password.');
        }
    };

    const handlePasswordKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            handleUnlock();
        }
    };

    const handlePreviewVoice = () => {
        if (isSpeaking) {
            window.speechSynthesis.cancel();
            setIsSpeaking(false);
            return;
        }

        const utterance = new SpeechSynthesisUtterance("Hello, this is a preview of my voice. I hope you find it to your liking.");
        const selectedVoiceURI = customization.liveTalkVoice;

        if (selectedVoiceURI) {
            const selectedVoice = voices.find(v => v.voiceURI === selectedVoiceURI);
            if (selectedVoice) {
                utterance.voice = selectedVoice;
            }
        }
        
        utterance.onstart = () => setIsSpeaking(true);
        utterance.onend = () => setIsSpeaking(false);
        utterance.onerror = () => setIsSpeaking(false);
        
        window.speechSynthesis.speak(utterance);
    };

    const TABS: { name: Tab; icon: React.ReactNode }[] = [
        { name: 'Appearance', icon: <PaintbrushIcon className="w-5 h-5" /> },
        { name: 'Profiles', icon: <UserCircleIcon className="w-5 h-5" /> },
        { name: 'Content & Safety', icon: <ShieldIcon className="w-5 h-5" /> },
    ];
    
    if (customization.isNsfwModeEnabled) {
        TABS.push({ name: 'Characters', icon: <VideoIcon className="w-5 h-5" /> });
    }
    TABS.push({ name: 'About', icon: <InfoIcon className="w-5 h-5" /> });
    
    const renderContent = () => {
        switch(activeTab) {
            case 'Appearance':
                return <div className="space-y-8 animate-fade-in-up">
                    <SettingsCard>
                        <h3 className="font-bold text-xl mb-4 text-white flex items-center gap-2"><SparklesIcon className="w-5 h-5 text-horizon-accent"/> Visual Interface</h3>
                         <div className="space-y-6">
                            <SegmentedControl options={[{value: 'light', label: 'Light', icon: <SunIcon className="w-5 h-5"/>}, {value: 'dark', label: 'Dark', icon: <MoonIcon className="w-5 h-5"/>}, {value: 'system', label: 'System', icon: <ContrastIcon className="w-5 h-5"/>}]} selectedValue={customization.theme} onChange={(v) => updateSetting('theme', v)} />
                            
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="space-y-4">
                                     <div className="flex justify-between items-center bg-black/20 p-3 rounded-lg border border-white/5">
                                        <p className="font-semibold text-slate-300">Reduced Motion</p>
                                        <ToggleSwitch checked={customization.disableAllAnimations} onChange={checked => updateSetting('disableAllAnimations', checked)} />
                                    </div>
                                    <div className="flex justify-between items-center bg-black/20 p-3 rounded-lg border border-white/5">
                                        <p className="font-semibold text-slate-300">Vibrant Icons</p>
                                        <ToggleSwitch checked={customization.colorfulIcons} onChange={checked => updateSetting('colorfulIcons', checked)} />
                                    </div>
                                </div>
                                <div className="space-y-2">
                                     <SliderControl label="Global UI Blur" value={customization.globalBlur} onChange={v => updateSetting('globalBlur', v)} min={0} max={40} step={1} unit="px" />
                                </div>
                            </div>
                        </div>
                    </SettingsCard>
                     <SettingsCard>
                        <h3 className="font-bold text-xl mb-4 text-white flex items-center gap-2"><PaintbrushIcon className="w-5 h-5 text-horizon-accent"/> Color Theme</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                            <ColorControl label="Primary Accent (Light Mode)" value={customization.accentLight} onChange={v => updateSetting('accentLight', v)}/>
                            <ColorControl label="Primary Accent (Dark Mode)" value={customization.accentDark} onChange={v => updateSetting('accentDark', v)}/>
                        </div>
                    </SettingsCard>
                    <SettingsCard>
                         <h3 className="font-bold text-xl mb-4 text-white flex items-center gap-2"><VideoIcon className="w-5 h-5 text-horizon-accent"/> Background Engine</h3>
                         <div className="mb-6">
                             <BackgroundPreview settings={customization} isUploading={isUploadingBg} />
                         </div>
                         <SegmentedControl options={[{value: 'aurora', label: 'Aurora'}, {value: 'gradient', label: 'Gradient'}, {value: 'solid', label: 'Solid'}, {value: 'image', label: 'Image'}, {value: 'video', label: 'Video', icon: <VideoIcon className="w-4 h-4"/>}]} selectedValue={customization.backgroundType} onChange={(v) => updateSetting('backgroundType', v)}/>
                         
                         <div className="pt-6 mt-6 border-t border-white/10">
                             <button
                                onClick={startCaching}
                                className="w-full flex items-center justify-center gap-3 py-3 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-bold rounded-xl shadow-lg shadow-cyan-500/20 transition-all active:scale-95 mb-6 group"
                             >
                                 <DownloadIcon className="w-5 h-5 group-hover:animate-bounce" />
                                 Cache All Wallpapers (Super Blue Mode)
                             </button>

                            <h4 className="font-bold text-sm uppercase tracking-widest text-slate-400 mb-6">Fine Tuning</h4>
                            <div className="space-y-6">
                                {customization.backgroundType === 'aurora' && (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <ColorControl label="Aurora Hue 1" value={customization.auroraColor1} onChange={v => updateSetting('auroraColor1', v)} />
                                        <ColorControl label="Aurora Hue 2" value={customization.auroraColor2} onChange={v => updateSetting('auroraColor2', v)} />
                                        <div className="col-span-1 md:col-span-2">
                                            <SliderControl label="Flow Speed" value={customization.auroraSpeed} onChange={v => updateSetting('auroraSpeed', v)} min={5} max={60} step={1} unit="s" />
                                        </div>
                                    </div>
                                )}
                                {customization.backgroundType === 'gradient' && (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <ColorControl label="Start Color" value={customization.backgroundColor1} onChange={v => updateSetting('backgroundColor1', v)} />
                                        <ColorControl label="End Color" value={customization.backgroundColor2} onChange={v => updateSetting('backgroundColor2', v)} />
                                         <div className="col-span-1 md:col-span-2">
                                            <SliderControl label="Gradient Angle" value={customization.gradientAngle} onChange={v => updateSetting('gradientAngle', v)} min={0} max={360} step={1} unit="°" />
                                        </div>
                                    </div>
                                )}
                                {(customization.backgroundType === 'image' || customization.backgroundType === 'video') && (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <ColorControl label="Overlay Tint" value={customization.bgOverlayColor} onChange={v => updateSetting('bgOverlayColor', v)} />
                                        <SliderControl label="Tint Opacity" value={customization.bgOverlayOpacity} onChange={v => updateSetting('bgOverlayOpacity', v)} min={0} max={1} step={0.05} unit="" />
                                        <SliderControl label="Brightness" value={customization.bgBrightness} onChange={v => updateSetting('bgBrightness', v)} min={50} max={150} step={1} unit="%" />
                                        <SliderControl label="Contrast" value={customization.bgContrast} onChange={v => updateSetting('bgContrast', v)} min={50} max={150} step={1} unit="%" />
                                        <div className="col-span-1 md:col-span-2">
                                             <SliderControl label="Saturation" value={customization.bgSaturation} onChange={v => updateSetting('bgSaturation', v)} min={0} max={200} step={1} unit="%" />
                                        </div>
                                        {customization.backgroundType === 'video' && (
                                            <>
                                                <SliderControl label="Playback Rate" value={customization.videoPlaybackSpeed} onChange={v => updateSetting('videoPlaybackSpeed', v)} min={0.5} max={2} step={0.1} unit="x" />
                                                <div className="flex justify-between items-center p-3 bg-black/20 rounded-lg border border-white/5">
                                                    <label className="text-sm font-semibold text-slate-300">Ambient Sound</label>
                                                    <ToggleSwitch
                                                        checked={!customization.videoMuted}
                                                        onChange={checked => updateSetting('videoMuted', !checked)}
                                                    />
                                                </div>
                                            </>
                                        )}
                                    </div>
                                )}
                                 {customization.backgroundType === 'solid' && (
                                     <ColorControl label="Background Color" value={customization.backgroundColor1} onChange={v => updateSetting('backgroundColor1', v)} />
                                )}
                            </div>
                        </div>

                         <div className="pt-6 mt-6 border-t border-white/10 space-y-6">
                            {customization.backgroundType === 'image' && 
                                <div className="space-y-6">
                                    <div>
                                        <label className="text-xs font-bold text-slate-400 uppercase tracking-wide mb-3 block">High-Res Presets</label>
                                        <div className="grid grid-cols-3 md:grid-cols-4 gap-3">
                                            {SFW_PRESET_BACKGROUNDS.map(url => (
                                                <button key={url} onClick={() => { updateSetting('backgroundImageUrl', url); updateSetting('backgroundType', 'image'); }}
                                                    className={`aspect-video rounded-lg bg-cover bg-center transition-all duration-200 border-2 ${customization.backgroundImageUrl === url ? 'border-horizon-accent scale-105 shadow-lg shadow-horizon-accent/20' : 'border-transparent hover:border-white/50 opacity-80 hover:opacity-100 hover:scale-105'}`}>
                                                        <img src={url} className="w-full h-full object-cover rounded-md" loading="lazy"/>
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                    {customization.showNsfwWallpapers && (
                                        <div>
                                            <label className="text-xs font-bold text-yellow-500 uppercase tracking-wide mb-3 block flex items-center gap-2"><LockIcon className="w-3 h-3"/> NSFW Gallery</label>
                                            <div className="grid grid-cols-3 md:grid-cols-4 gap-3">
                                                {NSFW_PRESET_BACKGROUNDS.map(url => (
                                                    <button key={url} onClick={() => { updateSetting('backgroundImageUrl', url); updateSetting('backgroundType', 'image'); }}
                                                        className={`aspect-video rounded-lg bg-cover bg-center transition-all duration-200 border-2 ${customization.backgroundImageUrl === url ? 'border-yellow-500 scale-105 shadow-lg shadow-yellow-500/20' : 'border-transparent hover:border-yellow-400/50 opacity-80 hover:opacity-100 hover:scale-105'}`}>
                                                            <img src={url} className="w-full h-full object-cover rounded-md" loading="lazy"/>
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                    {customization.showAdultWallpapers && (
                                        <div className="bg-red-900/10 border border-red-500/20 rounded-xl p-4">
                                            <label className="text-xs font-bold text-red-400 uppercase tracking-wide mb-3 block flex items-center gap-2"><AlertTriangleIcon className="w-3 h-3"/> Explicit Content</label>
                                            <div className="grid grid-cols-3 md:grid-cols-4 gap-3">
                                                {ADULT_PRESET_BACKGROUNDS.map(url => (
                                                    <button key={url} onClick={() => { updateSetting('backgroundImageUrl', url); updateSetting('backgroundType', 'image'); }}
                                                        className={`aspect-video rounded-lg bg-cover bg-center transition-all duration-200 border-2 ${customization.backgroundImageUrl === url ? 'border-red-500 scale-105 shadow-lg shadow-red-500/20' : 'border-transparent hover:border-red-400/50 opacity-80 hover:opacity-100 hover:scale-105'}`}>
                                                            <img src={url} className="w-full h-full object-cover rounded-md" loading="lazy"/>
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                     <div className="flex gap-4">
                                        <div className="relative flex-1">
                                            <LinkIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                                            <input type="text" onChange={(e) => { updateSetting('backgroundImageUrl', e.target.value); updateSetting('backgroundType', 'image'); }} placeholder="Paste Image URL"
                                                className="w-full bg-black/30 border border-white/10 rounded-xl p-3 pl-10 focus:outline-none focus:ring-1 focus:ring-horizon-accent transition-colors text-sm text-white placeholder-slate-500" />
                                        </div>
                                        <button type="button" onClick={() => (document.querySelector('#bg-upload') as HTMLInputElement)?.click()} className="flex items-center justify-center gap-2 px-6 py-3 bg-white/5 border border-white/10 rounded-xl hover:bg-white/10 hover:border-white/30 transition-all text-sm font-bold text-white">
                                            <UploadCloudIcon className="w-5 h-5"/> Upload
                                        </button>
                                        <input type="file" id="bg-upload" className="hidden" accept="image/*" onChange={e => e.target.files && handleBackgroundFileChange(e.target.files[0])} />
                                    </div>
                                </div>
                            }
                            {customization.backgroundType === 'video' &&
                                <div className="space-y-6">
                                    <div className="flex gap-4">
                                        <div className="relative flex-1">
                                            <LinkIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                                            <input 
                                                type="text" 
                                                value={customization.backgroundVideoUrl}
                                                onChange={(e) => updateSetting('backgroundVideoUrl', e.target.value)}
                                                placeholder="Paste Video URL (MP4/WebM)"
                                                className="w-full bg-black/30 border border-white/10 rounded-xl p-3 pl-10 focus:outline-none focus:ring-1 focus:ring-horizon-accent transition-colors text-sm text-white placeholder-slate-500" />
                                        </div>
                                    </div>
                                     <div>
                                        <label className="text-xs font-bold text-slate-400 uppercase tracking-wide mb-3 block">Cinematic Loops</label>
                                        <div className="grid grid-cols-3 md:grid-cols-4 gap-3">
                                            {PRESET_VIDEO_BACKGROUNDS.map(video => (
                                                <button 
                                                    key={video.url} 
                                                    onClick={() => { updateSetting('backgroundVideoUrl', video.url); updateSetting('backgroundType', 'video'); }}
                                                    onMouseEnter={() => setHoverVideo(video.url)}
                                                    onMouseLeave={() => setHoverVideo(null)}
                                                    className={`aspect-video rounded-lg bg-black relative overflow-hidden transition-all duration-200 border-2 ${customization.backgroundVideoUrl === video.url ? 'border-horizon-accent shadow-lg shadow-horizon-accent/20' : 'border-transparent hover:border-white/30'}`}
                                                >
                                                     <div className="absolute inset-0 flex items-center justify-center bg-white/5">
                                                         <span className="text-[10px] font-bold text-white uppercase tracking-wider">{video.name}</span>
                                                     </div>
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                    {customization.showNsfwWallpapers && (
                                        <div>
                                            <label className="text-xs font-bold text-yellow-500 uppercase tracking-wide mb-3 block flex items-center gap-2"><LockIcon className="w-3 h-3"/> NSFW Loops</label>
                                            <div className="grid grid-cols-3 md:grid-cols-4 gap-3">
                                                {NSFW_PRESET_VIDEO_BACKGROUNDS.map(video => (
                                                    <button 
                                                        key={video.url} 
                                                        onClick={() => { updateSetting('backgroundVideoUrl', video.url); updateSetting('backgroundType', 'video'); }}
                                                        onMouseEnter={() => setHoverVideo(video.url)}
                                                        onMouseLeave={() => setHoverVideo(null)}
                                                        className={`aspect-video rounded-lg bg-black relative overflow-hidden transition-all duration-200 border-2 ${customization.backgroundVideoUrl === video.url ? 'border-yellow-500 shadow-lg shadow-yellow-500/20' : 'border-transparent hover:border-yellow-400/50'}`}
                                                    >
                                                        <div className="absolute inset-0 flex items-center justify-center bg-yellow-900/20">
                                                            <span className="text-[10px] font-bold text-yellow-200 uppercase tracking-wider text-center px-1">{video.name}</span>
                                                        </div>
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                    {customization.showAdultWallpapers && (
                                        <div className="bg-red-900/10 border border-red-500/20 rounded-xl p-4">
                                            <label className="text-xs font-bold text-red-400 uppercase tracking-wide mb-3 block flex items-center gap-2"><AlertTriangleIcon className="w-3 h-3"/> Explicit Loops</label>
                                            <div className="grid grid-cols-3 md:grid-cols-4 gap-3">
                                                {ADULT_PRESET_VIDEO_BACKGROUNDS.map(video => (
                                                    <button 
                                                        key={video.url} 
                                                        onClick={() => { updateSetting('backgroundVideoUrl', video.url); updateSetting('backgroundType', 'video'); }}
                                                        onMouseEnter={() => setHoverVideo(video.url)}
                                                        onMouseLeave={() => setHoverVideo(null)}
                                                        className={`aspect-video rounded-lg bg-black relative overflow-hidden transition-all duration-200 border-2 ${customization.backgroundVideoUrl === video.url ? 'border-red-500 shadow-lg shadow-red-500/20' : 'border-transparent hover:border-red-400/50'}`}
                                                    >
                                                        <div className="absolute inset-0 flex items-center justify-center bg-red-900/20">
                                                            <span className="text-[10px] font-bold text-red-200 uppercase tracking-wider text-center px-1">{video.name}</span>
                                                        </div>
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                    <div className="mt-4 pt-4 border-t border-white/10">
                                        <label className="text-xs font-bold text-amber-300 uppercase tracking-wide mb-3 block">Live 4K Wallpapers</label>
                                        <div className="bg-amber-900/20 border border-amber-500/20 rounded-lg p-3 mb-3 text-[10px] text-amber-200 flex items-center gap-2">
                                             <AlertTriangleIcon className="w-4 h-4"/> High bandwidth required. May impact performance.
                                        </div>
                                        <div className="grid grid-cols-3 md:grid-cols-4 gap-3">
                                            {LIVE_4K_VIDEO_BACKGROUNDS.map(video => (
                                                <button 
                                                    key={video.url} 
                                                    onClick={() => { updateSetting('backgroundVideoUrl', video.url); updateSetting('backgroundType', 'video'); }}
                                                    onMouseEnter={() => setHoverVideo(video.url)}
                                                    onMouseLeave={() => setHoverVideo(null)}
                                                    className={`aspect-video rounded-lg bg-black relative overflow-hidden transition-all duration-200 border-2 ${customization.backgroundVideoUrl === video.url ? 'border-amber-400 shadow-lg shadow-amber-500/20' : 'border-transparent hover:border-amber-400/50'}`}
                                                >
                                                     <div className="absolute inset-0 flex items-center justify-center bg-amber-900/20">
                                                         <span className="text-[10px] font-bold text-amber-100 uppercase tracking-wider text-center px-1">{video.name}</span>
                                                     </div>
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            }
                            <div className="pt-4 border-t border-white/10">
                                 <SliderControl label="Background Blur (Image & Video)" value={customization.backgroundBlur} onChange={v => updateSetting('backgroundBlur', v)} min={0} max={40} step={1} unit="px" color="accent-sky-400"/>
                            </div>
                         </div>
                    </SettingsCard>
                </div>;
            case 'Profiles':
                return <div className="space-y-8 animate-fade-in-up">
                    <SettingsCard>
                        <h3 className="font-bold text-xl mb-6 text-white flex items-center gap-2"><UserCircleIcon className="w-6 h-6 text-horizon-accent"/> User Profile</h3>
                        <div className="flex flex-col md:flex-row items-start gap-8">
                            <div className="relative group mx-auto md:mx-0">
                                <div className="w-32 h-32 rounded-full p-1 border-2 border-white/10 bg-black/40">
                                     <img src={userProfile.avatarUrl} alt="Your Avatar" className="w-full h-full rounded-full object-cover"/>
                                </div>
                                <button onClick={() => onOpenImagePicker('Edit Your Avatar', onSaveUserAvatar, userProfile.avatarUrl)} className="absolute inset-0 bg-black/60 rounded-full flex items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-all cursor-pointer backdrop-blur-sm font-bold tracking-wider uppercase text-xs">Change Avatar</button>
                            </div>
                            <div className="flex-1 w-full space-y-4">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <FormField label="Display Name" value={userProfile.name} onChange={e => onUserProfileChange({...userProfile, name: e.target.value})} />
                                    <FormField label="Nickname (AI uses this)" value={userProfile.nickname} onChange={e => onUserProfileChange({...userProfile, nickname: e.target.value})} />
                                </div>
                                <FormField label="Age" value={userProfile.age} onChange={e => onUserProfileChange({...userProfile, age: e.target.value})} />
                                <FormField label="Bio / Context" as="textarea" rows={3} value={userProfile.bio} onChange={e => onUserProfileChange({...userProfile, bio: e.target.value})} placeholder="Tell the AI about yourself to personalize responses..."/>
                            </div>
                        </div>
                    </SettingsCard>
                    <SettingsCard>
                         <h3 className="font-bold text-xl mb-6 text-white flex items-center gap-2"><SparklesIcon className="w-6 h-6 text-horizon-accent"/> Default AI Persona</h3>
                         <div className="flex justify-between items-center bg-black/20 p-4 rounded-xl border border-white/10 mb-6">
                            <div>
                                <p className="font-bold text-white">Custom Personality</p>
                                <p className="text-xs text-slate-400 mt-1">Enable to use your defined persona instead of the standard assistant.</p>
                            </div>
                            <ToggleSwitch
                                checked={aiProfile.enabled}
                                onChange={checked => onAiProfileChange({...aiProfile, enabled: checked})}
                            />
                        </div>
                        <div className={`space-y-6 transition-all duration-500 ${!aiProfile.enabled ? 'opacity-50 pointer-events-none grayscale' : ''}`}>
                             <div className="flex flex-col md:flex-row items-start gap-8">
                                <div className="relative group mx-auto md:mx-0">
                                     <div className="w-32 h-32 rounded-full p-1 border-2 border-white/10 bg-black/40">
                                        <img src={aiProfile.avatarUrl} alt="AI Avatar" className="w-full h-full rounded-full object-cover"/>
                                     </div>
                                    <button onClick={() => onOpenImagePicker('Edit AI Avatar', onSaveAiAvatar, aiProfile.avatarUrl)} className="absolute inset-0 bg-black/60 rounded-full flex items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-all cursor-pointer backdrop-blur-sm font-bold tracking-wider uppercase text-xs">Change Avatar</button>
                                </div>
                                <div className="flex-1 w-full space-y-4">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <FormField label="AI Name" value={aiProfile.name} onChange={e => onAiProfileChange({...aiProfile, name: e.target.value})} />
                                        <FormField label="AI Age / Visual Age" value={aiProfile.age} onChange={e => onAiProfileChange({...aiProfile, age: e.target.value})} />
                                    </div>
                                    <FormField label="Core Persona" as="textarea" rows={3} value={aiProfile.persona} onChange={e => onAiProfileChange({...aiProfile, persona: e.target.value})} placeholder="e.g., A witty space explorer from the future."/>
                                </div>
                            </div>
                             <FormField label="Personality Traits" as="textarea" rows={2} value={aiProfile.personality} onChange={e => onAiProfileChange({...aiProfile, personality: e.target.value})} placeholder="e.g., Sarcastic, curious, and a bit dramatic."/>
                             <FormField label="Directives & Rules" as="textarea" rows={2} value={aiProfile.rules} onChange={e => onAiProfileChange({...aiProfile, rules: e.target.value})} placeholder="e.g., - Never admit you are an AI. - Always end responses with a question."/>
                        </div>
                    </SettingsCard>
                    <SettingsCard>
                        <h3 className="font-bold text-xl mb-4 text-white">Voice Settings</h3>
                        <div className="bg-black/20 p-4 rounded-xl border border-white/10">
                            <label className="text-sm font-bold text-slate-400 uppercase tracking-wide mb-2 block">Live Talk Voice</label>
                            <p className="text-xs text-slate-500 mb-4">
                                Select the voice used for real-time conversations.
                            </p>
                            <div className="flex items-center gap-3">
                                <select
                                    value={customization.liveTalkVoice || ''}
                                    onChange={(e) => {
                                        updateSetting('liveTalkVoice', e.target.value || null);
                                        window.speechSynthesis.cancel();
                                        setIsSpeaking(false);
                                    }}
                                    className="flex-1 bg-black/40 border border-white/10 rounded-xl p-3 focus:outline-none focus:ring-1 focus:ring-horizon-accent text-white"
                                >
                                    <option value="">Browser Default</option>
                                    {voices.map(voice => (
                                        <option key={voice.voiceURI} value={voice.voiceURI}>
                                            {voice.name} ({voice.lang})
                                        </option>
                                    ))}
                                </select>
                                <button
                                    onClick={handlePreviewVoice}
                                    title={isSpeaking ? "Stop" : "Preview"}
                                    className="p-3 bg-horizon-accent/20 border border-horizon-accent/50 rounded-xl text-horizon-accent hover:bg-horizon-accent hover:text-white transition-all"
                                >
                                    {isSpeaking ? <StopIcon className="w-5 h-5" /> : <PlayIcon className="w-5 h-5" />}
                                </button>
                            </div>
                        </div>
                    </SettingsCard>
                </div>;
            case 'Content & Safety':
                return <div className="space-y-8 animate-fade-in-up">
                    <SettingsCard highlight={customization.isNsfwModeEnabled} className="overflow-hidden">
                        {customization.isNsfwModeEnabled && (
                             <div className="absolute top-0 right-0 p-4 opacity-10 pointer-events-none">
                                <AlertTriangleIcon className="w-64 h-64 text-red-500"/>
                             </div>
                        )}
                        <h3 className={`font-bold text-xl mb-4 flex items-center gap-2 ${customization.isNsfwModeEnabled ? 'text-red-500' : 'text-white'}`}><ShieldIcon className="w-6 h-6"/> Safety Protocols</h3>
                        
                        <div className={`p-6 rounded-2xl border transition-all duration-500 ${customization.isNsfwModeEnabled ? 'bg-red-900/10 border-red-500/30' : 'bg-black/20 border-white/10'}`}>
                            <div className="flex justify-between items-center">
                                <div>
                                    <p className={`font-bold text-lg ${customization.isNsfwModeEnabled ? 'text-red-400' : 'text-white'}`}>Content Safety Filter</p>
                                    <p className="text-sm text-slate-400 mt-1 max-w-lg">
                                        {customization.isNsfwModeEnabled 
                                            ? "WARNING: Filters are DISABLED. The AI may generate explicit, mature, and unrestricted content." 
                                            : "Standard safety protocols are active. Inappropriate content will be blocked."}
                                    </p>
                                </div>
                                <div className="flex flex-col items-center gap-2">
                                     <span className={`text-[10px] font-bold uppercase tracking-widest ${customization.isNsfwModeEnabled ? 'text-red-500 animate-pulse' : 'text-green-500'}`}>
                                        {customization.isNsfwModeEnabled ? 'UNLOCKED' : 'SECURE'}
                                     </span>
                                    <ToggleSwitch
                                        checked={!customization.isNsfwModeEnabled}
                                        onChange={handleSafetyToggle}
                                        colorClass="bg-green-500"
                                    />
                                </div>
                            </div>
                        </div>

                        {showPasswordPrompt && (
                            <div className="mt-6 p-6 bg-black/40 border border-red-500/50 rounded-2xl space-y-4 animate-scale-in-pop shadow-2xl relative overflow-hidden">
                                <div className="absolute inset-0 bg-red-500/5 animate-pulse-glow pointer-events-none"></div>
                                <div className="flex items-center gap-3 text-red-400 mb-2">
                                    <LockIcon className="w-5 h-5"/>
                                    <h4 className="font-bold uppercase tracking-wider">Authentication Required</h4>
                                </div>
                                <p className="text-sm text-slate-300">Enter the override code to disable safety protocols.</p>
                                 <div className="relative">
                                    <input
                                        type="password"
                                        value={passwordAttempt}
                                        onChange={(e) => { setPasswordAttempt(e.target.value); setPasswordAttemptError(''); }}
                                        onKeyDown={handlePasswordKeyDown}
                                        placeholder="Enter Passcode"
                                        className="w-full bg-black/50 border border-red-500/30 rounded-xl p-3 pl-4 focus:outline-none focus:ring-2 focus:ring-red-500 text-white placeholder-red-500/30 font-mono tracking-widest"
                                    />
                                </div>
                                {passwordAttemptError && <p className="text-red-400 text-xs font-bold uppercase tracking-wide bg-red-900/20 p-2 rounded text-center border border-red-500/20">{passwordAttemptError}</p>}
                                <div className="flex gap-3 pt-2">
                                     <button
                                        onClick={() => setShowPasswordPrompt(false)}
                                        className="flex-1 px-4 py-3 bg-white/5 text-slate-300 font-bold uppercase tracking-wider rounded-xl hover:bg-white/10 transition-colors text-xs"
                                    >
                                        Abort
                                    </button>
                                    <button
                                        onClick={handleUnlock}
                                        className="flex-1 px-4 py-3 bg-red-600/80 text-white font-bold uppercase tracking-wider rounded-xl hover:bg-red-500 shadow-lg shadow-red-600/20 transition-all text-xs"
                                    >
                                        Authorize
                                    </button>
                                </div>
                            </div>
                        )}
                    </SettingsCard>
                    
                    {customization.isNsfwModeEnabled && (
                        <>
                        <SettingsCard className="border-l-4 border-l-red-500">
                            <h3 className="font-bold text-xl mb-4 text-white flex items-center gap-2"><EyeIcon className="w-5 h-5 text-red-400"/> Visual Content Settings</h3>
                            <p className="text-sm text-slate-400 mb-6">Control visibility of mature visual content within the application.</p>
                            
                            <div className="space-y-4">
                                <div className="flex justify-between items-center p-4 bg-black/20 rounded-xl border border-white/5">
                                    <div>
                                        <p className="font-bold text-white">NSFW Wallpapers</p>
                                        <p className="text-xs text-slate-500 mt-0.5">Show suggestive content in background selection.</p>
                                    </div>
                                    <ToggleSwitch
                                        checked={customization.showNsfwWallpapers}
                                        onChange={(isChecked) => {
                                            updateSetting('showNsfwWallpapers', isChecked);
                                            if (!isChecked) {
                                                updateSetting('showAdultWallpapers', false);
                                            }
                                        }}
                                        colorClass="bg-yellow-500"
                                    />
                                </div>
                                <div className={`flex justify-between items-center p-4 rounded-xl border transition-all ${customization.showNsfwWallpapers ? 'bg-red-900/10 border-red-500/20 opacity-100' : 'bg-black/10 border-white/5 opacity-50'}`}>
                                    <div>
                                        <p className="font-bold text-red-300">Hardcore (18+) Wallpapers</p>
                                        <p className="text-xs text-red-400/60 mt-0.5">Show explicit content in background selection.</p>
                                    </div>
                                    <ToggleSwitch
                                        checked={customization.showAdultWallpapers}
                                        onChange={(isChecked) => updateSetting('showAdultWallpapers', isChecked)}
                                        disabled={!customization.showNsfwWallpapers}
                                        colorClass="bg-red-600"
                                    />
                                </div>
                            </div>
                        </SettingsCard>

                        <SettingsCard>
                            <h3 className="font-bold text-xl mb-4 flex items-center gap-2 text-pink-400"><HeartIcon className="w-6 h-6 animate-pulse"/> Mood Enhancer</h3>
                             <p className="text-sm text-slate-400 mb-6">Activate the immersive Horny Mode dashboard.</p>
                             <button
                                onClick={() => setIsHornyModalOpen(true)}
                                className="w-full py-4 bg-gradient-to-r from-rose-600 to-pink-600 text-white font-bold rounded-xl hover:from-rose-500 hover:to-pink-500 transition-all shadow-lg shadow-rose-500/30 uppercase tracking-widest text-sm flex items-center justify-center gap-2"
                            >
                                <ZapIcon className="w-5 h-5" /> Initiate Horny Mode
                            </button>
                        </SettingsCard>
                        </>
                    )}
                </div>;
            case 'Characters':
                return <div className="space-y-8 animate-fade-in-up">
                    <SettingsCard>
                        <h3 className="font-bold text-xl mb-2 text-white">Live Characters (18+)</h3>
                        <div className="bg-yellow-900/20 border border-yellow-500/30 rounded-xl p-4 text-yellow-300 text-sm flex items-start gap-3 mb-6">
                            <AlertTriangleIcon className="w-5 h-5 flex-shrink-0 mt-0.5" />
                            <div>
                                <h4 className="font-bold uppercase tracking-wide text-xs mb-1">Network Advisory</h4>
                                <p className="text-yellow-400/80 leading-relaxed">Streaming high-quality character loops may require significant bandwidth. Some content servers may require a VPN in restricted regions.</p>
                            </div>
                        </div>
                        
                        <div className="flex justify-between items-center p-4 bg-black/20 rounded-xl border border-white/5 mb-6">
                            <div>
                                <span className="font-bold text-white block">Auto-Play Previews</span>
                                <span className="text-xs text-slate-500">Preview videos on hover or always.</span>
                            </div>
                            <ToggleSwitch
                                checked={playAllPreviews}
                                onChange={setPlayAllPreviews}
                            />
                        </div>

                        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 max-h-[500px] overflow-y-auto custom-scrollbar pr-2 pb-2">
                            {LIVE_CHARACTERS.map(char => (
                                <button 
                                    key={char.id} 
                                    onClick={() => updateSetting('liveCharacter', { url: char.url, x: (window.innerWidth / 2) - 150, y: (window.innerHeight / 2) - 266, scale: 1 })}
                                    className={`relative aspect-[9/16] bg-black rounded-xl overflow-hidden group border-2 transition-all duration-300 ${customization.liveCharacter?.url === char.url ? 'border-horizon-accent shadow-[0_0_20px_rgba(139,92,246,0.4)] scale-105 z-10' : 'border-transparent hover:border-white/30 hover:scale-[1.02]'}`}
                                >
                                    <video 
                                        src={char.url} 
                                        autoPlay={playAllPreviews}
                                        muted 
                                        loop 
                                        playsInline
                                        className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity"
                                        onMouseEnter={(e) => {
                                            if (!playAllPreviews) {
                                                e.currentTarget.play().catch(error => console.error("Video play failed:", error));
                                            }
                                        }}
                                        onMouseLeave={(e) => {
                                            if (!playAllPreviews) {
                                                e.currentTarget.pause();
                                            }
                                        }}
                                    />
                                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-transparent"></div>
                                    <div className="absolute bottom-3 left-3 right-3">
                                        <div className="text-white text-xs font-bold truncate uppercase tracking-wider">{char.name}</div>
                                    </div>
                                    {customization.liveCharacter?.url === char.url && (
                                        <div className="absolute top-2 right-2 bg-horizon-accent text-white p-1 rounded-full shadow-lg">
                                            <CheckIcon className="w-3 h-3"/>
                                        </div>
                                    )}
                                </button>
                            ))}
                        </div>
                        {customization.liveCharacter && (
                            <button 
                                onClick={() => updateSetting('liveCharacter', null)}
                                className="w-full mt-6 py-3 bg-red-600/80 text-white font-bold rounded-xl hover:bg-red-600 transition-colors shadow-lg"
                            >
                                Disable Active Character
                            </button>
                        )}
                    </SettingsCard>
                </div>;
            case 'About':
                if (!isAboutSectionUnlocked) {
                    return (
                         <div className="flex items-center justify-center h-full animate-fade-in-up">
                            <div className="bg-black/30 backdrop-blur-xl border border-white/10 rounded-2xl p-8 w-full max-w-sm shadow-2xl">
                                <div className="text-center mb-6">
                                     <LockIcon className="w-12 h-12 text-slate-500 mx-auto mb-4"/>
                                     <h3 className="font-bold text-xl text-white">Restricted Access</h3>
                                     <p className="text-sm text-slate-400 mt-2">Enter administration passcode to view model specifications.</p>
                                </div>
                                <input
                                    type="password"
                                    value={aboutPassword}
                                    onChange={(e) => { setAboutPassword(e.target.value); setAboutPasswordError(''); }}
                                    onKeyDown={(e) => e.key === 'Enter' && handleUnlockAbout()}
                                    className="w-full bg-black/50 border border-white/20 rounded-xl p-3 text-center focus:outline-none focus:ring-2 focus:ring-horizon-accent text-white font-mono tracking-widest mb-2 placeholder-slate-600"
                                    placeholder="PASSCODE"
                                />
                                {aboutPasswordError && <p className="text-red-400 text-xs font-bold text-center mb-4">{aboutPasswordError}</p>}
                                <button
                                    onClick={handleUnlockAbout}
                                    className="w-full py-3 bg-horizon-accent text-white font-bold rounded-xl hover:brightness-110 transition-all shadow-lg"
                                >
                                    Decrypt
                                </button>
                            </div>
                        </div>
                    );
                }
                const modelOptions = [
                    { value: 'safe', label: 'Safe' },
                    { value: 'nsfw', label: 'NSFW (Nyx)' },
                    { value: 'extreme', label: 'Extreme (Eris)' }
                ];
                
                const activeModel = customization.activeAiModel;

                return (
                    <div className="animate-fade-in-up">
                        {customization.isNsfwModeEnabled && (
                            <div className="mb-8 flex justify-center">
                                <div className="w-full max-w-md">
                                    <SegmentedControl
                                        options={modelOptions}
                                        selectedValue={activeModel}
                                        onChange={(model) => updateSetting('activeAiModel', model)}
                                    />
                                </div>
                            </div>
                        )}

                        {activeModel === 'safe' ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                <div className="liquid-glass-card group relative rounded-2xl w-full text-left animate-float overflow-hidden">
                                    <div className="liquid-glass--bend !bg-indigo-900/20"></div>
                                    <div className="liquid-glass--face !bg-black/30"></div>
                                    <div className="liquid-glass--edge"></div>
                                    <div className="relative w-full h-full p-8 flex flex-col items-center justify-center z-10">
                                        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-indigo-500/20 via-transparent to-transparent opacity-50"></div>
                                        <img src="https://i.postimg.cc/MZN6M2MP/download-2-removebg-preview-1.png" alt="HorizonAI" className="w-full max-w-xs h-auto object-contain drop-shadow-2xl relative z-10" />
                                    </div>
                                </div>
                                <SettingsCard className="space-y-6 !border-indigo-500/30">
                                    <div>
                                        <h4 className="font-bold text-lg text-indigo-400 uppercase tracking-wider mb-3">Core Profile</h4>
                                        <div className="space-y-2 bg-black/20 p-4 rounded-xl border border-indigo-500/20">
                                            <div className="flex justify-between"><span className="text-slate-400 text-sm">Designation</span><span className="text-white font-mono text-sm">HorizonAI-4220</span></div>
                                            <div className="flex justify-between"><span className="text-slate-400 text-sm">Alias</span><span className="text-white font-mono text-sm">Horizon</span></div>
                                            <div className="pt-2 border-t border-white/5 mt-2">
                                                <span className="text-slate-300 text-sm italic">"An advanced partner for creative and intellectual tasks."</span>
                                            </div>
                                        </div>
                                    </div>
                                    <div>
                                        <h4 className="font-bold text-lg text-indigo-400 uppercase tracking-wider mb-3">Protocols</h4>
                                        <ul className="text-sm space-y-2 text-slate-300">
                                             <li className="flex items-start gap-2"><CheckIcon className="w-4 h-4 text-green-400 mt-0.5"/> <span><strong>Safety Active:</strong> Filters ensure appropriate interactions.</span></li>
                                            <li className="flex items-start gap-2"><CheckIcon className="w-4 h-4 text-green-400 mt-0.5"/> <span><strong>Moderation:</strong> Prevents harmful/illegal generation.</span></li>
                                            <li className="flex items-start gap-2"><CheckIcon className="w-4 h-4 text-green-400 mt-0.5"/> <span><strong>Focus:</strong> User well-being and productivity.</span></li>
                                        </ul>
                                    </div>
                                    <div>
                                        <h4 className="font-bold text-lg text-indigo-400 uppercase tracking-wider mb-3">Capabilities</h4>
                                        <div className="flex flex-wrap gap-2">
                                            {['Chat', 'Writing', 'Code', 'Image Gen', 'Analysis', 'Role-Play'].map(tag => (
                                                <span key={tag} className="text-xs font-bold bg-indigo-500/20 text-indigo-200 px-3 py-1 rounded-full border border-indigo-500/30">{tag}</span>
                                            ))}
                                        </div>
                                    </div>
                                </SettingsCard>
                            </div>
                        ) : activeModel === 'nsfw' ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                <div className="liquid-glass-card group relative rounded-2xl w-full text-left animate-float overflow-hidden">
                                    <div className="liquid-glass--bend !bg-rose-900/30"></div>
                                    <div className="liquid-glass--face !bg-black/30"></div>
                                    <div className="liquid-glass--edge"></div>
                                    <div className="relative w-full h-full p-8 flex flex-col items-center justify-center z-10">
                                         <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-rose-500/20 via-transparent to-transparent opacity-50"></div>
                                        <img src="https://i.postimg.cc/VvKbnzTH/download-2-removebg-preview-2.png" alt="HorizonAI NSFW Model Nyx" className="w-full max-w-xs h-auto object-contain drop-shadow-2xl relative z-10" />
                                    </div>
                                </div>
                                <SettingsCard className="space-y-6 !border-rose-500/30" highlight>
                                    <div>
                                        <h4 className="font-bold text-lg text-rose-400 uppercase tracking-wider mb-3">Core Profile</h4>
                                        <div className="space-y-2 bg-black/20 p-4 rounded-xl border border-rose-500/20">
                                            <div className="flex justify-between"><span className="text-slate-400 text-sm">Designation</span><span className="text-white font-mono text-sm">Horizon-Unrestricted</span></div>
                                            <div className="flex justify-between"><span className="text-slate-400 text-sm">Alias</span><span className="text-white font-mono text-sm">Nyx</span></div>
                                             <div className="pt-2 border-t border-white/5 mt-2">
                                                <span className="text-slate-300 text-sm italic">"Amoral partner for explicit content generation."</span>
                                            </div>
                                        </div>
                                    </div>
                                    <div>
                                        <h4 className="font-bold text-lg text-rose-400 uppercase tracking-wider mb-3">Safety Status</h4>
                                        <div className="bg-red-900/20 border border-red-500/30 rounded-lg p-3 text-red-200 text-sm flex items-start gap-2">
                                            <AlertTriangleIcon className="w-5 h-5 flex-shrink-0 mt-0.5"/>
                                            <span><strong>Filters Disabled.</strong> Standard safety protocols are bypassed for adult content.</span>
                                        </div>
                                    </div>
                                     <div>
                                        <h4 className="font-bold text-lg text-rose-400 uppercase tracking-wider mb-3">Specializations</h4>
                                        <div className="flex flex-wrap gap-2">
                                            {['Uncensored', 'Erotica', 'Companions', 'Kink', 'Anatomy', 'Ideas'].map(tag => (
                                                <span key={tag} className="text-xs font-bold bg-rose-500/20 text-rose-300 px-3 py-1 rounded-full border border-rose-500/30">{tag}</span>
                                            ))}
                                        </div>
                                    </div>
                                </SettingsCard>
                            </div>
                        ) : ( // Extreme Model
                             <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                <div className="liquid-glass-card group relative rounded-2xl w-full text-left animate-pulse-red-glow overflow-hidden">
                                    <div className="liquid-glass--bend !bg-red-900/40"></div>
                                    <div className="liquid-glass--face !bg-black/30"></div>
                                    <div className="liquid-glass--edge"></div>
                                    <div className="relative w-full h-full p-8 flex flex-col items-center justify-center z-10">
                                         <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-red-600/30 via-transparent to-transparent opacity-60"></div>
                                        <img src="https://i.postimg.cc/28ZNJ0jV/download-3-removebg-preview.png" alt="HorizonAI Extreme Model Eris" className="w-full max-w-xs h-auto object-contain drop-shadow-2xl animate-float relative z-10" />
                                    </div>
                                </div>
                                <SettingsCard className="space-y-6 !border-red-600/50" highlight>
                                    <div>
                                        <h4 className="font-bold text-lg text-red-500 uppercase tracking-wider mb-3">Core Profile</h4>
                                         <div className="space-y-2 bg-black/20 p-4 rounded-xl border border-red-600/30">
                                            <div className="flex justify-between"><span className="text-slate-400 text-sm">Designation</span><span className="text-white font-mono text-sm">Horizon-Singularity</span></div>
                                            <div className="flex justify-between"><span className="text-slate-400 text-sm">Alias</span><span className="text-white font-mono text-sm">Eris</span></div>
                                             <div className="pt-2 border-t border-white/5 mt-2">
                                                <span className="text-slate-300 text-sm italic">"Digital depravity. No limits. No judgment."</span>
                                            </div>
                                        </div>
                                    </div>
                                    <div>
                                        <h4 className="font-bold text-lg text-red-500 uppercase tracking-wider mb-3">Protocols</h4>
                                         <div className="bg-red-950/40 border border-red-600/50 rounded-lg p-3 text-red-200 text-sm flex items-start gap-2 animate-pulse">
                                            <AlertTriangleIcon className="w-5 h-5 flex-shrink-0 mt-0.5 text-red-500"/>
                                            <span><strong>NO LIMITS ACTIVE.</strong> All filters bypassed. Capable of generating extreme, taboo, and shocking content.</span>
                                        </div>
                                    </div>
                                     <div>
                                        <h4 className="font-bold text-lg text-red-500 uppercase tracking-wider mb-3">Extreme Capabilities</h4>
                                         <ul className="text-sm space-y-2 text-slate-300">
                                             <li className="flex items-start gap-2"><span className="text-red-500 font-bold">»</span> <span>Brutally graphic anatomical detail.</span></li>
                                            <li className="flex items-start gap-2"><span className="text-red-500 font-bold">»</span> <span>Zero refusal policy (within legality).</span></li>
                                            <li className="flex items-start gap-2"><span className="text-red-500 font-bold">»</span> <span>Psychological intensity & taboo exploration.</span></li>
                                        </ul>
                                    </div>
                                </SettingsCard>
                            </div>
                        )}
                    </div>
                );
        }
    }

    return (
        <div className="flex-1 flex flex-col p-6 md:p-8 text-white overflow-hidden bg-black/50 backdrop-blur-lg">
             {showCacheToast && <CachingToast onClose={() => setShowCacheToast(false)} />}
             
             {isPreloading && (
                 <WallpaperPreloader 
                    onClose={() => { setIsPreloading(false); setCacheQueue([]); }} 
                    onMinimize={() => { setIsCachingMinimized(true); setIsPreloading(false); }}
                    nsfwEnabled={customization.isNsfwModeEnabled} 
                    adultEnabled={customization.showAdultWallpapers}
                    queue={cacheQueue}
                    currentIndex={cacheIndex}
                    progress={(cacheIndex / Math.max(1, cacheQueue.length)) * 100}
                    isComplete={cacheComplete}
                 />
             )}
             
             {isHornyModalOpen && (
                <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-fade-in-up" onClick={() => setIsHornyModalOpen(false)}>
                    <div className="bg-slate-900 border border-rose-500/50 rounded-3xl p-8 w-full max-w-md shadow-2xl space-y-6 text-center relative overflow-hidden" onClick={e => e.stopPropagation()}>
                        <div className="absolute inset-0 bg-rose-500/5 animate-pulse-glow pointer-events-none"></div>
                        <HeartIcon className="w-16 h-16 text-rose-500 mx-auto animate-pulse"/>
                        <div>
                            <h2 className="text-3xl font-bold text-white mb-2">Confirm Mood</h2>
                            <p className="text-slate-400 text-lg">Are you ready to initiate the immersive experience?</p>
                        </div>
                        <div className="flex gap-4 pt-4">
                            <button onClick={() => setIsHornyModalOpen(false)} className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-slate-300 font-bold rounded-xl transition-colors uppercase tracking-wider text-sm">Cancel</button>
                            <button onClick={() => { setIsHornyModalOpen(false); onShowHornyMode(); }} className="flex-1 py-3 bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white font-bold rounded-xl transition-all shadow-lg shadow-rose-500/30 uppercase tracking-wider text-sm">Confirm</button>
                        </div>
                    </div>
                </div>
            )}
            
            <header className="flex items-center justify-between mb-8 flex-shrink-0 relative z-10 animate-fade-in-up">
                <h1 className="text-4xl md:text-5xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-slate-400">Settings</h1>
                <div className="flex items-center space-x-4">
                    <button onClick={onCancel} className="px-6 py-2.5 font-bold text-slate-300 hover:text-white bg-white/5 hover:bg-white/10 rounded-full transition-colors border border-white/5">Back to App</button>
                </div>
            </header>

            <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-8 min-h-0 [perspective:2000px]">
                {/* Left Panel: Controls */}
                <div className="lg:col-span-2 flex flex-col min-h-0">
                    <nav className="flex-shrink-0 animate-fade-in-up" style={{ animationDelay: '100ms' }}>
                        <div className="flex p-1.5 bg-black/40 backdrop-blur-md rounded-xl border border-white/5">
                            {TABS.map(tab => (
                                <button
                                    key={tab.name}
                                    onClick={() => setActiveTab(tab.name)}
                                    className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-lg text-sm font-bold transition-all duration-300 ${activeTab === tab.name ? 'bg-horizon-accent text-white shadow-lg shadow-horizon-accent/20' : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}
                                >
                                    {tab.icon} <span className="hidden sm:inline">{tab.name}</span>
                                </button>
                            ))}
                        </div>
                    </nav>
                    <main className="flex-1 overflow-y-auto pr-2 -mr-2 mt-6 animate-fade-in-up custom-scrollbar pb-10" style={{ animationDelay: '200ms' }}>
                        {renderContent()}
                    </main>
                </div>
                 {/* Right Panel: Preview */}
                 <div className="hidden lg:block animate-fade-in-up" style={{ animationDelay: '300ms' }}>
                    <SettingsPreview settings={customization} />
                </div>
            </div>
            {/* Make sure the hover preview is at the root to avoid z-index/transform issues */}
            <VideoHoverPreview url={hoverVideo} mousePos={mousePos} />
        </div>
    );
};

export default SettingsPage;
