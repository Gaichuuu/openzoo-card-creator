import { useCallback, useEffect, useState } from 'react';

export const ACTION = 'btn-tertiary font-title uppercase text-[11px] tracking-[.07em] px-3 py-2';

export function formatDay(date: Date): string {
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export interface Flash {
  text: string;
  bad: boolean;
}

export function useFlash(): [Flash | null, (text: string, bad?: boolean) => void] {
  const [flash, setFlash] = useState<Flash | null>(null);
  const say = useCallback((text: string, bad = false) => {
    setFlash({ text, bad });
    window.setTimeout(() => setFlash((now) => (now && now.text === text ? null : now)), bad ? 5000 : 2200);
  }, []);
  return [flash, say];
}

export function useEscape(onClose: () => void): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
}
