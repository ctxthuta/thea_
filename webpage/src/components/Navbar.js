'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { 
  CustomLinkedIn, 
  CustomInstagram, 
  CustomTikTok, 
  CustomMenu, 
  CustomClose, 
  CustomArrowUpRight 
} from '@/components/icons/CustomIcons';

const NAV_LINKS = [
  { href: '/about', label: 'About' },
  { href: '/#services', label: 'Services' },
  { href: '/pricing', label: 'Pricing' },
  { href: '/#faqs', label: 'FAQ' },
  { href: '/contact', label: 'Contact' },
];

const SOCIAL_LINKS = [
  { href: 'https://www.linkedin.com/company/theasolutionss', label: 'LinkedIn', Icon: CustomLinkedIn },
  { href: 'https://www.tiktok.com/@theasolutions.co?_r=1&_t=ZS-980MdkL0X9J', label: 'TikTok', Icon: CustomTikTok },
  { href: 'https://www.instagram.com/theasolutions_?igsh=ODc3ZmFrN2tkbDYw', label: 'Instagram', Icon: CustomInstagram },
];

function getDropdownVariants(reduced) {
  if (reduced) {
    return {
      hidden: { opacity: 0 },
      visible: { opacity: 1, transition: { duration: 0.01 } },
      exit: { opacity: 0, transition: { duration: 0.01 } },
    };
  }
  return {
    hidden: { opacity: 0, y: -8, scale: 0.98 },
    visible: {
      opacity: 1,
      y: 0,
      scale: 1,
      transition: {
        duration: 0.22,
        ease: [0.16, 1, 0.3, 1],
        delayChildren: 0.03,
        staggerChildren: 0.03,
      },
    },
    exit: {
      opacity: 0,
      y: -6,
      scale: 0.98,
      transition: { duration: 0.16, ease: [0.16, 1, 0.3, 1] },
    },
  };
}

function getDropdownItemVariants(reduced) {
  if (reduced) {
    return {
      hidden: { opacity: 1 },
      visible: { opacity: 1, transition: { duration: 0.01 } },
    };
  }
  return {
    hidden: { opacity: 0, y: -4 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.16, ease: 'easeOut' } },
  };
}

function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const prefersReducedMotion = useReducedMotion();
  const dropdownVariants = getDropdownVariants(prefersReducedMotion);
  const dropdownItemVariants = getDropdownItemVariants(prefersReducedMotion);

  return (
    <header className="fixed top-0 inset-x-0 z-50 px-3 sm:px-6 pt-3 pointer-events-none">
      <div className="max-w-7xl mx-auto pointer-events-auto">
        <div className="h-[60px] px-4 sm:px-6 flex items-center justify-between rounded-2xl bg-[#1A1816]/85 backdrop-blur-xl border border-white/10 shadow-[0_8px_32px_rgba(0,0,0,0.4),inset_0_1px_0_0_rgba(255,255,255,0.06)]">
          {/* Brand Logo */}
          <Link href="/" className="flex items-center gap-2.5 group shrink-0" aria-label="Thea Solutions Home">
            <Image 
              src="/dark_tranStacked_logo.png" 
              alt="Thea Solutions" 
              width={200}
              height={50}
              sizes="(max-width: 640px) 140px, 180px"
              priority
              className="h-9 sm:h-10 w-auto object-contain transition-transform group-hover:scale-[1.02]" 
            />
          </Link>

          {/* Desktop Nav Links (TanStack DS Pill Items) */}
          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1 lg:gap-1.5">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="px-3 py-1.5 text-[13px] font-medium text-[#F1F1F0]/75 hover:text-white hover:bg-white/[0.06] rounded-lg transition-colors"
              >
                {item.label}
              </Link>
            ))}
            <Link 
              href="/careers" 
              className="px-3 py-1.5 text-[13px] font-medium text-[#F1F1F0]/75 hover:text-white hover:bg-white/[0.06] rounded-lg transition-colors inline-flex items-center gap-1.5"
            >
              <span>Careers</span>
              <span className="inline-flex items-center gap-1 font-ds-mono text-[10px] uppercase tracking-wider text-[#f3a6b7]">
                <span className="size-1.5 rounded-full bg-[#e36a88]" />
                <span>Hiring</span>
              </span>
            </Link>
          </nav>

          {/* Right Actions & Socials */}
          <div className="hidden md:flex items-center gap-3">
            <div className="flex items-center gap-1 border-r border-white/10 pr-3">
              {SOCIAL_LINKS.map(({ href, label, Icon }) => (
                <Link
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  className="h-8 w-8 rounded-lg flex items-center justify-center text-[#F1F1F0]/65 hover:text-white hover:bg-white/[0.08] transition-colors"
                >
                  <Icon size={17} aria-hidden="true" />
                </Link>
              ))}
            </div>

            <Link 
              href="/#contact"
              className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold bg-[#F1F1F0] text-[#1A1816] hover:bg-white shadow-[0_1px_2px_0_rgba(0,0,0,0.15),inset_0_1px_0_0_rgba(255,255,255,0.35)] hover:-translate-y-px hover:shadow-[0_4px_14px_-2px_rgba(241,241,240,0.25)] active:translate-y-0 transition-all"
            >
              <span>Get a Quote</span>
              <CustomArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </div>

          {/* Mobile Menu Toggle Button */}
          <div className="flex md:hidden items-center gap-2">
            <Link 
              href="/#contact"
              className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold bg-[#F1F1F0] text-[#1A1816]"
            >
              Quote
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle mobile menu"
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-navigation-menu"
              className="h-9 w-9 flex items-center justify-center rounded-lg text-[#F1F1F0] hover:bg-white/[0.08] transition-colors"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={mobileMenuOpen ? 'close' : 'menu'}
                  initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, rotate: -45, scale: 0.85 }}
                  animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, rotate: 0, scale: 1 }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, rotate: 45, scale: 0.85 }}
                  transition={{ duration: prefersReducedMotion ? 0.01 : 0.14, ease: 'easeOut' }}
                  className="inline-flex items-center justify-center"
                >
                  {mobileMenuOpen ? <CustomClose size={18} aria-hidden="true" /> : <CustomMenu size={18} aria-hidden="true" />}
                </motion.span>
              </AnimatePresence>
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Menu */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              id="mobile-navigation-menu"
              variants={dropdownVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              style={{ transformOrigin: 'top center' }}
              className="relative md:hidden mt-2 rounded-2xl bg-[#1A1816]/95 backdrop-blur-2xl border border-white/10 p-4 shadow-2xl shadow-black/80 overflow-hidden"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-[#5F1F2F] to-transparent opacity-80"
              />

              <div className="space-y-1">
                {NAV_LINKS.map((item) => (
                  <motion.div key={item.href} variants={dropdownItemVariants}>
                    <Link
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className="block px-3 py-2 text-sm font-medium text-[#F1F1F0]/85 hover:text-white hover:bg-white/[0.06] rounded-xl transition-colors"
                    >
                      {item.label}
                    </Link>
                  </motion.div>
                ))}

                <motion.div variants={dropdownItemVariants}>
                  <Link 
                    href="/careers" 
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center justify-between px-3 py-2 text-sm font-medium text-[#F1F1F0]/85 hover:text-white hover:bg-white/[0.06] rounded-xl transition-colors"
                  >
                    <span>Careers</span>
                    <span className="inline-flex items-center gap-1 font-ds-mono text-[10px] uppercase tracking-wider text-[#f3a6b7]">
                      <span className="size-1.5 rounded-full bg-[#e36a88]" />
                      <span>Hiring</span>
                    </span>
                  </Link>
                </motion.div>

                <motion.div
                  variants={dropdownItemVariants}
                  className="pt-3 mt-2 border-t border-white/10 flex items-center justify-between px-2"
                >
                  <span className="font-ds-mono text-xs text-gray-400 uppercase tracking-wider">Connect</span>
                  <div className="flex gap-2">
                    {SOCIAL_LINKS.map(({ href, label, Icon }) => (
                      <Link
                        key={label}
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={label}
                        className="h-8 w-8 rounded-lg flex items-center justify-center text-[#F1F1F0]/70 hover:text-white hover:bg-white/[0.08]"
                      >
                        <Icon size={17} aria-hidden="true" />
                      </Link>
                    ))}
                  </div>
                </motion.div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
}

export default Navbar;
