import React, { useEffect, useState } from 'react';
import { Channel } from '../types/iptv';

interface ChannelMonogramProps {
  channel: Channel;
  size?: 'sm' | 'md' | 'lg';
  active?: boolean;
}

export const ChannelMonogram: React.FC<ChannelMonogramProps> = ({
  channel,
  size = 'md',
  active = false,
}) => {
  const [srcIndex, setSrcIndex] = useState<number>(0);

  useEffect(() => {
    setSrcIndex(0);
  }, [channel.id, channel.logoUrl, channel.fallbackLogoUrl]);

  const sizeClass =
    size === 'sm'
      ? 'w-9 h-9 text-label-sm'
      : size === 'lg'
        ? 'w-12 h-12 text-title-md'
        : 'w-10 h-10 text-label-lg';

  const toneClass = active
    ? 'bg-primary text-on-primary'
    : channel.monogramTone === 'primary'
      ? 'bg-primary text-on-primary'
      : channel.monogramTone === 'primary-soft'
        ? 'bg-primary-soft text-on-primary-soft'
        : channel.monogramTone === 'secondary-soft'
          ? 'bg-secondary-soft text-on-secondary-soft'
          : 'bg-surface-container text-on-surface';

  const candidates = [channel.logoUrl, channel.fallbackLogoUrl].filter(Boolean) as string[];
  const activeSrc = candidates[srcIndex];

  if (activeSrc) {
    return (
      <div
        className={`${sizeClass} rounded-md bg-white border ${
          active ? 'border-primary ring-1 ring-primary/30' : 'border-outline-variant'
        } flex items-center justify-center overflow-hidden shrink-0 p-1`}
      >
        <img
          src={activeSrc}
          alt={`${channel.name} logo`}
          referrerPolicy="no-referrer"
          onError={() => setSrcIndex((prev) => prev + 1)}
          className="w-full h-full object-contain"
        />
      </div>
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-md ${toneClass} flex items-center justify-center font-headline shrink-0 select-none`}
    >
      {channel.monogram}
    </div>
  );
};
