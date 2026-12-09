import React, { useEffect, useState } from 'react';

interface BroadcastImageProps {
  src?: string;
  alt: string;
  monogram?: string;
  category?: string;
  logoUrl?: string;
  fallbackLogoUrl?: string;
  className?: string;
}

export const BroadcastImage: React.FC<BroadcastImageProps> = ({
  src,
  alt,
  monogram = 'TV',
  category = 'Live',
  logoUrl,
  fallbackLogoUrl,
  className = 'w-full h-full object-cover',
}) => {
  const [posterFailed, setPosterFailed] = useState(false);
  const [logoIndex, setLogoIndex] = useState(0);

  useEffect(() => {
    setPosterFailed(false);
    setLogoIndex(0);
  }, [src, logoUrl, fallbackLogoUrl]);

  if (!src || posterFailed) {
    const logoCandidates = [logoUrl, fallbackLogoUrl].filter(Boolean) as string[];
    const activeLogo = logoCandidates[logoIndex];

    return (
      <div
        className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#1A1B23] via-[#262936] to-[#0037B0]/75 text-on-primary p-4 select-none"
        role="img"
        aria-label={alt}
      >
        {activeLogo ? (
          <div className="w-20 h-14 md:w-24 md:h-16 rounded-xl bg-white/95 border border-white/25 p-2 flex items-center justify-center shadow-sm mb-2">
            <img
              src={activeLogo}
              alt={alt}
              referrerPolicy="no-referrer"
              onError={() => setLogoIndex((prev) => prev + 1)}
              className="w-full h-full object-contain"
            />
          </div>
        ) : (
          <div className="w-12 h-12 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center font-headline text-headline-sm tracking-tight mb-2">
            {monogram}
          </div>
        )}
        <span className="font-mono text-mono-sm text-on-primary-container uppercase tracking-wider">
          {category} Broadcast
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setPosterFailed(true)}
      className={className}
    />
  );
};
