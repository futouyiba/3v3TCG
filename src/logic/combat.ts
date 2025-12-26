import type { GameState, Agent, Card, Team } from '../types/game';

// Lane Mapping: Blue Agent Index -> Red Agent Index
const LANE_OPPONENTS: Record<number, number> = {
    0: 3,
    1: 4,
    2: 5,
    3: 0,
    4: 1,
    5: 2
};

export function resolveCombat(state: GameState): GameState {
    const newState = JSON.parse(JSON.stringify(state)); // Deep copy for immutability
    const activeTeam: Team = (state.turn % 2 !== 0) ? 'Blue' : 'Red'; // Odd turns = Blue, Even = Red (Simplified)

    // Identify Attackers
    const attackers = newState.agents.filter((a: Agent) => a.team === activeTeam);

    attackers.forEach((attacker: Agent) => {
        const defenderId = LANE_OPPONENTS[attacker.index];
        const defender = newState.agents[defenderId];

        if (defender) {
            resolveLaneCombat(attacker, defender);
        }
    });

    // Clean up dead units
    newState.agents = newState.agents.map((agent: Agent) => ({
        ...agent,
        board: agent.board.map(card => {
            // Check if dead
            if (card && (card.health - card.damage <= 0)) {
                return null; // Remove dead card
            }
            return card;
        })
    }));

    return newState;
}

function resolveLaneCombat(attacker: Agent, defender: Agent) {
    // Iterate attacker's board slots: Front Row (0-2) then Back Row (3-5)
    // Order: 0, 1, 2, 3, 4, 5
    for (let i = 0; i < 6; i++) {
        const card = attacker.board[i];
        if (!card) continue;

        // Skip if 0 attack
        if (card.attack <= 0) continue;

        // Find Target
        const targetSlot = findTarget(card, i, defender);

        if (targetSlot === -1) {
            // Face Hit!
            defender.health -= card.attack;
        } else {
            // Minion Hit
            const targetMinion = defender.board[targetSlot];
            if (targetMinion) {
                // Deal Damage
                targetMinion.damage = (targetMinion.damage || 0) + card.attack;

                // Recoil Damage (Optional? Usually in Hearthstone, yes. In simple Auto-Battlers, maybe not. Let's add recoil)
                // card.damage = (card.damage || 0) + targetMinion.attack;
            }
        }
    }
}

function findTarget(_attackerCard: Card, attackerSlot: number, defender: Agent): number {
    const board = defender.board;

    // 1. Check Taunt (Global for the board)
    const tauntSlots = board.map((c, i) => (c && c.keywords?.includes('Taunt')) ? i : -1).filter(i => i !== -1);

    if (tauntSlots.length > 0) {
        // If multiple taunts, pick one. Simple: Pick first found. Or Random.
        // Let's pick 'closest' index to attacker slot for deterministic behavior?
        // Or just the first one.
        return tauntSlots[0];
    }

    // 2. Logic based on Range
    // Melee: Must hit Front Row (0-2) if exists.
    // Sniper: Can hit Back Row directly?

    // Simplification for Phase 1:
    // Priority:
    // 1. Front Row, Same Column
    // 2. Front Row, Adjacent
    // 3. Front Row, Any
    // 4. Back Row (Same logic)

    // Columns: 0/3 (Left), 1/4 (Mid), 2/5 (Right)
    const col = attackerSlot % 3;

    // Check Front Row (0, 1, 2)
    const frontSlots = [0, 1, 2];
    // Filter occupied
    const occupiedFront = frontSlots.filter(i => board[i] !== null);

    if (occupiedFront.length > 0) {
        // Attack front row.
        // Try same column
        if (board[col]) return col;
        // Try any front
        return occupiedFront[0];
    }

    // If Front Row Empty

    // Check Back Row (3, 4, 5)
    // Same logic
    const backSlots = [3, 4, 5];
    const occupiedBack = backSlots.filter(i => board[i] !== null);

    if (occupiedBack.length > 0) {
        const backCol = col + 3;
        if (board[backCol]) return backCol;
        return occupiedBack[0];
    }

    // No minions -> Face (-1)
    return -1;
}
