import React from 'react';

interface BallProps {
  number: number;
  status: 'active' | 'sunk' | 'held';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  onClick?: () => void;
}

const getBallColor = (num: number) => {
  if (num === 0) return 'bg-white text-black border-gray-300'; // Cue ball
  if (num === 8) return 'bg-black text-white';
  const colors = [
    'bg-yellow-400', // 1, 9
    'bg-blue-600',   // 2, 10
    'bg-red-600',    // 3, 11
    'bg-purple-600', // 4, 12
    'bg-orange-500', // 5, 13
    'bg-green-600',  // 6, 14
    'bg-red-800',    // 7, 15
  ];
  return colors[(num - 1) % 7] + ' text-white';
};

export const Ball: React.FC<BallProps> = ({ number, status, size = 'md', onClick }) => {
  const sizeClasses = {
    sm: 'w-8 h-8 text-xs',
    md: 'w-12 h-12 text-sm',
    lg: 'w-16 h-16 text-lg',
    xl: 'w-20 h-20 text-xl',
  };

  const statusClasses = {
    active: 'opacity-100 shadow-lg cursor-pointer hover:scale-105 transition-transform',
    sunk: 'opacity-25 grayscale scale-90',
    held: 'opacity-100 ring-4 ring-white shadow-xl',
  };

  const isStripe = number > 8;

  return (
    <button
      onClick={onClick}
      disabled={status === 'sunk'}
      className={`
        rounded-full flex items-center justify-center font-bold border-2 border-black/10
        relative overflow-hidden
        ${sizeClasses[size]}
        ${statusClasses[status]}
        ${getBallColor(number)}
      `}
    >
      {isStripe && (
        <div className="absolute inset-0 bg-white/90 h-2/3 top-1/2 -translate-y-1/2 -z-0 pointer-events-none transform -rotate-12 scale-110" />
      )}
      <span className="relative z-10 drop-shadow-md font-black font-mono">
        {number}
      </span>
      {/* Shine effect */}
      <div className="absolute top-1 right-2 w-1/4 h-1/4 bg-white/40 rounded-full blur-[1px]" />
    </button>
  );
};