'use client';

import React from 'react';

export function SoundWave({ active = false, color = 'bg-white' }: { active?: boolean; color?: string }) {
  const delays = ['0ms', '150ms', '300ms', '100ms', '250ms'];
  const heights = ['h-2.5', 'h-4', 'h-3.5', 'h-4', 'h-2.5'];

  return (
    <span className="inline-flex items-end gap-0.5 h-4" aria-hidden="true">
      {delays.map((delay, i) => (
        <span
          key={i}
          style={{ animationDelay: delay }}
          className={`w-0.5 rounded-full ${color} ${heights[i]} ${
            active ? 'animate-sound-bar' : 'opacity-60 scale-y-50'
          }`}
        />
      ))}
    </span>
  );
}
