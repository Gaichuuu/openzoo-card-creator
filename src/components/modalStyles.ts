export const MODAL_CONTAINER_CLASS = 'relative flex flex-col md:flex-row gap-4 md:gap-7 items-center mx-4 pointer-events-none max-h-[90vh] overflow-y-auto md:overflow-visible';
export const MODAL_CARD_CLASS = 'h-[60vh] md:h-[80vh]';
export const MODAL_PANEL_CLASS = 'bg-navy-900 bg-panel-v pointer-events-auto border border-gold-600 shadow-[0_26px_60px_rgba(0,0,0,.6)]';
export const MODAL_DETAILS_CLASS = `${MODAL_PANEL_CLASS} w-full md:w-82.5 flex flex-col`;
export const MODAL_CLOSE_CLASS = 'text-gold-400 hover:text-gold-100 transition-colors text-[22px] leading-none';
export const MODAL_TITLE_STYLE = {
  backgroundImage: 'linear-gradient(180deg, #ffffff 20%, #d8d3c2 100%)',
  WebkitBackgroundClip: 'text',
  backgroundClip: 'text',
  color: 'transparent',
} as const;

export const PUBLISH_DIALOG_CLASS = 'oz-panel-in relative bg-navy-900 bg-panel-v max-w-140 w-full mx-4 border border-gold-600 shadow-[0_28px_70px_rgba(0,0,0,.65)] font-body';
export const FORM_LABEL_CLASS = 'font-title text-[11px] text-gold-400 uppercase tracking-[.16em]';
export const FORM_INPUT_CLASS = 'w-full bg-navy-950 text-white text-[15px] px-3 py-2.5';
