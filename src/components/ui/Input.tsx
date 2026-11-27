import React from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export default function Input({ label, error, className = '', ...props }: InputProps) {
  return (
    <div className="w-full">
      {label && (
        <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1.5">
          {label}
        </label>
      )}
      <input
        className={`w-full h-11 px-3.5 text-sm bg-white border ${
          error ? 'border-red-600' : 'border-[#d4d4d4] focus:border-black'
        } rounded-[6px] outline-none transition-colors text-[#222222] placeholder-gray-400 ${className}`}
        {...props}
      />
      {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
    </div>
  );
}
