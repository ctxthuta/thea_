import React from 'react';
import { CustomArrowRight } from '@/components/icons/CustomIcons';

function LandingCard({ 
  title, 
  description, 
  tag = '', 
  step = '',
  actionText = 'Learn more'
}) {
  return (
    <div className="group relative flex flex-col justify-between border-t border-white/10 pt-6 transition-all duration-300">
      
      {/* Top subtle hairline glow on hover */}
      <div className="absolute -top-px inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-[#5F1F2F] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

      <div>
        {/* Monospace Eyebrow / Step Indicator */}
        {(tag || step) && (
          <div className="mb-3.5 flex items-center justify-between gap-2">
            {tag && (
              <span className="font-ds-mono text-[11px] uppercase tracking-wider text-[#f3a6b7]">
                {tag}
              </span>
            )}
            {step && (
              <span className="font-ds-mono text-xs font-semibold text-[#F1F1F0]/60">
                {step}
              </span>
            )}
          </div>
        )}

        {/* Title in TanStack Bricolage Grotesque Display font */}
        <h3 className="font-ds-display text-lg sm:text-xl font-bold text-white tracking-tight transition-colors">
          {title}
        </h3>

        {/* Description in readable body copy */}
        <p className="mt-3 text-sm sm:text-[15px] leading-relaxed text-[#F1F1F0]/75 font-light">
          {description}
        </p>
      </div>

      {/* Subtle Link / Footer Affordance */}
      <div className="mt-6 flex items-center justify-between">
        <span className="font-ds-mono text-xs uppercase tracking-wider text-[#f3a6b7] inline-flex items-center gap-1.5 transition-colors">
          <span>{actionText}</span>
          <CustomArrowRight size={13} className="transition-transform duration-200 group-hover:translate-x-1" />
        </span>
      </div>
    </div>
  );
}

export default LandingCard;