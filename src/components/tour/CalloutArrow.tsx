import React from 'react';
import { CalloutPosition } from './calloutPosition';

const BASE =
  'absolute w-3 h-3 rotate-45 bg-white/95 dark:bg-[#0d1f1d]/95 border-teal-500/35 dark:border-teal-400/35';

export const CalloutArrow: React.FC<{ pos: CalloutPosition }> = ({ pos }) => {
  switch (pos.side) {
    case 'bottom':
      return (
        <span aria-hidden="true" style={{ left: pos.arrowOffset - 6 }} className={`${BASE} -top-[7px] border-l border-t`} />
      );
    case 'top':
      return (
        <span aria-hidden="true" style={{ left: pos.arrowOffset - 6 }} className={`${BASE} -bottom-[7px] border-r border-b`} />
      );
    case 'right':
      return (
        <span aria-hidden="true" style={{ top: pos.arrowOffset - 6 }} className={`${BASE} -left-[7px] border-l border-b`} />
      );
    default:
      return (
        <span aria-hidden="true" style={{ top: pos.arrowOffset - 6 }} className={`${BASE} -right-[7px] border-r border-t`} />
      );
  }
};
