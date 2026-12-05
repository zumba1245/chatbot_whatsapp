import { useState } from "react";

interface ProductImageProps {
  src?: string;
  name: string;
  className?: string;
}

export default function ProductImage({
  src,
  name,
  className = "",
}: ProductImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br from-brand-100 via-sky-50 to-cyan-100 ${className}`}
        aria-label={`Sin imagen para ${name}`}
      >
        <div className="flex flex-col items-center gap-2 text-brand-700/70">
          <svg
            viewBox="0 0 24 24"
            className="h-10 w-10"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            aria-hidden="true"
          >
            <path d="m3 16 5.5-5.5 4 4L16 11l5 5" />
            <rect x="3" y="4" width="18" height="16" rx="2" />
            <circle cx="8.5" cy="8.5" r="1.5" />
          </svg>
          <span className="text-xs font-bold uppercase tracking-widest">
            {name.slice(0, 1) || "IV"}
          </span>
        </div>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      loading="lazy"
      className={className}
      onError={() => setFailed(true)}
    />
  );
}
