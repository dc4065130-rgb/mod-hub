import {useState} from 'react';

interface AppIconProps {
  src?: string;
  name: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  scale?: number;
  accentHue?: string;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AppIconProps['size']>, string> = {
  xs: 'h-9 w-9 rounded-[10px] text-xs',
  sm: 'h-12 w-12 rounded-[13px] text-sm',
  md: 'h-14 w-14 rounded-[15px] text-base',
  lg: 'h-[68px] w-[68px] rounded-[18px] text-xl',
  xl: 'h-20 w-20 rounded-[20px] text-2xl',
  '2xl': 'h-[76px] w-[76px] sm:h-[84px] sm:w-[84px] rounded-[20px] text-2xl',
};

export function AppIcon({
  src,
  name,
  size = 'md',
  scale = 1,
  accentHue = '#FACC15',
  className = '',
}: AppIconProps) {
  const [failed, setFailed] = useState(false);
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  const showImage = Boolean(src) && !failed;

  return (
    <div
      className={`relative shrink-0 overflow-hidden bg-[#161F33] ring-1 ring-white/[0.1] shadow-lg shadow-black/35 flex items-center justify-center ${SIZE_CLASSES[size]} ${className}`}
    >
      {showImage ? (
        <img
          src={src}
          alt={`${name} icon`}
          referrerPolicy="no-referrer"
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          style={scale > 1 ? {transform: `scale(${scale})`} : undefined}
          className="h-full w-full object-cover transition-transform duration-200"
        />
      ) : (
        <div
          className="flex h-full w-full items-center justify-center font-bold tracking-tight text-amber-100 select-none"
          style={{
            background: `linear-gradient(135deg, ${accentHue}44 0%, #161F33 58%, #0A0E17 100%)`,
          }}
        >
          <span>{initials || 'M'}</span>
        </div>
      )}
    </div>
  );
}
