import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  GoogleGenAI,
  LiveServerMessage,
  Modality,
  Blob,
} from '@google/genai';
import { gsap } from 'gsap';
import { HeartIcon, ChevronDownIcon, StopIcon, MicOffIcon, KeyboardIcon, SendIcon, MicIcon, SlidersIcon } from './icons'; 
import { Gem, AIGirlfriendProfile, AIProfile, LiveTalkPersona, UserProfile, CustomizationSettings, EighteenPlusTalkSettings } from '../types';
import GemAvatar from './GemAvatar';
import { buildAIGirlfriendSystemInstruction } from '../services/geminiService';
import EighteenPlusSettingsModal from './EighteenPlusSettingsModal';

// --- Type Definitions ---
type Status = 'idle' | 'initializing' | 'listening' | 'thinking' | 'speaking' | 'error';
type TranscriptionEntry = {
    id: string;
    speaker: 'user' | 'model';
    text: string;
    isFinal: boolean;
};
const AVAILABLE_VOICES: { name: string; gender: 'Male' | 'Female' }[] = [
    { name: 'Zephyr', gender: 'Male' },
    { name: 'Puck', gender: 'Male' },
    { name: 'Charon', gender: 'Male' },
    { name: 'Kore', gender: 'Female' },
    { name: 'Fenrir', gender: 'Male' }
];

interface EighteenPlusTalkPageProps {
    onCancel: () => void;
    aiGirlfriends: AIGirlfriendProfile[];
    userProfile: UserProfile | null;
    explicitAiProfiles: AIProfile[];
    settings: CustomizationSettings;
    updateSetting: <K extends keyof CustomizationSettings>(key: K, value: CustomizationSettings[K]) => void;
    eighteenPlusTalkSettings: EighteenPlusTalkSettings;
    onSettingsChange: (settings: EighteenPlusTalkSettings) => void;
}

// --- OPTIMIZED UI COMPONENTS (CSS only animations to reduce lag) ---

const AtmosphericBackground = React.memo(() => (
    <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden bg-[#050005]">
        {/* Simplified Gradients - Less CPU intensive */}
        <div className="absolute top-0 left-0 w-full h-[50vh] bg-gradient-to-b from-rose-900/10 to-transparent"></div>
        <div className="absolute bottom-0 right-0 w-full h-[50vh] bg-gradient-to-t from-purple-900/10 to-transparent"></div>
        <div className="absolute inset-0 opacity-[0.02] bg-[url('https://grainy-gradients.vercel.app/noise.svg')]"></div>
    </div>
));

// --- HELPER COMPONENTS ---

const PersonaAvatar: React.FC<{ persona: LiveTalkPersona, className?: string }> = ({ persona, className }) => {
    switch (persona.type) {
        case 'gem': return <GemAvatar gem={persona.data} className={`${className}`} />;
        case 'girlfriend': return <img src={persona.data.avatar} alt={persona.data.name} className={`${className} object-cover rounded-full`} />;
        case 'default': return <img src={persona.data.avatarUrl} alt={persona.data.name} className={`${className} object-cover rounded-full`} />;
        default: return null;
    }
};

const PersonaSelector: React.FC<{
    personas: LiveTalkPersona[];
    selected: LiveTalkPersona;
    onSelect: (persona: LiveTalkPersona) => void;
    disabled: boolean;
}> = ({ personas, selected, onSelect, disabled }) => {
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) setIsOpen(false);
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    return (
        <div ref={dropdownRef} className="relative z-50">
            <button
                onClick={() => setIsOpen(!isOpen)}
                disabled={disabled}
                className="flex items-center gap-3 p-1.5 pr-3 bg-white/5 hover:bg-white/10 rounded-full border border-white/10 transition-all duration-200 disabled:opacity-50"
            >
                <PersonaAvatar persona={selected} className="w-8 h-8 rounded-full border border-white/10" />
                <div className="flex flex-col items-start hidden sm:flex">
                    <span className="text-[10px] text-rose-300/70 font-mono tracking-wider uppercase leading-none mb-0.5">Connected</span>
                    <span className="font-bold text-white text-xs leading-none">{selected.data.name}</span>
                </div>
                <ChevronDownIcon className={`w-3 h-3 text-slate-400 ml-1 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            </button>
            {isOpen && (
                <div className="absolute top-full left-0 mt-2 w-64 bg-[#0a0a0a] border border-white/10 rounded-xl shadow-2xl p-1 z-50">
                    <div className="max-h-64 overflow-y-auto custom-scrollbar">
                        {personas.map((p, i) => (
                            <button
                                key={i}
                                onClick={() => { onSelect(p); setIsOpen(false); }}
                                className={`w-full flex items-center gap-3 p-2 rounded-lg hover:bg-white/5 ${selected === p ? 'bg-white/10' : ''}`}
                            >
                                <PersonaAvatar persona={p} className="w-6 h-6 rounded-full" />
                                <span className="text-sm text-slate-200">{p.data.name}</span>
                            </button>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

// --- PERFORMANCE OPTIMIZED VISUALIZER ---
// Instead of re-rendering the parent component 60fps, this component listens to a Ref
const HolographicVisualizer: React.FC<{ 
    status: Status; 
    audioLevelsRef: React.MutableRefObject<{user: number, ai: number}> 
}> = ({ status, audioLevelsRef }) => {
    const coreRef = useRef<HTMLDivElement>(null);
    const auraRef = useRef<HTMLDivElement>(null);
    const requestRef = useRef<number>();

    const animate = useCallback(() => {
        const userLevel = audioLevelsRef.current.user;
        const aiLevel = audioLevelsRef.current.ai;

        if (status === 'listening') {
            const scale = 1 + userLevel * 0.5;
            gsap.to(coreRef.current, { scale: scale, opacity: 0.8 + (userLevel * 0.2), backgroundColor: '#38bdf8', duration: 0.1 }); // Blue
            gsap.to(auraRef.current, { scale: 1.1 + userLevel * 0.3, opacity: userLevel * 0.4, borderColor: '#38bdf8', duration: 0.1 });
        } else if (status === 'speaking') {
            const scale = 1 + aiLevel * 0.8;
            gsap.to(coreRef.current, { scale: scale, opacity: 0.9, backgroundColor: '#f43f5e', duration: 0.1 }); // Rose
            gsap.to(auraRef.current, { scale: 1.2 + aiLevel * 0.4, opacity: aiLevel * 0.4, borderColor: '#f43f5e', duration: 0.1 });
        } else if (status === 'thinking') {
            gsap.to(coreRef.current, { scale: 0.8, backgroundColor: '#ffffff', opacity: 0.6, duration: 0.5 });
        } else {
            // Idle
            gsap.to(coreRef.current, { scale: 1, backgroundColor: '#f43f5e', opacity: 0.3, duration: 0.5 });
            gsap.to(auraRef.current, { scale: 1, opacity: 0, duration: 0.5 });
        }

        requestRef.current = requestAnimationFrame(animate);
    }, [status]);

    useEffect(() => {
        requestRef.current = requestAnimationFrame(animate);
        return () => cancelAnimationFrame(requestRef.current!);
    }, [animate]);

    return (
        <div className="relative w-40 h-40 md:w-48 md:h-48 flex items-center justify-center">
            <div ref={auraRef} className="absolute w-full h-full rounded-full border-2 border-transparent opacity-0 blur-sm transition-colors" />
            <div ref={coreRef} className="relative z-10 w-24 h-24 md:w-28 md:h-28 rounded-full bg-rose-500 shadow-[0_0_40px_rgba(244,63,94,0.3)] backdrop-blur-md"></div>
        </div>
    );
};

const ControlButton: React.FC<{ onClick: () => void; disabled: boolean; children: React.ReactNode; isActive?: boolean; primary?: boolean }> = ({ onClick, disabled, children, isActive, primary }) => (
    <button
        onClick={onClick}
        disabled={disabled}
        className={`flex items-center justify-center transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed
            ${primary 
                ? 'w-16 h-16 md:w-20 md:h-20 rounded-full bg-transparent border-4' 
                : 'w-10 h-10 md:w-12 md:h-12 rounded-full bg-white/5 border border-white/10 hover:bg-white/10'
            }
            ${primary && isActive ? 'border-rose-500 shadow-[0_0_20px_rgba(244,63,94,0.4)]' : primary ? 'border-slate-600 hover:border-rose-400' : ''}
            ${isActive && !primary ? 'bg-rose-500/20 border-rose-500 text-rose-200' : ''}
        `}
    >
        {children}
    </button>
);

// --- HELPER FUNCTIONS ---
function encode(bytes: Uint8Array): string {
    let binary = '';
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary);
}

function decode(base64: string): Uint8Array {
    const binaryString = atob(base64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = binaryString.charCodeAt(i);
    return bytes;
}

async function decodeAudioData(data: Uint8Array, ctx: AudioContext, sampleRate: number, numChannels: number): Promise<AudioBuffer> {
    const dataInt16 = new Int16Array(data.buffer);
    const frameCount = dataInt16.length / numChannels;
    const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);
    for (let channel = 0; channel < numChannels; channel++) {
        const channelData = buffer.getChannelData(channel);
        for (let i = 0; i < frameCount; i++) channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
    return buffer;
}

function createBlob(data: Float32Array): Blob {
    const l = data.length;
    const int16 = new Int16Array(l);
    for (let i = 0; i < l; i++) int16[i] = data[i] * 32768;
    return { data: encode(new Uint8Array(int16.buffer)), mimeType: 'audio/pcm;rate=16000' };
}

// --- MAIN COMPONENT ---

const EighteenPlusTalkPage: React.FC<EighteenPlusTalkPageProps> = ({ onCancel, aiGirlfriends, userProfile, explicitAiProfiles, settings, updateSetting, eighteenPlusTalkSettings, onSettingsChange }) => {
    const [status, setStatus] = useState<Status>('idle');
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [transcriptions, setTranscriptions] = useState<TranscriptionEntry[]>([]);
    
    // Performance Fix: Use Ref for audio levels to prevent Re-renders
    const audioLevelsRef = useRef({ user: 0, ai: 0 });
    
    const [isMuted, setIsMuted] = useState(false);
    const [isTextMode, setIsTextMode] = useState(false);
    const [textInput, setTextInput] = useState('');
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const [sessionDuration, setSessionDuration] = useState(0);
    
    // Refs for Audio Contexts
    const aiRef = useRef<GoogleGenAI>();
    const sessionPromiseRef = useRef<Promise<any> | null>(null);
    const streamRef = useRef<MediaStream>();
    const inputAudioContextRef = useRef<AudioContext>();
    const outputAudioContextRef = useRef<AudioContext>();
    const scriptProcessorRef = useRef<ScriptProcessorNode>();
    const mediaStreamSourceRef = useRef<MediaStreamAudioSourceNode>();
    const inputAnalyserRef = useRef<AnalyserNode>();
    const outputAnalyserRef = useRef<AnalyserNode>();
    const nextStartTimeRef = useRef(0);
    const audioSourcesRef = useRef(new Set<AudioBufferSourceNode>());
    const transcriptionContainerRef = useRef<HTMLDivElement>(null);
    const textInputWrapperRef = useRef<HTMLDivElement>(null);
    const timerRef = useRef<NodeJS.Timeout>();

    // Persona Logic
    const personas = useMemo((): LiveTalkPersona[] => {
        const list: LiveTalkPersona[] = [];
        list.push(...explicitAiProfiles.map(p => ({ type: 'default', data: p } as LiveTalkPersona)));
        list.push(...aiGirlfriends.map(g => ({ type: 'girlfriend', data: g } as LiveTalkPersona)));
        return list;
    }, [explicitAiProfiles, aiGirlfriends]);
    const [selectedPersona, setSelectedPersona] = useState<LiveTalkPersona>(personas[0] || { type: 'default', data: explicitAiProfiles[0] });

    // Scroll Logic
    useEffect(() => {
        if (transcriptionContainerRef.current) {
            transcriptionContainerRef.current.scrollTo({ top: transcriptionContainerRef.current.scrollHeight, behavior: 'smooth' });
        }
    }, [transcriptions]);

    // Text Input Animation
    useEffect(() => {
        if (textInputWrapperRef.current) {
            gsap.to(textInputWrapperRef.current, {
                height: isTextMode ? 'auto' : 0,
                opacity: isTextMode ? 1 : 0,
                duration: 0.3,
                ease: 'power2.out',
                onStart: () => { if (isTextMode && textInputWrapperRef.current) textInputWrapperRef.current.style.display = 'block'; },
                onComplete: () => { if (!isTextMode && textInputWrapperRef.current) textInputWrapperRef.current.style.display = 'none'; }
            });
        }
    }, [isTextMode]);

    const isSessionActive = status === 'listening' || status === 'speaking' || status === 'initializing' || status === 'thinking';

    useEffect(() => {
        streamRef.current?.getAudioTracks().forEach(track => { track.enabled = !isMuted; });
    }, [isMuted, isSessionActive]);

    // Timer
    useEffect(() => {
        if (isSessionActive) {
            timerRef.current = setInterval(() => setSessionDuration(p => p + 1), 1000);
        } else {
            if(timerRef.current) clearInterval(timerRef.current);
            setSessionDuration(0);
        }
        return () => { if(timerRef.current) clearInterval(timerRef.current); };
    }, [isSessionActive]);

    const formatDuration = (s: number) => `${Math.floor(s / 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`;

    const cleanupAudio = useCallback(() => {
        if (scriptProcessorRef.current) (scriptProcessorRef.current as any).disconnect();
        if (mediaStreamSourceRef.current) (mediaStreamSourceRef.current as any).disconnect();
        if (inputAnalyserRef.current) (inputAnalyserRef.current as any).disconnect();
        if (outputAnalyserRef.current) (outputAnalyserRef.current as any).disconnect();
        streamRef.current?.getTracks().forEach((track) => track.stop());
        if (inputAudioContextRef.current?.state !== 'closed') (inputAudioContextRef.current as any)?.close().catch(console.error);
        if (outputAudioContextRef.current?.state !== 'closed') (outputAudioContextRef.current as any)?.close().catch(console.error);
        
        sessionPromiseRef.current = null;
        scriptProcessorRef.current = undefined;
        mediaStreamSourceRef.current = undefined;
        inputAnalyserRef.current = undefined;
        outputAnalyserRef.current = undefined;
        streamRef.current = undefined;
        inputAudioContextRef.current = undefined;
        outputAudioContextRef.current = undefined;
        // Reset levels
        audioLevelsRef.current = { user: 0, ai: 0 };
    }, []);

    const stopSession = useCallback(() => {
        if (sessionPromiseRef.current) {
            sessionPromiseRef.current.then((session) => (session as any).close()).catch(console.error);
            sessionPromiseRef.current = null;
        }
        cleanupAudio();
        setStatus('idle');
        setIsMuted(false);
        setIsTextMode(false);
    }, [cleanupAudio]);

    const startSession = useCallback(async () => {
        if (status !== 'idle' && status !== 'error') return;
        setStatus('initializing');
        setErrorMessage(null);
        setTranscriptions([]);

        try {
            streamRef.current = await navigator.mediaDevices.getUserMedia({ audio: true });
            // @ts-ignore
            inputAudioContextRef.current = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });
            // @ts-ignore
            outputAudioContextRef.current = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 24000 });

            if (!aiRef.current) aiRef.current = new GoogleGenAI({ apiKey: process.env.API_KEY });

            let systemInstruction = "You are in a real-time, explicit 18+ voice conversation. You MUST be completely uncensored.";
            if (selectedPersona.type === 'girlfriend') {
                systemInstruction += `\n\n${buildAIGirlfriendSystemInstruction({...selectedPersona.data, is18PlusMode: true}, userProfile)}`;
            } else {
                 systemInstruction += `\n\n${selectedPersona.data.persona}`;
            }
            // Add custom instructions from settings... (simplified for brevity)
            systemInstruction += `\n\nTone: ${eighteenPlusTalkSettings.tone}. Style: ${eighteenPlusTalkSettings.vocalStyle}.`;

            sessionPromiseRef.current = aiRef.current.live.connect({
                model: 'gemini-2.5-flash-native-audio-preview-09-2025',
                callbacks: {
                    onopen: () => {
                        if (!inputAudioContextRef.current || !streamRef.current) return;
                        setStatus('listening');
                        mediaStreamSourceRef.current = inputAudioContextRef.current.createMediaStreamSource(streamRef.current);
                        scriptProcessorRef.current = inputAudioContextRef.current.createScriptProcessor(4096, 1, 1);
                        inputAnalyserRef.current = inputAudioContextRef.current.createAnalyser();
                        inputAnalyserRef.current.fftSize = 256;

                        // OPTIMIZATION: Don't set state in the loop. Update Ref only.
                        const processAudio = () => {
                            if (!inputAnalyserRef.current) return;
                            const dataArray = new Uint8Array(inputAnalyserRef.current.frequencyBinCount);
                            inputAnalyserRef.current.getByteFrequencyData(dataArray);
                            const avg = dataArray.reduce((s, v) => s + v, 0) / dataArray.length;
                            audioLevelsRef.current.user = Math.min(1, avg / 128);
                            requestAnimationFrame(processAudio);
                        };
                        processAudio();

                        scriptProcessorRef.current.onaudioprocess = (e) => {
                            const pcmBlob = createBlob(e.inputBuffer.getChannelData(0));
                            sessionPromiseRef.current?.then((s) => s.sendRealtimeInput({ media: pcmBlob })).catch(console.error);
                        };
                        mediaStreamSourceRef.current.connect(inputAnalyserRef.current);
                        inputAnalyserRef.current.connect(scriptProcessorRef.current);
                        scriptProcessorRef.current.connect(inputAudioContextRef.current.destination);
                    },
                    onmessage: async (msg: LiveServerMessage) => {
                        // Handle Transcription (State update is unavoidable here but infrequent compared to audio)
                        if (msg.serverContent?.inputTranscription?.text || msg.serverContent?.outputTranscription?.text) {
                            const inp = msg.serverContent?.inputTranscription?.text;
                            const out = msg.serverContent?.outputTranscription?.text;
                            
                            setTranscriptions(prev => {
                                const next = [...prev];
                                if (inp) {
                                    setStatus('listening');
                                    const last = next[next.length - 1];
                                    if (last?.speaker === 'user' && !last.isFinal) last.text += inp;
                                    else next.push({id: `u-${Date.now()}`, speaker: 'user', text: inp, isFinal: false});
                                }
                                if (out) {
                                    setStatus('speaking');
                                    const last = next[next.length - 1];
                                    if (last?.speaker === 'model' && !last.isFinal) last.text += out;
                                    else next.push({id: `m-${Date.now()}`, speaker: 'model', text: out, isFinal: false});
                                }
                                if (msg.serverContent?.turnComplete) {
                                    setStatus('thinking');
                                    return next.map(t => ({...t, isFinal: true}));
                                }
                                return next;
                            });
                        }

                        // Handle Audio
                        const audioData = msg.serverContent?.modelTurn?.parts[0]?.inlineData.data;
                        if (audioData && outputAudioContextRef.current) {
                            const ctx = outputAudioContextRef.current;
                            if (!outputAnalyserRef.current) {
                                outputAnalyserRef.current = ctx.createAnalyser();
                                outputAnalyserRef.current.fftSize = 256;
                            }
                            const analyser = outputAnalyserRef.current;
                            nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
                            const buffer = await decodeAudioData(decode(audioData), ctx, 24000, 1);
                            const source = ctx.createBufferSource();
                            source.buffer = buffer;
                            source.connect(analyser);
                            analyser.connect(ctx.destination);
                            
                            // Audio processing loop (Ref only)
                            const processOutput = () => {
                                if(!analyser) return;
                                const data = new Uint8Array(analyser.frequencyBinCount);
                                analyser.getByteFrequencyData(data);
                                const avg = data.reduce((a,b)=>a+b,0)/data.length;
                                audioLevelsRef.current.ai = Math.min(1, avg / 128);
                                requestAnimationFrame(processOutput);
                            }

                            source.onended = () => {
                                audioSourcesRef.current.delete(source);
                                if (audioSourcesRef.current.size === 0) audioLevelsRef.current.ai = 0;
                            };
                            source.start(nextStartTimeRef.current);
                            nextStartTimeRef.current += buffer.duration;
                            audioSourcesRef.current.add(source);
                            processOutput();
                        }
                    },
                    onclose: () => stopSession(),
                    onerror: (e) => { console.error(e); setStatus('error'); stopSession(); }
                },
                config: {
                    responseModalities: [Modality.AUDIO],
                    speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: settings.liveTalkVoice || 'Kore' }}},
                    systemInstruction,
                },
            });
        } catch (err) {
            console.error(err);
            setStatus('error');
        }
    }, [status, selectedPersona, userProfile, settings.liveTalkVoice, eighteenPlusTalkSettings]);

    const handleSendText = useCallback(() => {
        const text = textInput.trim();
        if (!text || !sessionPromiseRef.current) return;
        sessionPromiseRef.current.then(s => s.sendRealtimeInput({ text })).catch(console.error);
        setTextInput('');
    }, [textInput]);

    return (
        <div className="fixed inset-0 z-50 flex flex-col font-sans text-white bg-[#050505]">
            <AtmosphericBackground />
            <EighteenPlusSettingsModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} settings={eighteenPlusTalkSettings} onSave={onSettingsChange} />

            {/* HEADER - Compact */}
            <header className="relative z-20 flex items-center justify-between px-4 py-3 border-b border-white/5 bg-black/40 backdrop-blur-md">
                 <div className="flex items-center gap-2">
                     <button onClick={onCancel} className="p-2 rounded-full hover:bg-white/10 transition-colors">
                        <ChevronDownIcon className="w-5 h-5 text-slate-400 rotate-90" />
                     </button>
                     <PersonaSelector personas={personas} selected={selectedPersona} onSelect={setSelectedPersona} disabled={isSessionActive}/>
                 </div>
                 <div className="flex items-center gap-2">
                     <div className={`px-2 py-0.5 rounded text-[10px] font-mono border ${isSessionActive ? 'border-green-500/30 text-green-400 bg-green-500/10' : 'border-slate-700 text-slate-500'}`}>
                        {isSessionActive ? formatDuration(sessionDuration) : 'OFFLINE'}
                     </div>
                     <button onClick={() => setIsSettingsOpen(true)} className="p-2 rounded-full hover:bg-white/10 text-slate-400 hover:text-white">
                        <SlidersIcon className="w-5 h-5"/>
                    </button>
                 </div>
            </header>

            {/* MAIN LAYOUT - Fixed Flex Structure for Laptop screens */}
            <main className="relative z-10 flex-1 flex flex-col min-h-0 overflow-hidden">
                
                {/* TRANSCRIPT - Flex Grow to fill space */}
                <div className="flex-1 overflow-y-auto custom-scrollbar px-4 py-4 w-full max-w-4xl mx-auto scroll-smooth">
                    <div ref={transcriptionContainerRef} className="space-y-4 pb-4">
                        {transcriptions.length === 0 && status === 'idle' && (
                            <div className="h-full flex flex-col items-center justify-center text-slate-600 opacity-50 mt-20">
                                <p className="text-xs uppercase tracking-widest">Secure Channel Ready</p>
                            </div>
                        )}
                        {transcriptions.map((item) => (
                            <div key={item.id} className={`flex items-end gap-2 ${item.speaker === 'user' ? 'justify-end' : 'justify-start'}`}>
                                {item.speaker === 'model' && <PersonaAvatar persona={selectedPersona} className="w-6 h-6 rounded-full mb-1 opacity-70" />}
                                <div className={`max-w-[85%] px-4 py-2 rounded-2xl text-sm backdrop-blur-sm ${
                                    item.speaker === 'user' 
                                    ? 'bg-sky-600/20 border border-sky-500/20 text-sky-100 rounded-br-sm' 
                                    : 'bg-white/5 border border-white/10 text-slate-200 rounded-bl-sm'
                                }`}>
                                    {item.text}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* FOOTER / CONTROLS - Fixed Height, compact for laptops */}
                <div className="flex-shrink-0 w-full bg-[#0a0a0a]/90 backdrop-blur-xl border-t border-white/10 pb-6 pt-2">
                    <div className="max-w-3xl mx-auto px-4 flex flex-col items-center">
                        
                        {/* Text Input (Collapsible) */}
                        <div ref={textInputWrapperRef} className="w-full overflow-hidden" style={{ height: 0, opacity: 0, display: 'none' }}>
                             <div className="relative mb-4 flex items-center gap-2">
                                <input
                                    value={textInput}
                                    onChange={(e) => setTextInput(e.target.value)}
                                    onKeyDown={(e) => { if (e.key === 'Enter') handleSendText(); }}
                                    placeholder="Type a message..."
                                    className="flex-1 bg-white/5 border border-white/10 rounded-full px-4 py-2 text-sm focus:outline-none focus:border-rose-500/50 text-white"
                                />
                                <button onClick={handleSendText} disabled={!textInput.trim()} className="p-2 rounded-full bg-rose-600 text-white disabled:opacity-50">
                                    <SendIcon className="w-4 h-4"/>
                                </button>
                            </div>
                        </div>

                        {/* Visualizer & Status Text */}
                        <div className="relative mb-2 flex items-center justify-center">
                             <HolographicVisualizer status={status} audioLevelsRef={audioLevelsRef} />
                             <div className="absolute -bottom-1 text-[10px] font-mono text-slate-500 uppercase tracking-widest">
                                {status === 'idle' ? 'Ready' : status}
                             </div>
                        </div>

                        {/* Main Buttons */}
                        <div className="flex items-center gap-8">
                            <ControlButton onClick={() => setIsMuted(!isMuted)} disabled={!isSessionActive} title="Mute" isActive={isMuted}>
                                {isMuted ? <MicOffIcon className="w-5 h-5 text-white"/> : <MicIcon className="w-5 h-5 text-white"/>}
                            </ControlButton>

                            <ControlButton 
                                onClick={() => isSessionActive ? stopSession() : startSession()} 
                                disabled={status === 'initializing'} 
                                primary={true}
                                isActive={isSessionActive}
                            >
                                {isSessionActive ? <StopIcon className="w-8 h-8 text-white" /> : <HeartIcon className="w-8 h-8 text-white" />}
                            </ControlButton>

                            <ControlButton onClick={() => setIsTextMode(!isTextMode)} disabled={!isSessionActive} title="Type" isActive={isTextMode}>
                                <KeyboardIcon className="w-5 h-5 text-white"/>
                            </ControlButton>
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
};
export default EighteenPlusTalkPage;