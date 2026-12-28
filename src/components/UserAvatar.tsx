import { useEffect, useState } from 'react';

interface UserAvatarProps {
  src: string;
  name: string;
  sizeClass?: string;
  textClass?: string;
}

function getInitials(name: string): string {
  const cleaned = name.trim();
  if (!cleaned) return 'U';
  const emailPart = cleaned.includes('@') ? cleaned.split('@')[0] : cleaned;
  const parts = emailPart
    .split(/[\s._-]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return emailPart.slice(0, 2).toUpperCase();
}

export function UserAvatar({
  src,
  name,
  sizeClass = 'w-8 h-8',
  textClass = 'text-xs',
}: UserAvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  useEffect(() => {
    setFailedSrc(null);
  }, [src]);

  const showImage = Boolean(src && failedSrc !== src);

  return (
    <span
      className={`${sizeClass} rounded-full overflow-hidden shrink-0 inline-flex items-center justify-center bg-[#E8ECF1] dark:bg-[#1E293B] text-[#0F172A] dark:text-[#F1F5F9] font-display font-semibold select-none`}
    >
      {showImage ? (
        <img
          src={src}
          alt={name ? `${name} profile photo` : 'Profile photo'}
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(src)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span className={textClass}>{getInitials(name)}</span>
      )}
    </span>
  );
}
