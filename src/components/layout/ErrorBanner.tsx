import React from 'react';

export const ErrorBanner: React.FC<{ message: string; onDismiss: () => void }> = ({
  message,
  onDismiss,
}) => (
  <div
    role="alert"
    aria-live="polite"
    className="p-3.5 bg-rose-50/90 dark:bg-rose-950/70 backdrop-blur-md border border-rose-200 dark:border-rose-800 rounded-2xl text-xs text-rose-800 dark:text-rose-200 flex items-center justify-between"
  >
    <span>{message}</span>
    <button type="button" onClick={onDismiss} className="font-medium underline">
      Dismiss
    </button>
  </div>
);
