export enum GameStatus {
  LOBBY = 'LOBBY',
  PLAYING = 'PLAYING',
  ENDED = 'ENDED',
}

export interface Player {
  id: string;
  name: string;
  isHost: boolean;
  hand: number[]; // The balls they hold
  lives: number;  // Optional: for tracking game score
}

export interface GameState {
  roomCode: string;
  status: GameStatus;
  players: Player[];
  playedBalls: number[]; // Balls that have been sunk
  lastAction?: string; // Description of last event for AI
}

// Message types for BroadcastChannel (Simulated P2P)
export type NetworkMessage = 
  | { type: 'JOIN'; payload: { player: Player } }
  | { type: 'SYNC_REQUEST'; payload: { fromId: string } }
  | { type: 'SYNC_STATE'; payload: { state: GameState } }
  | { type: 'START_GAME'; payload: {} }
  | { type: 'PLAY_BALL'; payload: { ballNumber: number; playerId: string } }
  | { type: 'RESET'; payload: {} };

export const TOTAL_BALLS = 15;
export const CARDS_PER_PLAYER = 5;