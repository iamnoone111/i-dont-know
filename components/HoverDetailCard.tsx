import React, { useLayoutEffect, useRef, useMemo } from 'react';
import { gsap } from 'gsap';

interface HoverDetailCardProps {
    details: {
        icon: React.ReactNode;
        label: string;
        description: string;
        tag?: string;
    } | null;
    position: { top: number } | null;
    isCollapsed: boolean;
}

const HoverDetailCard: React.FC<HoverDetailCardProps> = ({ details, position, isCollapsed }) => {
    const cardRef = useRef<HTMLDivElement>(null);
    const contentRef = useRef<HTMLDivElement>(null);
    const timelineRef = useRef<gsap.core.Timeline | null>(null);

    // 1. Memoize Theme Logic for performance and better organization
    const theme = useMemo(() => {
        const tag = details?.tag;
        const base = {
            cardClass: 'backdrop-blur-xl border border-opacity-20 shadow-2xl',
            glowColor: 'bg-blue-500',
            borderColor: 'border-blue-400/30',
            iconBgClass: 'bg-gradient-to-br from-blue-900/80 to-blue-800/20',
            titleColor: 'text-blue-100',
            shimmerColor: 'via-blue-400/10'
        };

        switch (tag) {
            case '18+':
            case 'Adult':
                return { ...base, glowColor: 'bg-red-600', borderColor: 'border-red-500/40', iconBgClass: 'bg-gradient-to-br from-red-900/80 to-red-900/20', titleColor: 'text-red-100', shimmerColor: 'via-red-400/10' };
            case 'Dev':
                return { ...base, glowColor: 'bg-emerald-500', borderColor: 'border-emerald-500/40', iconBgClass: 'bg-gradient-to-br from-emerald-900/80 to-emerald-900/20', titleColor: 'text-emerald-100', shimmerColor: 'via-emerald-400/10' };
            case 'Creative':
                return { ...base, glowColor: 'bg-pink-500', borderColor: 'border-pink-500/40', iconBgClass: 'bg-gradient-to-br from-pink-900/80 to-pink-900/20', titleColor: 'text-pink-100', shimmerColor: 'via-pink-400/10' };
            case 'Data':
                return { ...base, glowColor: 'bg-teal-500', borderColor: 'border-teal-500/40', iconBgClass: 'bg-gradient-to-br from-teal-900/80 to-teal-900/20', titleColor: 'text-teal-100', shimmerColor: 'via-teal-400/10' };
            case 'AI':
                return { ...base, glowColor: 'bg-violet-600', borderColor: 'border-violet-500/40', iconBgClass: 'bg-gradient-to-br from-violet-900/80 to-violet-900/20', titleColor: 'text-violet-100', shimmerColor: 'via-violet-400/10' };
            case 'Voice':
                return { ...base, glowColor: 'bg-indigo-500', borderColor: 'border-indigo-500/40', iconBgClass: 'bg-gradient-to-br from-indigo-900/80 to-indigo-900/20', titleColor: 'text-indigo-100', shimmerColor: 'via-indigo-400/10' };
            default:
                return base;
        }
    }, [details?.tag]);

    // 2. High-Level Tag Styling
    const tagClass = useMemo(() => {
        const tag = details?.tag;
        const base = "shadow-[0_0_10px_rgba(0,0,0,0.2)] border border-white/10 backdrop-blur-md";
        switch (tag) {
            case 'New': return `${base} bg-gradient-to-r from-emerald-500 to-green-600 text-white`;
            case '18+': 
            case 'Adult': return `${base} bg-gradient-to-r from-red-600 to-orange-600 text-white font-bold tracking-wider`;
            case 'Voice': return `${base} bg-gradient-to-r from-indigo-500 to-purple-600 text-white`;
            case 'Creative': return `${base} bg-gradient-to-r from-pink-500 to-rose-500 text-white`;
            case 'Dev': return `${base} bg-gradient-to-r from-green-600 to-emerald-700 text-white`;
            case 'AI': return `${base} bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white`;
            default: return `${base} bg-slate-700 text-slate-200`;
        }
    }, [details?.tag]);

    // 3. Super Smooth Animation Logic using useLayoutEffect (prevents flickering)
    useLayoutEffect(() => {
        let ctx = gsap.context(() => {
            if (details && position && cardRef.current) {
                // Kill previous animations
                if (timelineRef.current) timelineRef.current.kill();

                const sidebarWidth = isCollapsed ? 80 : 288;
                
                // Instant Set Position
                gsap.set(cardRef.current, {
                    top: position.top,
                    left: sidebarWidth + 16, // Increased margin for breathing room
                    display: 'block',
                    transformOrigin: "center left",
                    zIndex: 9999
                });

                // Create sophisticated timeline
                const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
                timelineRef.current = tl;

                // A. Main Container Pop (Elastic feel)
                tl.fromTo(cardRef.current, 
                    { opacity: 0, scale: 0.85, x: -20, rotateY: 15 }, 
                    { opacity: 1, scale: 1, x: 0, rotateY: 0, duration: 0.5, ease: "back.out(1.2)" }
                );

                // B. Staggered Content Entry (Elements slide in one by one)
                if (contentRef.current) {
                    const elements = contentRef.current.querySelectorAll('.animate-item');
                    tl.fromTo(elements, 
                        { opacity: 0, x: -10, filter: 'blur(5px)' },
                        { opacity: 1, x: 0, filter: 'blur(0px)', duration: 0.3, stagger: 0.06 },
                        "-=0.3"
                    );
                }

                // C. Ambient Float (Continuous subtle movement)
                gsap.to(cardRef.current.querySelector('.inner-card'), {
                    y: 3,
                    duration: 2,
                    yoyo: true,
                    repeat: -1,
                    ease: "sine.inOut"
                });

            } else if (cardRef.current) {
                // Smooth Exit
                 gsap.to(cardRef.current, {
                    opacity: 0,
                    scale: 0.95,
                    x: -10,
                    filter: 'blur(10px)', // Motion blur effect on exit
                    duration: 0.25,
                    ease: 'power2.in',
                    onComplete: () => {
                        if (cardRef.current) cardRef.current.style.display = 'none';
                    }
                });
            }
        }, cardRef); // Scope to ref

        return () => ctx.revert(); // Cleanup
    }, [details, position, isCollapsed]);

    if (!details) {
        return <div ref={cardRef} className="fixed w-[22rem] z-[100] pointer-events-none opacity-0 hidden" />;
    }

    return (
        <div ref={cardRef} className="fixed w-[22rem] z-[100] pointer-events-none perspective-[1000px]">
            {/* Main Card Structure */}
            <div className={`inner-card relative overflow-hidden rounded-2xl ${theme.borderColor} bg-[#0a0a0a]/90 ${theme.cardClass}`}>
                
                {/* 4. Added: Decorative Background Glow/Noise */}
                <div className={`absolute -top-20 -right-20 w-40 h-40 rounded-full blur-[80px] opacity-40 pointer-events-none ${theme.glowColor}`}></div>
                <div className={`absolute -bottom-20 -left-20 w-40 h-40 rounded-full blur-[80px] opacity-20 pointer-events-none ${theme.glowColor}`}></div>
                
                {/* Noise Texture Overlay */}
                <div className="absolute inset-0 opacity-[0.03] pointer-events-none" 
                     style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)' opacity='1'/%3E%3C/svg%3E")` }}>
                </div>

                {/* Shimmer Effect */}
                <div className={`absolute inset-0 bg-gradient-to-tr from-transparent ${theme.shimmerColor} to-transparent opacity-30 pointer-events-none`}></div>

                {/* Existing Liquid Glass Structures (Preserved) */}
                <div className="liquid-glass--bend"></div>
                <div className="liquid-glass--face"></div>
                <div className="liquid-glass--edge"></div>

                {/* Content Area */}
                <div ref={contentRef} className="relative z-10 p-5">
                    <div className="flex items-start gap-4">
                        {/* Icon with Glow */}
                        <div className={`animate-item flex-shrink-0 p-3 ${theme.iconBgClass} rounded-xl border border-white/5 shadow-lg relative overflow-hidden group`}>
                            <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300"></div>
                            <div className="relative z-10 text-white/90">
                                {details.icon}
                            </div>
                        </div>

                        <div className="flex-1 min-w-0">
                            {/* Header Section */}
                             <div className="animate-item flex items-center justify-between gap-2 mb-1">
                                <h3 className={`font-bold text-lg tracking-tight truncate ${theme.titleColor}`}>
                                    {details.label}
                                </h3>
                                {details.tag && (
                                    <span className={`animate-item text-[10px] px-2 py-0.5 rounded-full leading-relaxed uppercase tracking-wider transform transition-transform duration-300 ${tagClass}`}>
                                        {details.tag}
                                    </span>
                                )}
                            </div>
                            
                            {/* Decorative Line */}
                            <div className={`animate-item w-full h-[1px] bg-gradient-to-r from-white/20 to-transparent my-2`}></div>

                            {/* Description */}
                            <p className="animate-item text-sm text-slate-300/90 leading-relaxed font-light">
                                {details.description}
                            </p>

                            {/* 5. Added: Footer Details / Metadata */}
                            <div className="animate-item mt-4 flex items-center gap-2 text-[10px] text-slate-500 font-mono">
                                <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"></div>
                                <span>Active</span>
                                <span className="mx-1">•</span>
                                <span className="opacity-70">Click to view details</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default HoverDetailCard;