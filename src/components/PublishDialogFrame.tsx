import type { ReactNode } from 'react';
import { CardBackBackdrop } from '@/components/CardBackBackdrop';
import { MODAL_CLOSE_CLASS, PUBLISH_DIALOG_CLASS } from '@/components/modalStyles';
import { useEscape } from '@/lib/useEscape';

export function PublishDialogFrame({ title, busy, onClose, footer, children }: { title: string; busy: boolean; onClose: () => void; footer: ReactNode; children: ReactNode }) {
  const close = () => {
    if (!busy) onClose();
  };
  useEscape(close);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="oz-fade-in absolute inset-0 pointer-events-none">
        <CardBackBackdrop opacity={0.09} />
      </div>
      <div role="dialog" aria-modal="true" aria-label={title} className={PUBLISH_DIALOG_CLASS}>
        <button onClick={close} className={`absolute top-2 right-2.5 w-7.5 h-7.5 flex items-center justify-center ${MODAL_CLOSE_CLASS}`} aria-label="Close">
          &times;
        </button>
        <div className="pt-5 px-6.5 pb-4 border-b border-navy-600">
          <h2 className="text-gold-gradient font-title font-normal text-2xl m-0 mr-8.5">{title}</h2>
        </div>
        <div className="pt-5.5 px-6.5 pb-6 flex flex-col gap-5.5">{children}</div>
        <div className="flex items-center justify-end px-6.5 py-4 border-t border-navy-600 bg-navy-950">{footer}</div>
      </div>
    </div>
  );
}
