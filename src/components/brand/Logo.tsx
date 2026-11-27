import Link from 'next/link';
import { BRAND } from '@/lib/brand';

type LogoProps = {
  /** 'dark' = black on light backgrounds, 'light' = white on dark backgrounds */
  tone?: 'dark' | 'light';
  size?: 'sm' | 'md' | 'lg';
  href?: string | null;
  className?: string;
};

const SIZES = {
  sm: { mark: 25, word: 'text-[13px] sm:text-[15px] tracking-[0.14em] sm:tracking-[0.22em]', tag: 'text-[8px] sm:text-[9px]' },
  md: { mark: 34, word: 'text-[20px] tracking-[0.22em]', tag: 'text-[10px]' },
  lg: { mark: 46, word: 'text-[28px] tracking-[0.22em]', tag: 'text-[12px]' },
};

/** Monogram mark: a shopping-bag outline with an "assist" spark inside. */
export function LogoMark({ size = 34, tone = 'dark' }: { size?: number; tone?: 'dark' | 'light' }) {
  const fg = tone === 'dark' ? '#000000' : '#ffffff';
  const bg = tone === 'dark' ? '#ffffff' : '#000000';
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <rect x="1.5" y="1.5" width="45" height="45" rx="12" fill={fg} />
      <path
        d="M15 19h18l1.6 17a2 2 0 0 1-2 2.2H15.4a2 2 0 0 1-2-2.2L15 19Z"
        stroke={bg}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path d="M18.5 19v-2.5a5.5 5.5 0 0 1 11 0V19" stroke={bg} strokeWidth="2.2" strokeLinecap="round" />
      <path
        d="M24 24.2l1.4 3.4 3.4 1.4-3.4 1.4L24 33.8l-1.4-3.4-3.4-1.4 3.4-1.4L24 24.2Z"
        fill={bg}
      />
    </svg>
  );
}

export default function Logo({ tone = 'dark', size = 'md', href = '/', className = '' }: LogoProps) {
  const s = SIZES[size];
  const color = tone === 'dark' ? 'text-black' : 'text-white';
  const content = (
    <span className={`inline-flex items-center gap-2 sm:gap-2.5 whitespace-nowrap ${color} ${className}`} aria-label={BRAND.name}>
      <LogoMark size={s.mark} tone={tone} />
      <span className="inline-flex items-baseline gap-1.5 leading-none">
        <span className={`${s.word} font-semibold`}>{BRAND.wordmark}</span>
        <span
          className={`${s.tag} font-bold tracking-[0.18em] px-1.5 py-[3px] rounded-[4px] ${
            tone === 'dark' ? 'bg-black text-white' : 'bg-white text-black'
          }`}
        >
          {BRAND.tagline}
        </span>
      </span>
    </span>
  );
  return href ? (
    <Link href={href} className="inline-flex">
      {content}
    </Link>
  ) : (
    content
  );
}
