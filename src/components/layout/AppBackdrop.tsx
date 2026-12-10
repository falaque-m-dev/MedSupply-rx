import React from 'react';

export const AppBackdrop: React.FC = () => (
  <>
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[3000] focus:px-4 focus:py-2 focus:rounded-xl focus:bg-[#0b2824] focus:text-white focus:text-sm focus:font-medium"
    >
      Skip to main content
    </a>

    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-0 overflow-hidden">
      <div className="absolute -top-36 -left-24 w-[520px] h-[520px] rounded-full bg-[#5a827d]/20 dark:bg-[#11423c]/60 blur-[110px]" />
      <div className="absolute top-1/4 right-0 w-[560px] h-[560px] rounded-full bg-[#eaf2ef]/75 dark:bg-[#0d332f]/55 blur-[120px]" />
      <div className="absolute -bottom-32 left-1/3 w-[600px] h-[520px] rounded-full bg-[#3f6460]/15 dark:bg-[#153b36]/55 blur-[130px]" />
    </div>
  </>
);
