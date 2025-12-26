import React from 'react';
import { motion } from 'framer-motion';
import type { Card as CardType } from '../types/game';
import { Sword, Shield, ShieldAlert } from 'lucide-react';

interface CardProps {
    card: CardType;
    index: number;
    onClick?: () => void;
    onDragEnd?: (event: any, info: any) => void;
    isDraggable?: boolean;
    variant?: 'hand' | 'board';
}

export const Card: React.FC<CardProps> = ({ card, index, onClick, onDragEnd, isDraggable = false, variant = 'hand' }) => {
    const isTaunt = card.keywords?.includes('Taunt');
    const isBoard = variant === 'board';
    // Board variant scale
    const baseScale = isBoard ? 1.0 : 0.65; // Reset scale for board, control via parent container

    if (isBoard) {
        return (
            <motion.div
                layoutId={`card-${card.id}`}
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className={`
                    relative w-24 h-32 flex items-center justify-center
                    group cursor-pointer select-none
                `}
                onClick={onClick}
            >
                {/* Minion Shape - Oval/Ellipse */}
                <div className={`
                    w-20 h-28 relative rounded-[45%] overflow-hidden 
                    border-[3px] shadow-lg bg-slate-900
                    ${isTaunt ? 'border-slate-500 shadow-[0_0_10px_#555]' : 'border-slate-400'}
                `}>
                    {/* Art */}
                    {card.image ? (
                        <img src={card.image} alt={card.name} className="w-full h-full object-cover scale-125" />
                    ) : (
                        <div className="w-full h-full bg-slate-800" />
                    )}

                    {/* Inner Shadow / Glare */}
                    <div className="absolute inset-0 ring-inset ring-4 ring-black/20 rounded-[45%]" />
                </div>

                {/* Cyberpunk Taunt Shield Effect (Optional, simplistic for now) */}
                {isTaunt && (
                    <div className="absolute inset-0 pointer-events-none border-2 border-slate-400 rounded-[45%] scale-110 opacity-50" />
                )}

                {/* Stats */}
                <div className="absolute bottom-1 left-0 z-20">
                    <div className="relative w-8 h-8 flex items-center justify-center">
                        <div className="absolute inset-0 bg-yellow-600 rounded-full border-2 border-white/50 shadow-md"></div>
                        <span className="relative text-white font-black text-sm drop-shadow-md stroke-black">{card.attack}</span>
                    </div>
                </div>

                <div className="absolute bottom-1 right-0 z-20">
                    <div className="relative w-8 h-8 flex items-center justify-center">
                        <div className="absolute inset-0 bg-red-600 rounded-full border-2 border-white/50 shadow-md"></div>
                        <span className="relative text-white font-black text-sm drop-shadow-md">{card.health}</span>
                    </div>
                </div>

                {/* Floating Damage Text */}
                {card.damage > 0 && (
                    <div className="absolute top-0 right-0 z-30 text-red-500 font-extrabold text-xl animate-bounce drop-shadow-md">
                        -{card.damage}
                    </div>
                )}
            </motion.div>
        );
    }

    // Hand Variant (Original)
    return (
        <motion.div
            drag={isDraggable}
            dragSnapToOrigin
            style={{ zIndex: 10 + index }}
            whileHover={{ scale: 1.2, translateY: -80, zIndex: 500 }}
            whileTap={{ scale: 0.95 }}
            whileDrag={{ zIndex: 1000, scale: 1.2 }}
            initial={{ opacity: 0, y: 20, scale: baseScale }}
            animate={{ opacity: 1, y: 0, scale: baseScale }}
            dragMomentum={false}
            onDragEnd={onDragEnd}
            className={`relative w-48 h-64 bg-slate-800 rounded-xl border-2 p-4 cursor-pointer shadow-xl overflow-hidden group transform-gpu ${isTaunt ? 'border-amber-500 shadow-[0_0_15px_rgba(245,158,11,0.4)]' : 'border-slate-700'
                }`}
            onClick={onClick}
        >
            {/* Taunt Badge */}
            {isTaunt && (
                <div className="absolute top-0 right-0 bg-amber-500 text-slate-900 px-2 py-0.5 rounded-bl-lg z-10 flex items-center gap-1 font-bold text-[10px] uppercase shadow-lg">
                    <ShieldAlert size={12} /> 嘲讽
                </div>
            )}

            {/* Glossy Overlay */}
            <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent pointer-events-none" />

            {/* Card Header */}
            <div className="flex justify-between items-start mb-2">
                <h3 className="text-white font-bold text-sm truncate">{card.name}</h3>
                <span className="bg-blue-500 text-white text-lg font-black px-2 py-1 rounded-full flex items-center justify-center min-w-[2rem] shadow-lg border-2 border-white/20 -translate-y-2 translate-x-1">
                    {card.cost}
                </span>
            </div>

            {/* Card Image Area */}
            <div className="w-full h-32 bg-slate-900 rounded-lg mb-2 flex items-center justify-center border border-slate-700 overflow-hidden relative">
                {card.image ? (
                    <img
                        src={card.image}
                        alt={card.name}
                        className="w-full h-full object-cover transform scale-125 hover:scale-110 transition-transform duration-500"
                    />
                ) : (
                    <div className="w-full h-full bg-slate-800 flex items-center justify-center">
                        <span className="text-slate-500 text-xs italic">No Image</span>
                    </div>
                )}
                {/* Inner Shadow for depth */}
                <div className="absolute inset-0 shadow-[inset_0_0_20px_rgba(0,0,0,0.8)] pointer-events-none" />
            </div>

            {/* Card Description */}
            <p className="text-slate-400 text-[10px] leading-tight mb-2 line-clamp-3">
                {card.description}
            </p>

            {/* Stats */}
            {card.type === 'Unit' && (
                <div className="absolute bottom-4 left-4 right-4 flex justify-between">
                    <div className="flex items-center gap-1 text-red-500 font-bold">
                        <Sword size={14} /> <span>{card.attack}</span>
                    </div>
                    <div className="flex items-center gap-1 text-green-500 font-bold">
                        <Shield size={14} /> <span>{card.health}</span>
                    </div>
                </div>
            )}

            {/* Hover Glow */}
            <div className="absolute inset-0 rounded-xl border-2 border-transparent group-hover:border-blue-500/50 transition-colors pointer-events-none" />
        </motion.div>
    );
};
