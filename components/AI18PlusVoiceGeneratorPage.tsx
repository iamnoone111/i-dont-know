
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { 
    ChevronLeftIcon, VolumeUpIcon, SparklesIcon, MicIcon, 
    UploadCloudIcon, FileTextIcon, PlayIcon, DownloadIcon, 
    StopIcon, RefreshCwIcon, Wand2Icon, XIcon, CheckIcon, LoaderIcon,
    ZapIcon
} from './icons';
import { 
    transcribeUserAudio, 
    enhanceTextForEroticVoice, 
    generateEroticSpeech,
    getSoundFxScript
} from '../services/geminiService';

interface AI18PlusVoiceGeneratorPageProps {
    onCancel: () => void;
}

const LANGUAGES = [
    'English', 'Roman Urdu', 'Urdu', 'Hindi', 'Spanish', 'French', 
    'German', 'Chinese (Mandarin)', 'Japanese', 'Russian', 'Portuguese', 
    'Italian', 'Korean', 'Arabic'
];

const TONES = ['Dirty', 'Horny', 'Sexy', 'Dominant', 'Submissive', 'Teasing', 'Angry', 'Loving', 'Whispering', 'Breathy'];
const SOUND_TYPES = ['Moan', 'Cry', 'Beg', 'Thrust', 'Lick', 'Suck', 'Breath', 'Whimper'];

const VOICES = [
    { id: 'Kore', name: 'Kore', gender: 'Female', style: 'Soothing & Calm' },
    { id: 'Puck', name: 'Puck', gender: 'Male', style: 'Energetic & Playful' },
    { id: 'Charon', name: 'Charon', gender: 'Male', style: 'Deep & Authoritative' },
    { id: 'Fenrir', name: 'Fenrir', gender: 'Male', style: 'Rough & Intense' },
    { id: 'Zephyr', name: 'Zephyr', gender: 'Female', style: 'Gentle & Soft' },
];

const STYLES = [
    { id: 'soft', label: 'Soft / ASMR' },
    { id: 'natural', label: 'Natural / Real' },
    { id: 'intense', label: 'Projected / Clear' },
];

// --- Audio Utility: PCM to WAV Converter ---
const writeString = (view: DataView, offset: number, string: string) => {
    for (let i = 0; i < string.length; i++) {
        view.setUint8(offset + i, string.charCodeAt(i));
    }
};

const pcmToWav = (base64PCM: string, sampleRate: number = 24000, numChannels: number = 1) => {
    const binaryString = atob(base64PCM);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
    }

    const wavHeader = new ArrayBuffer(44);
    const view = new DataView(wavHeader);

    // RIFF chunk descriptor
    writeString(view, 0, 'RIFF');
    view.setUint32(4, 36 + len, true); // ChunkSize
    writeString(view, 8, 'WAVE'); // Format

    // fmt sub-chunk
    writeString(view, 12, 'fmt ');
    view.setUint32(16, 16, true); // Subchunk1Size (16 for PCM)
    view.setUint16(20, 1, true); // AudioFormat (1 for PCM)
    view.setUint16(22, numChannels, true); // NumChannels
    view.setUint32(24, sampleRate, true); // SampleRate
    view.setUint32(28, sampleRate * numChannels * 2, true); // ByteRate
    view.setUint16(32, numChannels * 2, true); // BlockAlign
    view.setUint16(34, 16, true); // BitsPerSample

    // data sub-chunk
    writeString(view, 36, 'data');
    view.setUint32(40, len, true); // Subchunk2Size

    // Concatenate header and data
    const blob = new Blob([view, bytes], { type: 'audio/wav' });
    return blob;
};

const AI18PlusVoiceGeneratorPage: React.FC<AI18PlusVoiceGeneratorPageProps> = ({ onCancel }) => {
    // --- State ---
    const [activeTab, setActiveTab] = useState<'text' | 'record' | 'upload' | 'sfx'>('text');
    
    // Input State
    const [inputText, setInputText] = useState('');
    const [isRecording, setIsRecording] = useState(false);
    const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
    const [audioUrl, setAudioUrl] = useState<string | null>(null); // For user's recorded audio preview
    
    // SFX State
    const [selectedSoundType, setSelectedSoundType] = useState('Moan');
    const [soundDuration, setSoundDuration] = useState(1); // Multiplier 1-5
    
    // Config State
    const [intensity, setIntensity] = useState(3);
    const [selectedLanguage, setSelectedLanguage] = useState('English');
    const [selectedVoice, setSelectedVoice] = useState('Kore');
    const [selectedTone, setSelectedTone] = useState('Dirty');
    const [speakingStyle, setSpeakingStyle] = useState<'soft' | 'natural' | 'intense'>('soft');
    const [fixGrammar, setFixGrammar] = useState(true);

    // Processing State
    const [isProcessing, setIsProcessing] = useState(false);
    const [loadingStage, setLoadingStage] = useState(''); // 'transcribing', 'enhancing', 'synthesizing'
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    
    // Result State
    const [generatedText, setGeneratedText] = useState('');
    const [generatedAudioBlob, setGeneratedAudioBlob] = useState<Blob | null>(null);
    const [generatedAudioUrl, setGeneratedAudioUrl] = useState<string | null>(null);

    // Refs
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const audioChunksRef = useRef<Blob[]>([]);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Cleanup URLs on unmount
    useEffect(() => {
        return () => {
            if (generatedAudioUrl) URL.revokeObjectURL(generatedAudioUrl);
            if (audioUrl) URL.revokeObjectURL(audioUrl);
        };
    }, []);

    // --- Audio Recording Logic ---
    const startRecording = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const mediaRecorder = new MediaRecorder(stream);
            mediaRecorderRef.current = mediaRecorder;
            audioChunksRef.current = [];

            mediaRecorder.ondataavailable = (event) => {
                audioChunksRef.current.push(event.data);
            };

            mediaRecorder.onstop = () => {
                const blob = new Blob(audioChunksRef.current, { type: 'audio/wav' });
                setAudioBlob(blob);
                setAudioUrl(URL.createObjectURL(blob));
                stream.getTracks().forEach(track => track.stop());
            };

            mediaRecorder.start();
            setIsRecording(true);
        } catch (err) {
            console.error("Error accessing microphone:", err);
            alert("Could not access microphone.");
        }
    };

    const stopRecording = () => {
        if (mediaRecorderRef.current && isRecording) {
            mediaRecorderRef.current.stop();
            setIsRecording(false);
        }
    };

    // --- File Upload Logic ---
    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setAudioBlob(file);
            setAudioUrl(URL.createObjectURL(file));
        }
    };

    // --- Core Generation Logic ---
    const handleGenerate = async () => {
        if (activeTab !== 'sfx' && !inputText && !audioBlob) {
            alert("Please provide text, record audio, or upload a file.");
            return;
        }

        setIsProcessing(true);
        setGeneratedAudioBlob(null);
        if (generatedAudioUrl) URL.revokeObjectURL(generatedAudioUrl);
        setGeneratedAudioUrl(null);
        setGeneratedText('');
        setErrorMessage(null);

        try {
            let currentText = inputText;

            // 1. Transcription (if audio source)
            if ((activeTab === 'record' || activeTab === 'upload') && audioBlob) {
                setLoadingStage('Transcribing Audio...');
                const reader = new FileReader();
                const base64Promise = new Promise<string>((resolve) => {
                    reader.onloadend = () => {
                        const base64 = (reader.result as string).split(',')[1];
                        resolve(base64);
                    };
                });
                reader.readAsDataURL(audioBlob);
                const base64Audio = await base64Promise;
                currentText = await transcribeUserAudio(base64Audio);
                setInputText(currentText); 
            } else if (activeTab === 'sfx') {
                // Generate SFX Script locally
                currentText = getSoundFxScript(selectedSoundType, intensity, soundDuration);
            }

            if (!currentText.trim()) throw new Error("No text content found.");

            // 2. Text Enhancement (Skip for SFX as it's pre-formatted)
            let enhancedText = currentText;
            if (activeTab !== 'sfx') {
                setLoadingStage('Refining Text & Style...');
                enhancedText = await enhanceTextForEroticVoice(
                    currentText, 
                    intensity, 
                    selectedLanguage, 
                    fixGrammar, 
                    selectedTone
                );
            }
            
            setGeneratedText(enhancedText);

            // 3. Speech Synthesis
            setLoadingStage(`Synthesizing (${selectedVoice})...`);
            
            // Get raw PCM Base64 from Gemini
            const rawPcmBase64 = await generateEroticSpeech(enhancedText, selectedVoice, activeTab === 'sfx' ? 'Horny' : selectedTone, speakingStyle);
            
            // Convert Raw PCM to proper WAV Blob
            const wavBlob = pcmToWav(rawPcmBase64);
            
            // Create URL for playback
            const url = URL.createObjectURL(wavBlob);
            
            setGeneratedAudioBlob(wavBlob);
            setGeneratedAudioUrl(url);

        } catch (error: any) {
            console.error(error);
            setErrorMessage(error.message || "An unexpected error occurred during generation.");
        } finally {
            setIsProcessing(false);
            setLoadingStage('');
        }
    };

    // --- Helpers ---
    const handleDownloadAudio = () => {
        if (!generatedAudioUrl) return;
        const link = document.createElement("a");
        link.href = generatedAudioUrl;
        link.download = `voice_gen_${selectedVoice}_${Date.now()}.wav`;
        link.click();
    };

    const handleDownloadText = () => {
        if (!generatedText) return;
        const blob = new Blob([generatedText], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `voice_script_${Date.now()}.txt`;
        link.click();
    };

    // --- Render Components ---

    return (
        <div className="flex-1 flex flex-col bg-slate-950 text-white relative overflow-hidden font-sans">
             {/* Dynamic Background */}
             <div className="absolute inset-0 z-0 pointer-events-none">
                <div className="absolute top-[-10%] left-[-10%] w-[50vw] h-[50vw] bg-purple-900/20 rounded-full filter blur-[100px] animate-pulse"></div>
                <div className="absolute bottom-[-10%] right-[-10%] w-[50vw] h-[50vw] bg-rose-900/20 rounded-full filter blur-[100px] animate-pulse" style={{ animationDelay: '2s' }}></div>
                <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-[0.03]"></div>
            </div>

            <header className="flex-shrink-0 flex items-center justify-between p-6 border-b border-white/5 z-10 bg-slate-900/50 backdrop-blur-md">
                <div className="flex items-center gap-4">
                    <button onClick={onCancel} className="p-2 rounded-full hover:bg-white/10 text-slate-400 hover:text-white transition-colors">
                        <ChevronLeftIcon className="w-6 h-6" />
                    </button>
                    <div>
                        <h1 className="text-xl font-bold bg-gradient-to-r from-purple-400 to-rose-400 bg-clip-text text-transparent flex items-center gap-2">
                            <VolumeUpIcon className="w-6 h-6 text-purple-400" />
                            18+ Voice Studio
                        </h1>
                        <p className="text-xs text-slate-500 font-mono tracking-wide uppercase">Neural Text-to-Speech & Translation</p>
                    </div>
                </div>
            </header>

            <main className="flex-1 overflow-y-auto p-4 md:p-8 custom-scrollbar relative z-10">
                <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-8 h-full">
                    
                    {/* --- LEFT COLUMN: INPUT & CONTROLS --- */}
                    <div className="flex flex-col gap-6">
                        
                        {/* Input Source Tabs */}
                        <div className="bg-slate-900/80 border border-white/10 rounded-2xl p-1 flex">
                            <button onClick={() => setActiveTab('text')} className={`flex-1 py-3 rounded-xl text-xs font-bold uppercase transition-all flex items-center justify-center gap-2 ${activeTab === 'text' ? 'bg-purple-600 text-white shadow-lg' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}>
                                <FileTextIcon className="w-4 h-4"/> Text
                            </button>
                            <button onClick={() => setActiveTab('record')} className={`flex-1 py-3 rounded-xl text-xs font-bold uppercase transition-all flex items-center justify-center gap-2 ${activeTab === 'record' ? 'bg-purple-600 text-white shadow-lg' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}>
                                <MicIcon className="w-4 h-4"/> Record
                            </button>
                            <button onClick={() => setActiveTab('upload')} className={`flex-1 py-3 rounded-xl text-xs font-bold uppercase transition-all flex items-center justify-center gap-2 ${activeTab === 'upload' ? 'bg-purple-600 text-white shadow-lg' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}>
                                <UploadCloudIcon className="w-4 h-4"/> Upload
                            </button>
                            <button onClick={() => setActiveTab('sfx')} className={`flex-1 py-3 rounded-xl text-xs font-bold uppercase transition-all flex items-center justify-center gap-2 ${activeTab === 'sfx' ? 'bg-rose-600 text-white shadow-lg' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}>
                                <ZapIcon className="w-4 h-4"/> Sound FX
                            </button>
                        </div>

                        {/* Input Area */}
                        <div className="bg-slate-900/60 border border-white/10 rounded-2xl p-6 min-h-[200px] flex flex-col justify-center">
                            {activeTab === 'text' && (
                                <textarea
                                    value={inputText}
                                    onChange={(e) => setInputText(e.target.value)}
                                    placeholder="Type your dirty talk or message here..."
                                    className="w-full h-48 bg-transparent text-lg text-slate-200 placeholder-slate-600 resize-none focus:outline-none custom-scrollbar"
                                />
                            )}
                            
                            {activeTab === 'record' && (
                                <div className="flex flex-col items-center justify-center gap-6">
                                    <div className={`relative w-24 h-24 rounded-full flex items-center justify-center transition-all ${isRecording ? 'bg-red-500/20 animate-pulse' : 'bg-slate-800'}`}>
                                        <button 
                                            onClick={isRecording ? stopRecording : startRecording}
                                            className={`w-16 h-16 rounded-full flex items-center justify-center transition-transform hover:scale-110 shadow-xl ${isRecording ? 'bg-red-500' : 'bg-purple-600'}`}
                                        >
                                            {isRecording ? <StopIcon className="w-8 h-8 text-white"/> : <MicIcon className="w-8 h-8 text-white"/>}
                                        </button>
                                        {isRecording && <div className="absolute inset-0 rounded-full border-2 border-red-500 animate-ping"></div>}
                                    </div>
                                    <p className="text-slate-400 text-sm font-mono uppercase tracking-widest">{isRecording ? "Recording..." : "Tap to Record"}</p>
                                    {audioUrl && <audio src={audioUrl} controls className="w-full mt-4 h-8" />}
                                </div>
                            )}

                            {activeTab === 'upload' && (
                                <div className="flex flex-col items-center justify-center gap-4 h-48 border-2 border-dashed border-white/10 rounded-xl hover:border-purple-500/50 hover:bg-white/5 transition-all cursor-pointer relative" onClick={() => fileInputRef.current?.click()}>
                                    <UploadCloudIcon className="w-12 h-12 text-slate-600" />
                                    <div className="text-center">
                                        <p className="text-slate-300 font-bold">Click to Upload Audio</p>
                                        <p className="text-xs text-slate-500 mt-1">WAV, MP3, M4A</p>
                                    </div>
                                    <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept="audio/*" className="hidden" />
                                    {audioUrl && (
                                        <div className="absolute inset-0 bg-slate-900 flex flex-col items-center justify-center rounded-xl z-10" onClick={e => e.stopPropagation()}>
                                            <p className="text-green-400 font-bold mb-2 flex items-center gap-2"><CheckIcon className="w-4 h-4"/> File Loaded</p>
                                            <audio src={audioUrl} controls className="w-[90%] h-8" />
                                            <button onClick={() => { setAudioUrl(null); setAudioBlob(null); }} className="mt-4 text-xs text-red-400 hover:underline">Remove</button>
                                        </div>
                                    )}
                                </div>
                            )}
                            
                            {activeTab === 'sfx' && (
                                <div className="flex flex-col h-48">
                                    <label className="text-xs font-bold text-slate-500 uppercase block mb-3">Select Sound Type</label>
                                    <div className="grid grid-cols-4 gap-3 flex-1">
                                        {SOUND_TYPES.map(type => (
                                            <button
                                                key={type}
                                                onClick={() => setSelectedSoundType(type)}
                                                className={`flex items-center justify-center rounded-xl font-bold text-sm transition-all ${selectedSoundType === type ? 'bg-rose-600 text-white shadow-lg scale-105' : 'bg-black/40 text-slate-400 hover:bg-white/10 hover:text-white'}`}
                                            >
                                                {type}
                                            </button>
                                        ))}
                                    </div>
                                    <p className="text-center text-xs text-slate-500 mt-4">Generates pure audio without speech.</p>
                                </div>
                            )}
                        </div>

                        {/* Controls */}
                        <div className="bg-slate-900/60 border border-white/10 rounded-2xl p-6 space-y-6">
                            <div className="grid grid-cols-2 gap-6">
                                <div>
                                    <label className="text-xs font-bold text-slate-500 uppercase block mb-2">
                                        {activeTab === 'sfx' ? 'Sound Duration' : 'Target Language'}
                                    </label>
                                    {activeTab === 'sfx' ? (
                                        <div className="flex w-full bg-black/30 rounded-lg p-1">
                                            {[1, 2, 3, 4, 5].map(d => (
                                                <button key={d} onClick={() => setSoundDuration(d)} className={`flex-1 py-2 text-xs font-bold rounded-md transition-colors ${soundDuration === d ? 'bg-rose-600 text-white' : 'text-slate-400 hover:text-white'}`}>{d}x</button>
                                            ))}
                                        </div>
                                    ) : (
                                        <select value={selectedLanguage} onChange={(e) => setSelectedLanguage(e.target.value)} className="w-full bg-black/40 border border-white/10 rounded-lg p-3 text-sm text-slate-200 focus:outline-none focus:border-purple-500">
                                            {LANGUAGES.map(l => <option key={l} value={l}>{l}</option>)}
                                        </select>
                                    )}
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-slate-500 uppercase block mb-2">Neural Voice</label>
                                    <div className="relative">
                                        <select 
                                            value={selectedVoice} 
                                            onChange={(e) => setSelectedVoice(e.target.value)} 
                                            className="w-full bg-black/40 border border-white/10 rounded-lg p-3 text-sm text-slate-200 focus:outline-none focus:border-purple-500 appearance-none"
                                        >
                                            {VOICES.map(v => (
                                                <option key={v.id} value={v.id}>{v.name} ({v.gender}) - {v.style}</option>
                                            ))}
                                        </select>
                                        <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">▼</div>
                                    </div>
                                </div>
                            </div>
                            
                            <div>
                                <label className="text-xs font-bold text-slate-500 uppercase block mb-2">Vocal Projection</label>
                                <div className="flex w-full bg-black/30 rounded-lg p-1">
                                    {STYLES.map(s => (
                                        <button
                                            key={s.id}
                                            onClick={() => setSpeakingStyle(s.id as any)}
                                            className={`flex-1 py-2 text-xs font-bold uppercase rounded-md transition-colors ${speakingStyle === s.id ? 'bg-purple-600 text-white shadow-md' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}
                                        >
                                            {s.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {activeTab !== 'sfx' && (
                                <div>
                                    <div className="flex justify-between items-center mb-2">
                                        <label className="text-xs font-bold text-slate-500 uppercase">Tone & Style</label>
                                        <div className="flex items-center gap-2">
                                            <label className="text-[10px] text-slate-400 uppercase font-bold cursor-pointer">Auto-Fix Grammar</label>
                                            <input type="checkbox" checked={fixGrammar} onChange={e => setFixGrammar(e.target.checked)} className="accent-purple-500" />
                                        </div>
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        {TONES.map(tone => (
                                            <button 
                                                key={tone} 
                                                onClick={() => setSelectedTone(tone)}
                                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors border ${selectedTone === tone ? 'bg-rose-500/20 border-rose-500 text-rose-300' : 'bg-black/40 border-white/5 text-slate-400 hover:border-white/20'}`}
                                            >
                                                {tone}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <div>
                                <div className="flex justify-between mb-2">
                                    <label className="text-xs font-bold text-slate-500 uppercase">Explicit Intensity</label>
                                    <span className="text-xs font-mono text-purple-400">{intensity}/5</span>
                                </div>
                                <input type="range" min="1" max="5" value={intensity} onChange={e => setIntensity(parseInt(e.target.value))} className="w-full h-2 bg-black/40 rounded-lg appearance-none cursor-pointer accent-purple-500" />
                                <div className="flex justify-between text-[10px] text-slate-600 mt-1 px-1">
                                    <span>Teasing</span>
                                    <span>Suggestive</span>
                                    <span>Dirty</span>
                                    <span>Graphic</span>
                                    <span>Extreme</span>
                                </div>
                            </div>

                            <button 
                                onClick={handleGenerate} 
                                disabled={isProcessing}
                                className={`w-full py-4 bg-gradient-to-r ${activeTab === 'sfx' ? 'from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500' : 'from-purple-600 to-rose-600 hover:from-purple-500 hover:to-rose-500'} text-white font-bold rounded-xl shadow-lg shadow-purple-500/20 transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-3`}
                            >
                                {isProcessing ? (
                                    <><LoaderIcon className="w-5 h-5 animate-spin"/> {loadingStage}</>
                                ) : (
                                    <><SparklesIcon className="w-5 h-5"/> {activeTab === 'sfx' ? 'Generate Sound FX' : 'Generate Voice'}</>
                                )}
                            </button>
                            {errorMessage && (
                                <div className="p-3 bg-red-900/30 border border-red-500/30 rounded-lg text-red-200 text-xs text-center animate-pulse">
                                    {errorMessage}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* --- RIGHT COLUMN: RESULTS --- */}
                    <div className="flex flex-col gap-6 h-full min-h-[400px]">
                        <div className="bg-slate-900/60 border border-white/10 rounded-2xl p-6 flex flex-col h-full relative overflow-hidden group">
                             {!generatedText && !isProcessing && (
                                <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-600 opacity-50 pointer-events-none">
                                    <Wand2Icon className="w-16 h-16 mb-4"/>
                                    <p className="text-sm font-medium uppercase tracking-widest">Waiting for Input</p>
                                </div>
                             )}

                             {/* Generated Audio Player */}
                             {generatedAudioUrl && (
                                <div className="bg-black/40 border border-purple-500/30 rounded-xl p-4 mb-6 animate-fade-in-up flex flex-col gap-3">
                                    <div className="flex justify-between items-center">
                                        <h3 className="text-sm font-bold text-purple-300 uppercase tracking-wide">Generated Audio</h3>
                                        <button onClick={handleDownloadAudio} className="text-xs flex items-center gap-1 text-slate-400 hover:text-white transition-colors"><DownloadIcon className="w-3 h-3"/> Download WAV</button>
                                    </div>
                                    <audio 
                                        src={generatedAudioUrl} 
                                        controls 
                                        autoPlay
                                        className="w-full h-10 accent-purple-500" 
                                    />
                                </div>
                             )}
                             
                             {/* Generated Text */}
                             <div className="flex-1 flex flex-col min-h-0">
                                <div className="flex justify-between items-center mb-3">
                                     <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wide">
                                         {activeTab === 'sfx' ? 'Phonetic Script' : 'Script / Transcript'}
                                     </h3>
                                     {generatedText && (
                                         <button onClick={handleDownloadText} className="text-xs flex items-center gap-1 text-slate-400 hover:text-white transition-colors"><DownloadIcon className="w-3 h-3"/> Save Text</button>
                                     )}
                                </div>
                                <textarea
                                    value={generatedText}
                                    onChange={(e) => setGeneratedText(e.target.value)}
                                    placeholder="Generated text will appear here..."
                                    className="flex-1 w-full bg-black/20 border border-white/5 rounded-xl p-4 text-slate-300 resize-none focus:outline-none focus:border-white/10 custom-scrollbar leading-relaxed"
                                />
                             </div>
                        </div>
                    </div>

                </div>
            </main>
        </div>
    );
};

export default AI18PlusVoiceGeneratorPage;
