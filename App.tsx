import React, { useState, useEffect, useCallback, useReducer } from 'react';
import { Player, GameState, GameStatus, NetworkMessage, TOTAL_BALLS, CARDS_PER_PLAYER } from './types';
import { comms } from './services/comms';
import { Ball } from './components/Ball';
import { AICommentator } from './components/AICommentator';
import { generateCommentary } from './services/geminiService';

// --- Initial State ---
const initialGameState: GameState = {
  roomCode: '',
  status: GameStatus.LOBBY,
  players: [],
  playedBalls: [],
  lastAction: '',
};

// --- Reducer ---
function gameReducer(state: GameState, action: NetworkMessage | { type: 'SET_STATE'; payload: GameState }): GameState {
  switch (action.type) {
    case 'SET_STATE':
      return { ...action.payload };

    case 'SYNC_STATE':
      // Merge logic: If I am host, I might ignore older states, but for simplicity in this demo, accept sync.
      return { ...action.payload.state };

    case 'JOIN':
      if (state.players.find(p => p.id === action.payload.player.id)) return state;
      return {
        ...state,
        players: [...state.players, action.payload.player]
      };

    case 'START_GAME':
      return {
        ...state,
        status: GameStatus.PLAYING,
        playedBalls: [],
        lastAction: '遊戲開始！祝好運！',
      };

    case 'PLAY_BALL':
      if (state.playedBalls.includes(action.payload.ballNumber)) return state;
      const player = state.players.find(p => p.id === action.payload.playerId);
      const playerName = player ? player.name : '未知';
      return {
        ...state,
        playedBalls: [...state.playedBalls, action.payload.ballNumber],
        lastAction: `${playerName} 打進了 ${action.payload.ballNumber} 號球！`,
      };
    
    case 'RESET':
      return {
        ...state,
        status: GameStatus.LOBBY,
        playedBalls: [],
        players: state.players.map(p => ({ ...p, hand: [] })), // Clear hands
        lastAction: '',
      };

    default:
      return state;
  }
}

export default function App() {
  // Local user state
  const [localPlayer, setLocalPlayer] = useState<Player | null>(null);
  const [joinName, setJoinName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  
  // Global game state
  const [gameState, dispatch] = useReducer(gameReducer, initialGameState);

  // --- Network Effects ---
  useEffect(() => {
    const unsubscribe = comms.subscribe((msg) => {
      if (msg.type === 'SYNC_REQUEST' && localPlayer?.isHost) {
        // Host responds to sync requests
        comms.send({ type: 'SYNC_STATE', payload: { state: gameState } });
      } else {
        // Everyone applies other updates
        // Note: In a real app, we'd filter out our own echo if needed, 
        // but BroadcastChannel usually filters self.
        dispatch(msg);
      }
    });
    return unsubscribe;
  }, [gameState, localPlayer?.isHost]);

  // --- Actions ---

  const createGame = () => {
    const newCode = Math.random().toString(36).substring(2, 8).toUpperCase();
    const hostPlayer: Player = {
      id: crypto.randomUUID(),
      name: joinName || '房主',
      isHost: true,
      hand: [],
      lives: 3,
    };
    setLocalPlayer(hostPlayer);
    
    const newState = {
      ...initialGameState,
      roomCode: newCode,
      players: [hostPlayer],
    };
    
    dispatch({ type: 'SET_STATE', payload: newState });
    // Note: BroadcastChannel doesn't fire for the sender tab usually, so we dispatch locally too.
  };

  const joinGame = () => {
    if (!joinCode) return;
    const newPlayer: Player = {
      id: crypto.randomUUID(),
      name: joinName || '玩家',
      isHost: false,
      hand: [],
      lives: 3,
    };
    setLocalPlayer(newPlayer);
    
    // Ask for state
    comms.send({ type: 'SYNC_REQUEST', payload: { fromId: newPlayer.id } });
    
    // Optimistically join locally (will be overwritten by sync if room exists)
    // Actually, we send a JOIN request. The Host will receive it, update state, and broadcast SYNC.
    comms.send({ type: 'JOIN', payload: { player: newPlayer } });
  };

  const handleStartGame = () => {
    if (!localPlayer?.isHost) return;

    // Logic: Shuffle and Deal
    const allBalls = Array.from({ length: TOTAL_BALLS }, (_, i) => i + 1);
    // Fisher-Yates Shuffle
    for (let i = allBalls.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [allBalls[i], allBalls[j]] = [allBalls[j], allBalls[i]];
    }

    // Distribute
    const updatedPlayers = gameState.players.map((p, index) => {
        const start = index * CARDS_PER_PLAYER;
        const hand = allBalls.slice(start, start + CARDS_PER_PLAYER);
        return { ...p, hand };
    });

    const newState: GameState = {
        ...gameState,
        status: GameStatus.PLAYING,
        players: updatedPlayers,
        playedBalls: [],
        lastAction: '莊家已發牌！比賽開始！',
    };

    dispatch({ type: 'SET_STATE', payload: newState });
    comms.send({ type: 'SYNC_STATE', payload: { state: newState } });
  };

  const handlePlayBall = (ballNumber: number) => {
    if (!localPlayer) return;
    
    const action: NetworkMessage = { 
      type: 'PLAY_BALL', 
      payload: { ballNumber, playerId: localPlayer.id } 
    };
    
    dispatch(action); // Local update
    comms.send(action); // Network update
  };

  const handleReset = () => {
      if(!localPlayer?.isHost) return;
      const action: NetworkMessage = { type: 'RESET', payload: {} };
      dispatch(action);
      comms.send(action);
  }

  // --- Render Helpers ---

  // Filter players to ensure we have the latest data for "me"
  const myCurrentData = gameState.players.find(p => p.id === localPlayer?.id);
  const myHand = myCurrentData?.hand || [];
  const remainingHand = myHand.filter(ball => !gameState.playedBalls.includes(ball));

  // --- Views ---

  if (!localPlayer) {
    // LANDING SCREEN
    return (
      <div className="flex flex-col items-center justify-center h-full p-6 bg-gradient-to-b from-pool-dark to-black">
        <h1 className="text-4xl md:text-6xl font-black text-pool-accent mb-2 tracking-tighter transform -rotate-2">撞球派對</h1>
        <h2 className="text-lg text-pool-felt/80 mb-12 font-mono">連線系統</h2>

        <div className="w-full max-w-xs space-y-4">
          <div>
            <label className="block text-xs uppercase font-bold text-gray-500 mb-1">你的名字</label>
            <input
              type="text"
              value={joinName}
              onChange={e => setJoinName(e.target.value)}
              placeholder="輸入名字"
              className="w-full bg-gray-800 border border-gray-700 rounded p-3 text-white focus:border-pool-accent outline-none"
            />
          </div>

          <div className="h-px bg-gray-800 my-4"></div>

          <button 
            onClick={createGame}
            disabled={!joinName}
            className="w-full bg-pool-accent text-black font-bold py-3 rounded hover:bg-yellow-300 transition disabled:opacity-50"
          >
            開新局
          </button>

          <div className="text-center text-gray-500 text-xs my-2">- 或 -</div>

          <div className="flex gap-2">
             <input
              type="text"
              value={joinCode}
              onChange={e => setJoinCode(e.target.value.toUpperCase())}
              placeholder="房間代碼"
              className="flex-1 bg-gray-800 border border-gray-700 rounded p-3 text-white focus:border-pool-accent outline-none uppercase font-mono"
            />
            <button 
              onClick={joinGame}
              disabled={!joinName || !joinCode}
              className="bg-gray-700 text-white font-bold px-6 rounded hover:bg-gray-600 disabled:opacity-50"
            >
              加入
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (gameState.status === GameStatus.LOBBY) {
    // LOBBY SCREEN
    return (
      <div className="flex flex-col h-full bg-pool-dark">
        <header className="p-4 bg-black/20 flex justify-between items-center">
          <h1 className="font-bold text-pool-accent">房間：{gameState.roomCode}</h1>
          <div className="text-xs bg-gray-800 px-2 py-1 rounded">{localPlayer.isHost ? '房主' : '玩家'}</div>
        </header>

        <div className="flex-1 flex flex-col items-center justify-center p-6 space-y-8">
           {/* Simple QR Code Display using API */}
          <div className="bg-white p-4 rounded-lg shadow-2xl">
             <img 
                src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${gameState.roomCode}`} 
                alt="Room QR" 
                className="w-48 h-48 mix-blend-multiply"
             />
          </div>
          
          <div className="w-full max-w-md bg-gray-800/50 rounded-lg p-4">
            <h3 className="text-gray-400 text-xs uppercase mb-2 font-bold">等待玩家加入 ({gameState.players.length})</h3>
            <ul className="space-y-2">
              {gameState.players.map(p => (
                <li key={p.id} className="flex items-center gap-3 p-2 bg-gray-700 rounded">
                  <div className="w-8 h-8 bg-pool-felt rounded-full flex items-center justify-center font-bold text-xs border border-pool-accent">
                    {p.name.substring(0, 2).toUpperCase()}
                  </div>
                  <span>{p.name}</span>
                  {p.isHost && <span className="ml-auto text-xs text-yellow-500">👑 房主</span>}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="p-6 bg-black/40">
           {localPlayer.isHost ? (
               <button 
                onClick={handleStartGame}
                disabled={gameState.players.length < 1}
                className="w-full bg-green-600 text-white font-bold py-4 rounded-xl text-xl shadow-lg shadow-green-900/50 hover:scale-[1.02] transition-transform active:scale-95 disabled:opacity-50 disabled:grayscale"
               >
                 發牌並開始
               </button>
           ) : (
               <div className="text-center text-gray-400 animate-pulse">
                   等待房主發牌...
               </div>
           )}
        </div>
      </div>
    );
  }

  // GAME SCREEN
  return (
    <div className="flex flex-col h-full bg-pool-felt relative">
      {/* Top Bar: Stats */}
      <div className="h-16 bg-pool-wood flex items-center justify-between px-4 shadow-lg z-20">
         <div>
             <span className="text-xs text-yellow-500 block">剩餘球數</span>
             <span className="text-xl font-bold text-white">{TOTAL_BALLS - gameState.playedBalls.length} / {TOTAL_BALLS}</span>
         </div>
         <div className="text-right">
             <span className="text-xs text-gray-300 block">{localPlayer.name}</span>
             <div className="flex gap-1 text-xs">
                 剩 {remainingHand.length} 顆球
             </div>
         </div>
      </div>

      {/* Main Board Area */}
      <div className="flex-1 overflow-y-auto p-4 pb-32">
        
        {/* My Hand Section */}
        <div className="mb-8">
            <h3 className="text-center text-pool-accent/80 text-sm font-bold uppercase tracking-widest mb-4">你的手牌（保密）</h3>
            <div className="flex flex-wrap justify-center gap-4">
                {myHand.map(num => {
                    const isPlayed = gameState.playedBalls.includes(num);
                    return (
                        <div key={num} className="flex flex-col items-center">
                            <Ball 
                                number={num} 
                                status={isPlayed ? 'sunk' : 'held'} 
                                size="lg" 
                            />
                            {isPlayed && <span className="text-red-400 text-xs font-bold mt-1">已出</span>}
                        </div>
                    );
                })}
            </div>
        </div>

        <hr className="border-white/10 my-6" />

        {/* Table / Control Pad */}
        <div>
             <h3 className="text-center text-white/50 text-xs font-bold uppercase mb-4">點擊號碼球（進球）</h3>
             <div className="grid grid-cols-5 gap-3 max-w-md mx-auto">
                 {Array.from({ length: TOTAL_BALLS }, (_, i) => i + 1).map(num => (
                     <div key={num} className="flex justify-center">
                        <Ball 
                            number={num}
                            status={gameState.playedBalls.includes(num) ? 'sunk' : 'active'}
                            size="md"
                            onClick={() => handlePlayBall(num)}
                        />
                     </div>
                 ))}
             </div>
        </div>

        {/* Players List (Mini) */}
        <div className="mt-8">
            <h4 className="text-xs font-bold text-black/40 uppercase mb-2">對手</h4>
            <div className="grid grid-cols-2 gap-2">
                {gameState.players.filter(p => p.id !== localPlayer.id).map(p => {
                    const remaining = p.hand.filter(c => !gameState.playedBalls.includes(c)).length;
                    return (
                        <div key={p.id} className="bg-black/20 rounded p-2 flex justify-between items-center">
                            <span className="text-sm font-medium">{p.name}</span>
                            <span className="text-xs bg-black/30 px-2 py-0.5 rounded text-yellow-200">剩 {remaining} 顆</span>
                        </div>
                    )
                })}
            </div>
        </div>

         {localPlayer.isHost && (
             <button onClick={handleReset} className="mt-8 w-full py-2 text-xs text-red-400 border border-red-900 rounded hover:bg-red-900/20">
                 重置遊戲
             </button>
         )}

      </div>

      {/* AI Commentary Sticky Footer */}
      <AICommentator gameState={gameState} />
    </div>
  );
}