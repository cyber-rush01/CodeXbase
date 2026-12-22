import { Hexagon } from 'lucide-react';
import { useState } from 'react';

interface RelicImageProps {
  src: string;
  alt: string;
  name: string;
  muted?: boolean;
}

export function RelicImage({ src, alt, name, muted = false }: RelicImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[#09090B] dark:bg-[#020103] text-zinc-400">
        <Hexagon className="h-12 w-12 text-[#E11D48]" strokeWidth={1.5} />
        <span className="font-display text-xs font-medium text-zinc-300">{name}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`h-full w-full object-cover transition-opacity ${
        muted ? 'opacity-45 grayscale' : 'opacity-100'
      }`}
    />
  );
}
