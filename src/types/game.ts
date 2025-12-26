export type CardType = 'Unit' | 'Spell';

export type CardKeyword = 'Taunt' | 'Battlecry' | 'Poison' | 'Lifesteal' | 'Rush' | 'Charge' | 'Deathrattle' | 'Aura';

export type LaneName = 'West' | 'Middle' | 'East';

export type Team = 'Blue' | 'Red';

export interface Card {
    id: string;
    templateId: string; // ID of the original card template (e.g. "zoo_001")
    name: string;
    cost: number;
    attack: number;
    health: number; // Current displayed health
    baseHealth: number;
    maxHealth: number;
    damage: number; // Accumulated damage
    range: 'Melee' | 'Mid' | 'Sniper';
    type: CardType;
    keywords: CardKeyword[];
    description: string;
    image?: string;
    targetScope?: 'OwnLane' | 'AnyLane'; // For assist mechanism
}

export interface Agent {
    id: string; // e.g., "agent_0" to "agent_5"
    index: number; // 0-5
    name: string;
    team: Team;
    lane: LaneName;
    isHuman: boolean; // Only Agent 1 is typically human

    // Resources
    health: number;
    maxHealth: number;
    mana: number;
    maxMana: number;

    // Cards
    hand: Card[];
    deck: Card[];
    graveyard: Card[];

    // Board (3 Front, 3 Back)
    board: (Card | null)[];
}

// Event System for Visual Feedback
export interface GameEvent {
    id: string;
    type: 'damage' | 'heal' | 'discard' | 'draw' | 'buff';
    targetAgentIndex: number;
    slotIndex: number; // -1 for Face/Agent
    value: number; // Amount or ID ref
    src?: string; // Optional source info
    timestamp: number;
}

export type GamePhase = 'Start' | 'Action' | 'Combat' | 'End';

export interface GameState {
    agents: Agent[]; // Fixed array of 6 agents
    turn: number;
    phase: GamePhase;

    // UI Logic
    currentLane: LaneName; // Changed from number to LaneName
    isDrawing: boolean; // For turn start animation
    isGameOver: boolean;
    winner: Team | null;
    events: GameEvent[];
}
