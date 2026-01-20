import React, { useState, useRef, useEffect, useCallback } from 'react';
import { CameraIcon, RotateCcwIcon, XIcon } from './icons';

// --- SVGs for new features (Inline to ensure no dependency errors) ---
const GridIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
    <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
    <line x1="9" y1="3" x2="9" y2="21" />
    <line x1="15" y1="3" x2="15" y2="21" />
    <line x1="3" y1="9" x2="21" y2="9" />
    <line x1="3" y1="15" x2="21" y2="15" />
  </svg>
);

const TimerIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
    <circle cx="12" cy="12" r="10" />
    <polyline points="12 6 12 12 16 14" />
  </svg>
);

const MagicWandIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
    <path d="M8 17l9-9" />
    <path d="M8 8l9 9" />
    <path d="M12 12l0 .01" />
  </svg>
);

// --- Types & Constants ---
interface CameraModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCapture: (imageDataUrl: string) => void;
}

type CameraFacingMode = 'user' | 'environment';
interface CameraState {
    status: 'idle' | 'initializing' | 'streaming' | 'error';
    facingMode: CameraFacingMode;
    error: string | null;
}

const FILTERS = [
  { name: 'Normal', value: 'none', class: 'brightness-100 contrast-100 saturate-100' },
  { name: 'Vivid', value: 'saturate(1.5) contrast(1.1)', class: 'saturate-[1.5] contrast-[1.1]' },
  { name: 'B&W', value: 'grayscale(1)', class: 'grayscale' },
  { name: 'Sepia', value: 'sepia(0.8)', class: 'sepia-[0.8]' },
  { name: 'Cool', value: 'hue-rotate(180deg) opacity(0.9)', class: 'hue-rotate-180 opacity-90' },
];

const CameraModal: React.FC<CameraModalProps> = ({ isOpen, onClose, onCapture }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Original State
  const [cameraState, setCameraState] = useState<CameraState>({
    status: 'idle',
    facingMode: 'user',
    error: null,
  });

  // New "High Level" Features State
  const [showGrid, setShowGrid] = useState(false);
  const [timerDuration, setTimerDuration] = useState<0 | 3>(0);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [activeFilter, setActiveFilter] = useState(FILTERS[0]);
  const [flashActive, setFlashActive] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  // Play a simple shutter sound
  const playShutterSound = () => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();
      
      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(800, audioCtx.currentTime);
      gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.00001, audioCtx.currentTime + 0.1);
      
      oscillator.start();
      oscillator.stop(audioCtx.currentTime + 0.1);
    } catch (e) {
      // Ignore audio errors
    }
  };

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    }
  }, []);

  useEffect(() => {
    const startStream = async () => {
      if (!isOpen) return;

      setCameraState(prev => ({ ...prev, status: 'initializing', error: null }));
      stopStream();

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { 
            facingMode: cameraState.facingMode,
            width: { ideal: 1920 }, // Increased for higher quality
            height: { ideal: 1080 }
          },
        });
        streamRef.current = stream;

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.onplaying = () => {
            setCameraState(prev => ({ ...prev, status: 'streaming' }));
          };
        } else {
            throw new Error("Video element is not available.");
        }
      } catch (err) {
        let message = "Could not access the camera. Please check permissions.";
        if (err instanceof DOMException) {
          switch (err.name) {
            case 'NotAllowedError':
              message = "Camera access was denied. Please allow access in your browser settings.";
              break;
            case 'NotFoundError':
            case 'OverconstrainedError':
              message = `The ${cameraState.facingMode === 'user' ? 'front' : 'back'} camera was not found.`;
              break;
            case 'NotReadableError':
               message = "The camera is already in use by another application.";
               break;
            default:
              message = `An unexpected error occurred: ${err.name}`;
          }
        }
        setCameraState(prev => ({...prev, status: 'error', error: message }));
        stopStream();
      }
    };

    startStream();

    return () => {
      stopStream();
      setCameraState(prev => ({...prev, status: 'idle' }));
    };
  }, [isOpen, cameraState.facingMode, stopStream]);

  const takePhoto = () => {
    if (videoRef.current && canvasRef.current && cameraState.status === 'streaming') {
      // 1. Flash Animation
      setFlashActive(true);
      setTimeout(() => setFlashActive(false), 200);
      playShutterSound();

      const video = videoRef.current;
      const canvas = canvasRef.current;
      
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      
      const context = canvas.getContext('2d');
      if (context) {
        // 2. Handle Mirroring
        if (cameraState.facingMode === 'user') {
            context.translate(video.videoWidth, 0);
            context.scale(-1, 1);
        }

        // 3. Apply Filters to the Canvas Context
        if (activeFilter.value !== 'none') {
            context.filter = activeFilter.value;
        }

        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        // Reset filter
        context.filter = 'none';

        const dataUrl = canvas.toDataURL('image/jpeg', 0.95); // High quality
        
        // Slight delay to allow flash animation to finish visually before closing/capturing
        setTimeout(() => {
             onCapture(dataUrl);
        }, 150);
      }
    }
  };

  const handleCaptureTrigger = () => {
    if (timerDuration > 0) {
      setCountdown(timerDuration);
      let count = timerDuration;
      const interval = setInterval(() => {
        count--;
        if (count > 0) {
          setCountdown(count);
        } else {
          clearInterval(interval);
          setCountdown(null);
          takePhoto();
        }
      }, 1000);
    } else {
      takePhoto();
    }
  };

  const handleSwitchCamera = () => {
    setCameraState(prev => ({
        ...prev,
        facingMode: prev.facingMode === 'user' ? 'environment' : 'user',
    }));
  };

  if (!isOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in">
      {/* Main Container */}
      <div 
        ref={containerRef}
        className="relative bg-black w-full h-full md:w-[90vw] md:h-[90vh] md:max-w-4xl md:rounded-3xl overflow-hidden shadow-2xl flex flex-col md:border md:border-white/10" 
        onClick={e => e.stopPropagation()}
      >
        {/* --- Header / Top Controls --- */}
        <div className="absolute top-0 left-0 right-0 z-20 p-6 flex justify-between items-start bg-gradient-to-b from-black/60 to-transparent">
             {/* Left: Timer Toggle */}
            <button 
                onClick={() => setTimerDuration(prev => prev === 0 ? 3 : 0)}
                className={`p-2 rounded-full backdrop-blur-md transition-all ${timerDuration > 0 ? 'bg-yellow-400 text-black' : 'bg-black/30 text-white hover:bg-white/20'}`}
                title="Timer"
            >
                <div className="flex items-center gap-1">
                    <TimerIcon className="w-6 h-6" />
                    {timerDuration > 0 && <span className="text-xs font-bold">{timerDuration}s</span>}
                </div>
            </button>

            {/* Right: Grid & Close */}
            <div className="flex gap-4">
                <button 
                    onClick={() => setShowGrid(!showGrid)}
                    className={`p-2 rounded-full backdrop-blur-md transition-all ${showGrid ? 'bg-yellow-400 text-black' : 'bg-black/30 text-white hover:bg-white/20'}`}
                    title="Grid"
                >
                    <GridIcon className="w-6 h-6" />
                </button>
                <button 
                    onClick={onClose} 
                    className="p-2 rounded-full bg-black/30 backdrop-blur-md text-white hover:bg-red-500/80 transition-colors"
                >
                    <XIcon className="w-6 h-6" />
                </button>
            </div>
        </div>
        
        {/* --- Main Video Area --- */}
        <div className="relative flex-1 bg-gray-900 overflow-hidden group">
          
          {/* Video Feed */}
          <video 
            ref={videoRef} 
            autoPlay 
            playsInline
            muted
            className={`w-full h-full object-cover transition-all duration-500 
                ${cameraState.status === 'streaming' ? 'opacity-100' : 'opacity-0'} 
                ${cameraState.facingMode === 'user' ? 'transform scale-x-[-1]' : ''}
                ${activeFilter.class}
            `}
          />
          <canvas ref={canvasRef} className="hidden"></canvas>
          
          {/* Flash Effect Overlay */}
          <div className={`absolute inset-0 bg-white pointer-events-none transition-opacity duration-200 ${flashActive ? 'opacity-100' : 'opacity-0'}`} />

          {/* Grid Overlay */}
          {showGrid && (
             <div className="absolute inset-0 pointer-events-none z-10 grid grid-cols-3 grid-rows-3">
                <div className="border-r border-white/30" />
                <div className="border-r border-white/30" />
                <div className="" />
                <div className="border-r border-white/30 border-t" />
                <div className="border-r border-white/30 border-t" />
                <div className="border-t border-white/30" />
                <div className="border-r border-white/30 border-t" />
                <div className="border-r border-white/30 border-t" />
                <div className="border-t border-white/30" />
             </div>
          )}

          {/* Countdown Overlay */}
          {countdown !== null && (
             <div className="absolute inset-0 flex items-center justify-center z-30 bg-black/20 backdrop-blur-[2px]">
                <span className="text-9xl font-bold text-white animate-bounce drop-shadow-lg">{countdown}</span>
             </div>
          )}

          {/* Loading / Error States */}
          {cameraState.status !== 'streaming' && (
             <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center z-20 bg-gray-900">
                {cameraState.status === 'initializing' && (
                  <>
                    <div className="w-12 h-12 border-4 border-t-transparent border-indigo-500 rounded-full animate-spin"></div>
                    <p className="mt-4 text-white/80 font-semibold tracking-wide">Connecting...</p>
                  </>
                )}
                 {cameraState.status === 'error' && (
                  <div className="max-w-xs bg-red-500/10 border border-red-500/50 rounded-xl p-6">
                    <p className="font-bold text-lg text-red-400 mb-2">Camera Unavailable</p>
                    <p className="text-sm text-red-200/80">{cameraState.error}</p>
                    <button onClick={onClose} className="mt-4 px-4 py-2 bg-red-500 hover:bg-red-600 text-white rounded-lg text-sm font-medium">
                        Close
                    </button>
                  </div>
                )}
            </div>
          )}
          
          {/* Filter Selector (Slide up) */}
          <div className={`absolute bottom-4 left-0 right-0 flex justify-center gap-4 transition-transform duration-300 z-20 ${showFilters ? 'translate-y-0' : 'translate-y-[150%]'}`}>
              <div className="bg-black/60 backdrop-blur-xl p-3 rounded-2xl flex gap-3 overflow-x-auto max-w-[90%] border border-white/10 scrollbar-hide">
                  {FILTERS.map((f) => (
                      <button
                        key={f.name}
                        onClick={() => setActiveFilter(f)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${activeFilter.name === f.name ? 'bg-indigo-500 text-white shadow-lg' : 'bg-white/10 text-gray-300 hover:bg-white/20'}`}
                      >
                          {f.name}
                      </button>
                  ))}
              </div>
          </div>
        </div>

        {/* --- Bottom Controls Bar --- */}
        <div className="bg-black p-6 md:p-8 flex items-center justify-between relative z-20">
            {/* Left: Filter Toggle */}
           <button 
            onClick={() => setShowFilters(!showFilters)} 
            className={`p-4 rounded-full transition-colors ${showFilters ? 'bg-white text-black' : 'bg-white/10 text-white hover:bg-white/20'}`}
           >
            <MagicWandIcon className="w-6 h-6" />
           </button>

           {/* Center: Shutter Button */}
           <div className="relative">
             <button 
                onClick={handleCaptureTrigger}
                disabled={cameraState.status !== 'streaming'}
                className="w-20 h-20 rounded-full border-[6px] border-white/30 flex items-center justify-center transition-all hover:border-white/50 active:scale-95 group disabled:opacity-50 disabled:cursor-not-allowed"
            >
                <div className={`w-16 h-16 bg-white rounded-full transition-all duration-300 group-hover:scale-90 ${countdown !== null ? 'animate-pulse bg-red-500' : ''}`}></div>
            </button>
           </div>

           {/* Right: Switch Camera */}
           <button 
            onClick={handleSwitchCamera} 
            disabled={cameraState.status === 'initializing'}
            className="p-4 bg-white/10 text-white rounded-full hover:bg-white/20 transition-all active:rotate-180 duration-500 disabled:opacity-50"
          >
            <RotateCcwIcon className="w-6 h-6" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default CameraModal;