import type { GameState, Agent, Card, Team } from '../types/game';

interface AiMove {
    cardId: string;
    targetAgentIndex: number;
    slotIndex: number;
}

// Lane/Neighbor Logic
const NEIGHBORS: Record<number, number[]> = {
    0: [1],       // West -> Mid
    1: [0, 2],    // Mid -> West, East
    2: [1],       // East -> Mid
    3: [4],       // Red West -> Red Mid
    4: [3, 5],    // Red Mid ...
    5: [4]
};

export function calculateAiMoves(state: GameState, agentIndex: number): AiMove[] {
    const moves: AiMove[] = [];
    const agent = state.agents[agentIndex];
    let remainingMana = agent.mana;
    const team = agent.team;

    // Simulate hand to avoid double-playing
    let simulatedHand = [...agent.hand];

    // Greedy Approach: Try to play as many cards as possible
    let moved = true;
    while (moved && remainingMana > 0 && simulatedHand.length > 0) {
        moved = false;

        // Find playable cards
        const playableCards = simulatedHand.filter(c => c.cost <= remainingMana);
        if (playableCards.length === 0) break;

        // Prioritize: Spells > Units (Simple Heuristic for Zoo)
        // Sort: Spells first, then high cost units
        playableCards.sort((a, b) => {
            if (a.type === 'Spell' && b.type !== 'Spell') return -1;
            if (a.type !== 'Spell' && b.type === 'Spell') return 1;
            return b.cost - a.cost;
        });

        const cardToPlay = playableCards[0];
        const move = findMoveForCard(state, agent, cardToPlay, team);

        if (move) {
            moves.push(move);
            remainingMana -= cardToPlay.cost;
            simulatedHand = simulatedHand.filter(c => c.id !== cardToPlay.id);
            moved = true;
        } else {
            // If we can't play this card (no targets), remove from consideration to prevent infinite loop
            simulatedHand = simulatedHand.filter(c => c.id !== cardToPlay.id);
            // Try next loop iteration with remaining cards
            moved = true;
        }
    }

    return moves;
}

function findMoveForCard(state: GameState, agent: Agent, card: Card, team: Team): AiMove | null {
    // 1. Spells
    if (card.type === 'Spell') {
        const opposingTeam = team === 'Blue' ? 'Red' : 'Blue';
        const enemies = state.agents.filter(a => a.team === opposingTeam);
        const friends = state.agents.filter(a => a.team === team);

        if (card.name === 'Soulfire') {
            // Priority 1: Lethal Face
            for (const enemy of enemies) {
                if (enemy.health <= 4) {
                    return { cardId: card.id, targetAgentIndex: enemy.index, slotIndex: 0 }; // Slot 0 for Face fallback logic? Or need specific "Face" slot? 
                    // Store logic: "if (targetUnit) ... else targetAgent.health -= 4".
                    // So we need to target an EMPTY slot or pass -1?
                    // Store logic uses `targetAgent.board[slotIndex]`. If null, hit Face.
                    // So we must find an empty slot on enemy board.
                }
            }
            // Priority 2: High Value Unit (Health > 3 or Attack > 3)
            // Iterate all enemies
            for (const enemy of enemies) {
                for (let i = 0; i < 6; i++) {
                    const unit = enemy.board[i];
                    if (unit && unit.attack >= 3) {
                        return { cardId: card.id, targetAgentIndex: enemy.index, slotIndex: i };
                    }
                }
            }
            // Priority 3: Any Unit
            for (const enemy of enemies) {
                for (let i = 0; i < 6; i++) {
                    if (enemy.board[i]) return { cardId: card.id, targetAgentIndex: enemy.index, slotIndex: i };
                }
            }
            // Priority 4: Face (Empty Lot)
            for (const enemy of enemies) {
                const emptySlot = enemy.board.findIndex(c => c === null);
                if (emptySlot !== -1) return { cardId: card.id, targetAgentIndex: enemy.index, slotIndex: emptySlot };
            }
        }
        else if (card.name === 'Mortal Coil') {
            // Find 1 HP Enemy
            for (const enemy of enemies) {
                for (let i = 0; i < 6; i++) {
                    const unit = enemy.board[i];
                    if (unit && (unit.health - unit.damage) === 1) {
                        return { cardId: card.id, targetAgentIndex: enemy.index, slotIndex: i };
                    }
                }
            }
        }
        else if (card.name === 'Power Overwhelming') {
            // Buff Friendly with Attack > 0 (ready to attack? We don't track ready yet, assume yes)
            for (const friend of friends) {
                for (let i = 0; i < 6; i++) {
                    const unit = friend.board[i];
                    if (unit) {
                        return { cardId: card.id, targetAgentIndex: friend.index, slotIndex: i };
                    }
                }
            }
        }
        return null;
    }

    // 2. Units
    // Priority: Own Board -> Front Row -> Back Row
    const ownBoard = agent.board;
    // Front Row: 0, 1, 2
    for (let i = 0; i < 3; i++) {
        if (!ownBoard[i]) return { cardId: card.id, targetAgentIndex: agent.index, slotIndex: i };
    }
    // Back Row: 3, 4, 5
    for (let i = 3; i < 6; i++) {
        if (!ownBoard[i]) return { cardId: card.id, targetAgentIndex: agent.index, slotIndex: i };
    }

    // Assist: Neighbor Boards
    const neighbors = NEIGHBORS[agent.index] || [];
    for (const neighborIdx of neighbors) {
        const neighbor = state.agents[neighborIdx];
        // Only assist same team (Already filtered by constant map logic usually, but neighbor map assumes indices are fixed)
        // Blue (0,1,2) neighbors are Blue. Red (3,4,5) neighbors are Red.

        for (let i = 0; i < 6; i++) {
            if (!neighbor.board[i]) return { cardId: card.id, targetAgentIndex: neighborIdx, slotIndex: i };
        }
    }

    return null;
}
