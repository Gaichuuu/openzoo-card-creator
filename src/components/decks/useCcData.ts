import { useCallback, useEffect, useState } from 'react';
import { loadCryptidClash, type CcData } from '@/lib/cryptidClash';

export function useCcData(): { data: CcData | null; error: string; retry: () => void } {
  const [data, setData] = useState<CcData | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let stale = false;
    loadCryptidClash()
      .then((d) => {
        if (!stale) setData(d);
      })
      .catch((e: unknown) => {
        console.warn('Cryptid Clash cards failed to load:', e);
        if (!stale) setError('The cards could not be loaded.');
      });
    return () => {
      stale = true;
    };
  }, [attempt]);
  const retry = useCallback(() => {
    setError('');
    setAttempt((n) => n + 1);
  }, []);
  return { data, error, retry };
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const box = document.createElement('textarea');
      box.value = text;
      box.style.position = 'fixed';
      box.style.opacity = '0';
      document.body.appendChild(box);
      box.select();
      const done = document.execCommand('copy');
      box.remove();
      return done;
    } catch {
      return false;
    }
  }
}
