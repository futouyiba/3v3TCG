import { create } from 'zustand';
import type { GameState, Agent, Card, LaneName, Team, GameEvent } from '../types/game';
import { resolveCombat } from '../logic/combat';
import { calculateAiMoves } from '../logic/ai';
// import { v4 as uuidv4 } from 'uuid'; 

// --- Mock UUID if uuid package not available (it likely isn't in browser runtime without install) ---
const simpleId = () => Math.random().toString(36).substr(2, 9);
const now = () => Date.now();

// --- Classic Zoo Database ---
const ZOO_DB: Omit<Card, 'id' | 'damage' | 'maxHealth' | 'baseHealth' | 'health'>[] = [
    { templateId: 'zoo_01', name: 'Flame Imp', cost: 1, attack: 3, range: 'Melee', type: 'Unit', keywords: ['Battlecry'], description: 'Battlecry: Deal 3 damage to your hero.', image: 'https://art.hearthstonejson.com/v1/256x/EX1_319.jpg' },
    { templateId: 'zoo_02', name: 'Voidwalker', cost: 1, attack: 1, range: 'Melee', type: 'Unit', keywords: ['Taunt'], description: 'Taunt', image: 'https://art.hearthstonejson.com/v1/256x/CS2_065.jpg' },
    { templateId: 'zoo_03', name: 'Abusive Sergeant', cost: 1, attack: 1, range: 'Melee', type: 'Unit', keywords: ['Battlecry'], description: 'Give a minion +2 Attack this turn.', image: 'https://art.hearthstonejson.com/v1/256x/CS2_188.jpg' },
    { templateId: 'zoo_04', name: 'Young Priestess', cost: 1, attack: 2, range: 'Mid', type: 'Unit', keywords: ['Aura'], description: 'At end of turn, give another random friendly minion +1 Health.', image: 'https://art.hearthstonejson.com/v1/256x/EX1_004.jpg' },
    { templateId: 'zoo_05', name: 'Knife Juggler', cost: 2, attack: 2, range: 'Sniper', type: 'Unit', keywords: ['Aura'], description: 'After you summon a minion, deal 1 damage to a random enemy.', image: 'https://art.hearthstonejson.com/v1/256x/NEW1_019.jpg' },
    { templateId: 'zoo_06', name: 'Dire Wolf Alpha', cost: 2, attack: 2, range: 'Melee', type: 'Unit', keywords: ['Aura'], description: 'Adjacent minions have +1 Attack.', image: 'https://art.hearthstonejson.com/v1/256x/EX1_162.jpg' },
    { templateId: 'zoo_07', name: 'Shattered Sun Cleric', cost: 3, attack: 3, range: 'Mid', type: 'Unit', keywords: ['Battlecry'], description: 'Give a friendly minion +1/+1.', image: 'https://art.hearthstonejson.com/v1/256x/EX1_019.jpg' },
    { templateId: 'zoo_08', name: 'Harvest Golem', cost: 3, attack: 2, range: 'Melee', type: 'Unit', keywords: ['Deathrattle'], description: 'Deathrattle: Summon a 2/1 Damaged Golem.', image: 'https://art.hearthstonejson.com/v1/256x/EX1_556.jpg' },
    { templateId: 'zoo_09', name: 'Defender of Argus', cost: 4, attack: 2, range: 'Mid', type: 'Unit', keywords: ['Battlecry'], description: 'Give adjacent minions +1/+1 and Taunt.', image: 'https://art.hearthstonejson.com/v1/256x/EX1_093.jpg' },
    { templateId: 'zoo_10', name: 'Doomguard', cost: 5, attack: 5, range: 'Melee', type: 'Unit', keywords: ['Charge', 'Battlecry'], description: 'Charge. Battlecry: Discard two random cards.', image: 'https://art.hearthstonejson.com/v1/256x/EX1_310.jpg' },
    // Spells
    { templateId: 'zoo_s1', name: 'Soulfire', cost: 1, attack: 0, range: 'Melee', type: 'Spell', keywords: [], description: 'Deal 4 damage. Discard a random card.', image: 'https://art.hearthstonejson.com/v1/256x/EX1_304.jpg' },
    { templateId: 'zoo_s2', name: 'Mortal Coil', cost: 1, attack: 0, range: 'Melee', type: 'Spell', keywords: [], description: 'Deal 1 damage to a minion. If it dies, draw a card.', image: 'https://art.hearthstonejson.com/v1/256x/EX1_302.jpg' },
    { templateId: 'zoo_s3', name: 'Power Overwhelming', cost: 1, attack: 0, range: 'Melee', type: 'Spell', keywords: [], description: 'Give a friendly minion +4/+4 until end of turn. Then, it dies.', image: 'https://art.hearthstonejson.com/v1/256x/EX1_316.jpg' },
];


// Helper: Get Base Stats
const getBaseStats = (templateId: string) => {
    switch (templateId) {
        case 'zoo_01': return { h: 2 }; // Flame Imp
        case 'zoo_02': return { h: 3 }; // Voidwalker
        case 'zoo_03': return { h: 1 }; // Abusive
        case 'zoo_04': return { h: 1 }; // Priestess
        case 'zoo_05': return { h: 2 }; // Juggler
        case 'zoo_06': return { h: 2 }; // Wolf
        case 'zoo_07': return { h: 2 }; // Cleric
        case 'zoo_08': return { h: 3 }; // Golem
        case 'zoo_09': return { h: 3 }; // Argus
        case 'zoo_10': return { h: 7 }; // Doomguard
        default: return { h: 1 };
    }
};

const createDeck = (): Card[] => {
    // 30 Cards: 3 copies of each of the 10 types
    const deck: Card[] = [];
    ZOO_DB.forEach(template => {
        for (let i = 0; i < 3; i++) {
            const stats = getBaseStats(template.templateId);
            deck.push({
                ...template,
                id: simpleId(),
                health: stats.h,
                baseHealth: stats.h,
                maxHealth: stats.h,
                damage: 0
            } as Card);
        }
    });
    // Shuffle
    return deck.sort(() => Math.random() - 0.5);
};

const createAgent = (index: number, team: Team, lane: LaneName, isHuman: boolean): Agent => {
    const deck = createDeck();
    const hand = deck.splice(0, 3); // Draw 3 initial cards

    return {
        id: `agent_${index}`,
        index,
        name: isHuman ? 'Player' : `AI-${index}`,
        team,
        lane,
        isHuman,
        health: 30,
        maxHealth: 30,
        mana: 1,
        maxMana: 1,
        hand,
        deck,
        graveyard: [],
        board: Array(6).fill(null),
    };
};

const createInitialState = (): GameState => ({
    agents: [
        createAgent(0, 'Blue', 'West', false),
        createAgent(1, 'Blue', 'Middle', true), // Human
        createAgent(2, 'Blue', 'East', false),
        createAgent(3, 'Red', 'West', false),
        createAgent(4, 'Red', 'Middle', false),
        createAgent(5, 'Red', 'East', false),
    ],
    turn: 1,
    phase: 'Start' as const, // Will trigger Start Turn effects immediately
    currentLane: 'Mid' as LaneName, // 0=West, 1=Mid, 2=East
    isDrawing: false,
    isGameOver: false,
    winner: null,
    events: [],
});

interface GameActions {
    startTurn: () => void;
    drawCard: (agentIndex: number) => void;
    playCard: (agentIndex: number, cardId: string, targetAgentIndex: number, slotIndex: number) => void;
    endTurn: () => void;
    switchLane: (laneIndex: LaneName) => void;
    executeAiTurn: (agentIndices: number[]) => void;

    // Event Actions
    addEvent: (event: Omit<GameEvent, 'id' | 'timestamp'>) => void;
    clearEvents: () => void;
}

export const useGameStore = create<GameState & GameActions>((set, get) => ({
    ...createInitialState(),

    startTurn: () => {
        set({ isDrawing: true, phase: 'Start' });

        // 1. All agents draw a card
        // 2. All agents gain mana (max 10)
        setTimeout(() => {
            set(state => {
                const newAgents = state.agents.map(agent => {
                    // Mana Limit 10
                    const newMaxMana = Math.min(10, agent.maxMana + 1);

                    // Draw Card with Hand Limit 10
                    let newDeck = [...agent.deck];
                    let newHand = [...agent.hand];

                    if (newDeck.length > 0) {
                        const card = newDeck.shift()!;
                        if (newHand.length < 10) {
                            newHand.push(card);
                        } else {
                            // Hand Full: Burn Card (Discard) -> Logic: Just don't add to hand.
                            // Maybe add to Graveyard? For now, just vanishes.
                        }
                    }

                    return {
                        ...agent,
                        deck: newDeck,
                        hand: newHand,
                        maxMana: newMaxMana,
                        mana: newMaxMana
                    };
                });
                return { agents: newAgents, isDrawing: false, phase: 'Action' };
            });

            // AI Execution
            const state = get();
            const turn = state.turn;
            const isBlueTurn = turn % 2 !== 0;

            if (isBlueTurn) {
                // Blue Turn: Agent 0 (AI), Agent 1 (Human), Agent 2 (AI)
                // Execute 0 and 2 immediately? Or wait for human?
                // Let's execute them immediately for now so they "set up" the board.
                get().executeAiTurn([0, 2]);
            } else {
                // Red Turn: Agents 3, 4, 5 (All AI)
                get().executeAiTurn([3, 4, 5]);
                // Auto End Turn for Red
                setTimeout(() => {
                    get().endTurn();
                }, 2000); // 2s turn duration for AI
            }

        }, 1000); // 1s animation delay for draw
    },

    drawCard: (agentIndex) => set(state => {
        const agents = [...state.agents];
        const agent = agents[agentIndex];

        if (agent.deck.length > 0) {
            const newDeck = [...agent.deck];
            const card = newDeck.shift()!;

            // Hand Limit Check
            if (agent.hand.length < 10) {
                agents[agentIndex] = { ...agent, deck: newDeck, hand: [...agent.hand, card] };
            } else {
                // Burn Logic
                agents[agentIndex] = { ...agent, deck: newDeck }; // Card removed from deck but not added to hand
            }
        }
        return { agents };
    }),

    playCard: (agentIndex, cardId, targetAgentIndex, slotIndex) => set(state => {
        const agents = [...state.agents];
        const sourceAgent = agents[agentIndex];
        const targetAgent = agents[targetAgentIndex];
        const cardIndex = sourceAgent.hand.findIndex(c => c.id === cardId);

        if (cardIndex === -1) return state; // Card not found
        const card = sourceAgent.hand[cardIndex];
        // Mana Check
        if (sourceAgent.mana < card.cost) return state;

        let discardId: string | null = null;

        // --- Logic: Spells vs Units ---
        if (card.type === 'Spell') {
            // 1. Resolve Effect
            const targetUnit = targetAgent.board[slotIndex];

            if (card.name === 'Soulfire') {
                // Deal 4
                if (targetUnit) {
                    targetUnit.damage = (targetUnit.damage || 0) + 4;
                    get().addEvent({ type: 'damage', targetAgentIndex, slotIndex, value: 4 });
                } else {
                    // Face
                    targetAgent.health -= 4;
                    get().addEvent({ type: 'damage', targetAgentIndex, slotIndex: -1, value: 4 });
                }

                // Discard Random Logic
                const otherCardIndices = sourceAgent.hand.map((_, i) => i).filter(i => i !== cardIndex);

                if (otherCardIndices.length > 0) {
                    const randomIdx = Math.floor(Math.random() * otherCardIndices.length);
                    const discardIndexInHand = otherCardIndices[randomIdx];
                    discardId = sourceAgent.hand[discardIndexInHand].id;

                    // Trigger Discard Event (Visual)
                    // Target is Source Agent
                    get().addEvent({ type: 'discard', targetAgentIndex: agentIndex, slotIndex: -1, value: 0 }); // Value 0 or Card ID ref?
                }
            }
            else if (card.name === 'Mortal Coil') {
                if (!targetUnit) return state; // Must target minion
                targetUnit.damage = (targetUnit.damage || 0) + 1;
                get().addEvent({ type: 'damage', targetAgentIndex, slotIndex, value: 1 });
                // Draw if dead
                if (targetUnit.health - targetUnit.damage <= 0) {
                    // Draw 1
                    // Need access to draw logic. We can inline concise draw.
                    if (sourceAgent.deck.length > 0) sourceAgent.hand.push(sourceAgent.deck.shift()!);
                }
            }
            else if (card.name === 'Power Overwhelming') {
                if (!targetUnit) return state; // Must target minion
                // +4/+4
                targetUnit.attack += 4;
                targetUnit.health += 4; // Max HP increase?
                targetUnit.maxHealth += 4; // Treat as buff
                // TODO: "Then it dies" trigger
            }

        } else {
            // --- Logic: Units ---
            // Constraint: Can only summon on Friendly Boards (Assist)
            if (sourceAgent.team !== targetAgent.team) return state;

            // Slot must be empty
            if (targetAgent.board[slotIndex] !== null) return state;

            // Place Unit
            const newBoard = [...targetAgent.board];
            newBoard[slotIndex] = card;
            targetAgent.board = newBoard; // Use ID reference? No, we mutated agents clone above.
            agents[targetAgentIndex] = { ...targetAgent, board: newBoard };
        }

        // --- Common: Consumptions ---
        const newHand = sourceAgent.hand.filter(c => c.id !== cardId && c.id !== discardId);

        agents[agentIndex] = {
            ...sourceAgent,
            hand: newHand,
            mana: sourceAgent.mana - card.cost
        };

        return { agents };
    }),

    endTurn: () => {
        // Trigger Combat here (Phase 1 Stub -> Real Logic)
        set({ phase: 'Combat' });

        // Resolve Combat
        const nextState = resolveCombat(get());

        // Apply Combat State
        set({ agents: nextState.agents });

        // End Combat, Next Turn
        setTimeout(() => {
            set(state => ({ turn: state.turn + 1 }));
            get().startTurn();
        }, 1000); // 1s delay to see combat results (Future: Animations)
    },

    switchLane: (laneName) => set({ currentLane: laneName }),

    executeAiTurn: (agentIndices) => {
        agentIndices.forEach(idx => {
            const state = get(); // Get fresh state for each agent
            const moves = calculateAiMoves(state, idx);
            moves.forEach(move => {
                get().playCard(idx, move.cardId, move.targetAgentIndex, move.slotIndex);
            });
        });
    },

    addEvent: (partialEvent) => set(state => ({
        events: [...state.events, { ...partialEvent, id: simpleId(), timestamp: now() }]
    })),

    clearEvents: () => set({ events: [] })
}));
