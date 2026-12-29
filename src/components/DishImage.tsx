import { UtensilsCrossed } from 'lucide-react';
import { useState } from 'react';

interface DishImageProps {
  src: string;
  alt: string;
  className?: string;
}

export function DishImage({ src, alt, className = 'w-24 h-24 rounded-xl' }: DishImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`${className} bg-gradient-to-br from-light-surface-variant via-light-surface-container to-light-surface-container-high text-light-primary flex flex-col items-center justify-center shrink-0 p-1 text-center`}
      >
        <UtensilsCrossed className="w-5 h-5 opacity-75" aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${className} object-cover shrink-0 bg-light-surface-container`}
    />
  );
}
