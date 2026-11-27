import React from 'react';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'new' | 'sale' | 'bestseller' | 'outOfStock' | 'default';
  className?: string;
}

export default function Badge({ children, variant = 'default', className = '' }: BadgeProps) {
  const styles = {
    new: 'bg-black text-white',
    sale: 'bg-[#d22b2b] text-white',
    bestseller: 'bg-[#222222] text-white',
    outOfStock: 'bg-gray-200 text-gray-600',
    default: 'bg-black text-white',
  }[variant];

  return (
    <span
      className={`inline-block px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider rounded-[2px] ${styles} ${className}`}
    >
      {children}
    </span>
  );
}
