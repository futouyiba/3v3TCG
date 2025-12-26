
import { useRef, useEffect, useState } from 'react'
import { motion, useMotionValue, animate } from 'framer-motion'
import type { PanInfo } from 'framer-motion'
import { useGameStore } from './store/useGameStore'
import { Card } from './components/Card'
import { Heart } from 'lucide-react'
import type { LaneName, Agent } from './types/game'

const LANE_ORDER: LaneName[] = ['West', 'Middle', 'East'];
const LANE_INDICES: Record<LaneName, number> = { 'West': 0, 'Middle': 1, 'East': 2 };
// const LANE_LABELS: Record<LaneName, string> = {
//   West: 'WEST LANE',
//   Middle: 'MIDDLE LANE',
//   East: 'EAST LANE'
// };

function App() {
  const { agents, currentLane, playCard, switchLane, turn, events } = useGameStore();

  // Mapping: Lane Index -> [Blue Agent Index, Red Agent Index]
  // West(0): Blue(0) vs Red(3)
  // Mid(1): Blue(1) vs Red(4)
  // East(2): Blue(2) vs Red(5)
  const LANE_MAPPING = [
    [0, 3],
    [1, 4],
    [2, 5]
  ];

  const humanAgent = agents[1]; // Agent 1 is always human in this setup

  // Refs for drop targets
  const slotRefs = useRef<Record<string, HTMLDivElement | null>>({})

  // --- Panoramic Drag Logic ---
  const currentLaneIndex = LANE_INDICES[currentLane];
  const windowWidth = typeof window !== 'undefined' ? window.innerWidth : 1000;
  const x = useMotionValue(-windowWidth * currentLaneIndex);

  // Sync x with currentLane changes
  useEffect(() => {
    animate(x, -windowWidth * currentLaneIndex, {
      type: "spring",
      stiffness: 300,
      damping: 30
    });
  }, [currentLaneIndex, x, windowWidth]);

  const handleDragEnd = (_e: any, info: PanInfo) => {
    const offset = info.offset.x;
    //     const velocity = info.velocity.x;
    const width = window.innerWidth;
    const threshold = width * 0.4; // 40% screen width threshold

    // Direction Logic: 
    // Dragging Right (Positive Offset) -> Moving Board Right -> Viewing Left (Previous Lane)
    // Dragging Left (Negative Offset) -> Moving Board Left -> Viewing Right (Next Lane)

    if (offset > threshold && currentLaneIndex > 0) {
      switchLane(LANE_ORDER[currentLaneIndex - 1]);
    } else if (offset < -threshold && currentLaneIndex < 2) {
      switchLane(LANE_ORDER[currentLaneIndex + 1]);
    } else {
      // Revert (Snap back)
      animate(x, -width * currentLaneIndex, { type: "spring", stiffness: 300, damping: 30 });
    }
  };

  // --- Card Drop Logic ---
  const handleCardDragEnd = (cardId: string, event: any) => {
    const dropX = event.clientX;
    const dropY = event.clientY;

    // We allow dropping on ANY lane currently visible? 
    // Or only the "currentLane"? The panoramic view moves the whole world.

    // Iterate ALL slots to check intersection
    // Key format: "West-0" etc.
    // Wait, the new Agent model uses integer indices for Agents. But `playCard` expects `agentIndex` and `slotIndex`.
    // We should map drop zones to specific agents.

    // Strategy: Check intersection with all visible slotRefs.
    // slotRef Key: "agentIndex-slotIndex" (e.g. "1-0" for Human Front 0)

    // Human can only play on Blue Agents? Or only Agent 1?
    // User requested "Assist" mechanism later. For now let's assume Human primarily plays for Agent 1, 
    // BUT if we want Assist, we might allow playing on Agent 0 or 2 board?
    // Let's stick to Agent 1 for basic "Play" and maybe separate "Assist" targets. I'll allow dropping on visible slots of Blue Team.

    // let dropped = false;

    // Check ALL agents for drop targets
    [0, 1, 2, 3, 4, 5].forEach(targetAgentIdx => {
      for (let slotIdx = 0; slotIdx < 6; slotIdx++) {
        const key = `${targetAgentIdx} -${slotIdx} `;
        const ref = slotRefs.current[key];
        if (ref) {
          const rect = ref.getBoundingClientRect();
          const pad = 25;
          if (dropX >= rect.left - pad && dropX <= rect.right + pad && dropY >= rect.top - pad && dropY <= rect.bottom + pad) {
            // Play Card Action
            // We pass: Source Agent (1), Card ID, Target Agent, Target Slot
            playCard(1, cardId, targetAgentIdx, slotIdx);
          }
        }
      }
    });
  };

  const renderAgentBoard = (agent: Agent, isEnemy: boolean) => {
    // Re-indexing for display
    // Blue (Friendly): Front=0-2, Back=3-5
    // Red (Enemy): Front=0-2 (Displayed Closest to Center), Back=3-5 (Furthest)
    // To visualize "Face-to-Face":
    // Enemy Back [3,4,5] (Top)
    // Enemy Front [0,1,2] (Bottom)
    // --- Center ---
    // Friendly Front [0,1,2] (Top)
    // Friendly Back [3,4,5] (Bottom)

    const frontSlots = [0, 1, 2];
    const backSlots = [3, 4, 5];

    return (
      <div className={`flex flex - col gap - 2 ${isEnemy ? 'items-center justify-end' : 'items-center justify-start'} h - full w - full`}>
        {/* HP / Face */}
        <div className={`flex flex - col items - center gap - 1 group ${isEnemy ? 'order-first mb-4' : 'order-last mt-4'} `}>
          <div className="relative group-hover:scale-110 transition-transform">
            <Heart className={`w - 12 h - 12 ${isEnemy ? 'text-red-600' : 'text-blue-600'} fill - current drop - shadow - md`} />
            <span className="absolute inset-0 flex items-center justify-center font-black text-lg text-white">
              {agent.health}
            </span>
          </div>
          {/* Mana indicator for Agent */}
          <div className="flex gap-0.5 mt-1">
            {Array.from({ length: agent.maxMana }).map((_, i) => (
              <div key={i} className={`w - 1.5 h - 1.5 rounded - full ${i < agent.mana ? 'bg-blue-400' : 'bg-slate-700'} `} />
            ))}
          </div>
          <span className="text-[10px] bg-black/50 px-2 rounded font-mono text-white/50">
            {agent.name}
          </span>
        </div>

        {/* Board Grids */}
        <div className={`flex flex - col gap - 2 ${isEnemy ? '' : ''} `}>

          {/* Enemy: Back Row First, then Front. Friendly: Front First, then Back. */}
          {(isEnemy ? [backSlots, frontSlots] : [frontSlots, backSlots]).map((row, rowIdx) => (
            <div key={rowIdx} className={`flex gap-3 ${row === backSlots ? 'opacity-80 scale-95' : ''}`}>
              {row.map(slotIdx => {
                const card = agent.board[slotIdx];
                const slotKey = `${agent.index} -${slotIdx} `;

                return (
                  <div
                    key={slotIdx}
                    ref={el => { slotRefs.current[slotKey] = el; }}
                    className={`
                      relative flex items-center justify-center
                      w-20 h-28 rounded-lg border-2 transition-all duration-300
                      ${card ? (isEnemy ? 'border-red-500/30' : 'border-blue-500/30 shadow-lg') : 'border-white/5 border-dashed bg-white/5'}
                      ${!isEnemy && !card ? 'hover:border-blue-500/50 hover:bg-blue-500/10' : ''}
                    `}
                  >
                    {card ? (
                      <div className="scale-75 origin-center">
                        <Card card={card} index={slotIdx} variant="board" />
                        {/* Damage Token if damaged */}
                        {card.damage > 0 && (
                          <div className="absolute top-0 right-0 bg-red-600 text-white text-[10px] font-bold px-1 rounded-bl">
                            -{card.damage}
                          </div>
                        )}
                      </div>
                    ) : (
                      <span className="text-[8px] uppercase font-black text-white/10 tracking-widest">
                        {row === frontSlots ? 'Front' : 'Back'}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderLane = (laneIndex: number) => {
    const laneName = LANE_ORDER[laneIndex];
    const [blueIdx, redIdx] = LANE_MAPPING[laneIndex];
    const blueAgent = agents[blueIdx];
    const redAgent = agents[redIdx];

    return (
      <div key={laneName} className="min-w-[100vw] h-full flex flex-col items-center justify-center relative shrink-0 snap-center">

        {/* Background Title */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none overflow-hidden opacity-[0.03]">
          <span className="text-[25vw] font-black italic tracking-tighter">{laneName[0]}</span>
        </div>

        {/* Split View: Top (Red) vs Bottom (Blue) */}
        <div className="w-full h-full flex flex-col">

          {/* Top Half: Red Agent */}
          <div className="flex-1 flex items-end justify-center pb-8 border-b border-white/5">
            {renderAgentBoard(redAgent, true)}
          </div>

          {/* Bottom Half: Blue Agent */}
          <div className="flex-1 flex items-start justify-center pt-8">
            {renderAgentBoard(blueAgent, false)}
          </div>

        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 bg-[#050b14] text-white flex flex-col overflow-hidden font-sans select-none">

      {/* Top Bar: Turn & Resources */}
      <div className="absolute top-0 left-0 right-0 h-16 bg-gradient-to-b from-black/80 to-transparent z-50 flex justify-between items-center px-8">
        <div className="flex items-center gap-4">
          <div className="text-xl font-black italic text-blue-500">TURN {turn}</div>
          <div className="text-xs text-slate-400 uppercase tracking-widest"></div>
        </div>

        <button
          onClick={() => { }} // endTurn was removed from useGameStore destructuring
          className="bg-yellow-600 hover:bg-yellow-500 text-white font-bold py-1 px-4 rounded shadow-[0_0_15px_#ca8a04] active:scale-95 transition-all text-sm uppercase tracking-wider"
        >
          End Turn
        </button>
      </div>

      {/* Turn Start Overlay */}
      {/* isDrawing was removed from useGameStore destructuring */}
      {/* {isDrawing && (
        <div className="absolute inset-0 z-[1000] flex items-center justify-center bg-black/40 backdrop-blur-sm pointer-events-none">
          <motion.div
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1.5, opacity: 1 }}
            exit={{ scale: 2, opacity: 0 }}
            className="text-6xl font-black italic text-white drop-shadow-[0_0_30px_rgba(255,255,255,0.8)]"
          >
            TURN START
          </motion.div>
        </div>
      )} */}

      {/* Panoramic Viewport */}
      <div className="flex-1 overflow-hidden relative">
        <motion.div
          className="h-full flex touch-none"
          style={{ x }}
          drag="x"
          dragConstraints={{ left: -windowWidth * 2, right: 0 }} // Correct? 0 to -200%
          onDragEnd={handleDragEnd}
        >
          {[0, 1, 2].map(i => renderLane(i))}
        </motion.div>

        {/* Show Current Lane Indicator */}
        <div className="absolute top-4 left-1/2 -translate-x-1/2 flex gap-2">
          {[0, 1, 2].map(idx => (
            <div
              key={idx}
              className={`w - 3 h - 3 rounded - full transition - colors ${currentLaneIndex === idx ? 'bg-white' : 'bg-white/30'} `}
            />
          ))}
        </div>
      </div>

      {/* Player Hand (Agent 1) */}
      <div className="h-64 bg-slate-950/80 backdrop-blur-2xl border-t border-white/5 relative flex flex-col items-center z-50 -mt-12 pointer-events-auto">
        {/* Mana Bar */}
        <div className="absolute -top-6 bg-slate-900 border border-white/10 rounded-full px-6 py-2 shadow-xl flex items-center gap-4">
          <div className="flex gap-1">
            {Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className={`w-3 h-5 rounded-sm skew-x-[-10deg] ${i < humanAgent.mana ? 'bg-blue-500 shadow-[0_0_10px_#3b82f6]' : 'bg-slate-800'}`} />
            ))}
          </div>
          <span className="font-bold font-mono text-blue-400">{humanAgent.mana}/10</span>
        </div>

        {/* Cards */}
        <div className="flex-1 w-full flex justify-center items-center px-12 pt-8 overflow-visible">
          <div className="flex -space-x-24 hover:-space-x-12 transition-all duration-300 items-end pb-8">
            {humanAgent.hand.map((card, idx) => (
              <motion.div
                key={card.id}
                className="transition-all duration-200 hover:-translate-y-12 hover:scale-110 z-0 hover:z-50"
              >
                <Card
                  card={card}
                  index={idx}
                  variant="hand"
                  isDraggable={currentLane === 1} // Only allow drag if looking at own lane? Maybe allow global? Let's restrict for safety first.
                  onDragEnd={(e) => handleCardDragEnd(card.id, e)}
                />
              </motion.div>
            ))}
          </div>
        </div>
      </div>

    </div>
  )
}

export default App
