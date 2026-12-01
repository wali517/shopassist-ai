'use client';

import React from 'react';

function renderInlineMarkdown(text: string, darkBg = false): React.ReactNode[] {
  const tokens = text.split(
    /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\)|https?:\/\/[^\s)]+|(?:^|\s)\/(?:returns|track-order|products\/[a-z0-9-]+|category\/[a-z0-9-]+|policies\/[a-z-]+(?:#[a-z-]+)?|faq|contact|account))/gi
  );
  return tokens.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className={`font-semibold ${darkBg ? 'text-white' : 'text-black'}`}>
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className={`px-1.5 py-0.5 rounded font-mono text-[0.9em] ${
            darkBg
              ? 'bg-white/15 text-emerald-200'
              : 'bg-white border border-[#e5e5e5] text-black'
          }`}
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      const [, label, href] = linkMatch;
      const isInternal = href.startsWith('/');
      return (
        <a
          key={idx}
          href={href}
          {...(isInternal ? {} : { target: '_blank', rel: 'noopener noreferrer' })}
          className={`underline font-medium ${darkBg ? 'text-white' : 'text-black hover:text-neutral-600'}`}
        >
          {label}
        </a>
      );
    }
    if (/^https?:\/\//i.test(part)) {
      const cleanUrl = part.replace(/[.,!?;:]+$/, '');
      const trailing = part.slice(cleanUrl.length);
      return (
        <React.Fragment key={idx}>
          <a
            href={cleanUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`underline font-medium break-all ${darkBg ? 'text-white' : 'text-black hover:text-neutral-600'}`}
          >
            {cleanUrl}
          </a>
          {trailing}
        </React.Fragment>
      );
    }
    const pathMatch = part.match(/^(\s?)(\/(?:returns|track-order|products\/[a-z0-9-]+|category\/[a-z0-9-]+|policies\/[a-z-]+(?:#[a-z-]+)?|faq|contact|account))$/i);
    if (pathMatch) {
      const [, leadingSpace, path] = pathMatch;
      return (
        <React.Fragment key={idx}>
          {leadingSpace}
          <a
            href={path}
            className={`underline font-medium ${darkBg ? 'text-white' : 'text-black hover:text-neutral-600'}`}
          >
            {path}
          </a>
        </React.Fragment>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export default function FormattedMessage({
  content,
  darkBg = false,
  className = '',
}: {
  content: string;
  darkBg?: boolean;
  className?: string;
}) {
  const normalized = (content || '').replace(/ShopAssist AI AI:/g, 'ShopAssist AI:');
  const lines = normalized.split(/\r?\n/);

  return (
    <div className={`space-y-1.5 leading-relaxed ${className}`}>
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) {
          return <div key={i} className="h-1" />;
        }

        const headingMatch = trimmed.match(/^#{1,4}\s+(.+)$/);
        if (headingMatch) {
          return (
            <h4
              key={i}
              className={`font-bold text-[13px] pt-1 ${darkBg ? 'text-white' : 'text-black'}`}
            >
              {renderInlineMarkdown(headingMatch[1], darkBg)}
            </h4>
          );
        }

        const speakerMatch = trimmed.match(/^(USER|ASSISTANT|ADMIN|AI):\s*(.*)$/);
        if (speakerMatch) {
          const [, role, rest] = speakerMatch;
          const isCustomer = role === 'USER';
          return (
            <div key={i} className="pt-1">
              <span
                className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider mr-2 ${
                  isCustomer
                    ? 'bg-black text-white'
                    : 'bg-white border border-[#dcdcdc] text-[#333333]'
                }`}
              >
                {isCustomer ? 'Customer' : role}
              </span>
              <span>{renderInlineMarkdown(rest, darkBg)}</span>
            </div>
          );
        }

        const bulletMatch = trimmed.match(/^(?:•|-|\*)\s+(.+)$/);
        if (bulletMatch) {
          return (
            <div key={i} className="flex items-start gap-2 pl-1">
              <span
                className={`mt-1.5 w-1.5 h-1.5 rounded-full shrink-0 ${
                  darkBg ? 'bg-neutral-300' : 'bg-black'
                }`}
              />
              <span>{renderInlineMarkdown(bulletMatch[1], darkBg)}</span>
            </div>
          );
        }

        const numMatch = trimmed.match(/^(\d+)\.\s+(.+)$/);
        if (numMatch) {
          return (
            <div key={i} className="flex items-start gap-2 pl-1">
              <span
                className={`font-semibold shrink-0 ${
                  darkBg ? 'text-neutral-200' : 'text-black'
                }`}
              >
                {numMatch[1]}.
              </span>
              <span>{renderInlineMarkdown(numMatch[2], darkBg)}</span>
            </div>
          );
        }

        return <p key={i}>{renderInlineMarkdown(trimmed, darkBg)}</p>;
      })}
    </div>
  );
}
