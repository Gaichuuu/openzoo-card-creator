import { useEffect } from 'react';

export function useScrollLock(locked = true): void {
  useEffect(() => {
    if (!locked) return;
    const root = document.documentElement;
    const before = root.style.overflowY;
    root.style.overflowY = 'hidden';
    return () => {
      root.style.overflowY = before;
    };
  }, [locked]);
}
