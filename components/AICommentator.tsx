import React, { useEffect, useState } from 'react';
import { generateCommentary } from '../services/geminiService';
import { GameState } from '../types';

interface AICommentatorProps {
  gameState: GameState;
}

export const AICommentator: React.FC<AICommentatorProps> = ({ gameState }) => {
  const [commentary, setCommentary] = useState<string>("等待開球...");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (gameState.status === 'PLAYING' && gameState.lastAction) {
      setLoading(true);
      generateCommentary(gameState, gameState.lastAction)
        .then(text => {
          setCommentary(text);
          setLoading(false);
        })
        .catch(() => setLoading(false));
    }
  }, [gameState.lastAction, gameState.status, gameState.playedBalls.length]);

  return (
    <div className="fixed bottom-0 left-0 right-0 p-4 bg-black/80 backdrop-blur-md border-t border-pool-accent/30">
      <div className="flex items-start gap-3 max-w-md mx-auto">
        <div className="w-10 h-10 rounded-full bg-pool-accent flex items-center justify-center shrink-0 animate-pulse">
          <span className="text-xl">🤖</span>
        </div>
        <div className="flex-1">
          <h4 className="text-xs font-bold text-pool-accent uppercase tracking-wider mb-1">AI 賽評</h4>
          <p className={`text-sm font-medium text-white leading-snug transition-opacity duration-300 ${loading ? 'opacity-50' : 'opacity-100'}`}>
            {commentary}
          </p>
        </div>
      </div>
    </div>
  );
};