import { useEffect } from 'react';

export function useScrollLock(locked = true): void {
  useEffect(() => {
    if (!locked) return;
    const root = document.documentElement;
    root.style.overflowY = 'hidden';
    return () => {
      root.style.overflowY = '';
    };
  }, [locked]);
}
