import React, { useEffect } from 'react';

interface MobileDrawerProps {
  label: string;
  onClose: () => void;
  children: React.ReactNode;
}

export const MobileDrawer: React.FC<MobileDrawerProps> = ({ label, onClose, children }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
  <div
    className="lg:hidden fixed inset-0 z-50 flex"
    role="dialog"
    aria-modal="true"
    aria-label={label}
  >
    {children}
    <button type="button" aria-label="Close menu" onClick={onClose} className="flex-1 bg-black/50" />
  </div>
  );
};
