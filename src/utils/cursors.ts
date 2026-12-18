export type CursorPresetId =
  | 'system'
  | 'gta5-arrow'
  | 'gta5-hand'
  | 'turtle'
  | 'frog'
  | 'seal'
  | 'pixel-sword'
  | 'pixel-hand'
  | 'neon-cyan'
  | 'cat-paw'
  | 'magic-wand'
  | 'crosshair-pro'
  | 'banana'
  | 'pizza'
  | 'rocket'
  | 'syringe';

export interface CursorPreset {
  id: CursorPresetId;
  labelRu: string;
  labelUk: string;
  hotspotX: number;
  hotspotY: number;
  fallback: 'auto' | 'pointer';
  svg: string | null;
}

function svgToDataUri(svg: string): string {
  return `url("data:image/svg+xml,${encodeURIComponent(svg.trim())}")`;
}

export const CURSOR_PRESETS: CursorPreset[] = [
  {
    id: 'system',
    labelRu: 'Системный (по умолчанию)',
    labelUk: 'Системний (за замовчуванням)',
    hotspotX: 0,
    hotspotY: 0,
    fallback: 'auto',
    svg: null,
  },
  {
    id: 'gta5-arrow',
    labelRu: 'GTA 5 — Стрелка браузера',
    labelUk: 'GTA 5 — Стрілка браузера',
    hotspotX: 4,
    hotspotY: 3,
    fallback: 'auto',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M5 3L5 25L10.5 19.5L15 28L18.5 26.2L14 17.5L22 17.5L5 3Z" fill="#FFFFFF" stroke="#000000" stroke-width="2.2" stroke-linejoin="round"/></svg>`,
  },
  {
    id: 'gta5-hand',
    labelRu: 'GTA 5 — Рука из браузера',
    labelUk: 'GTA 5 — Рука з браузера',
    hotspotX: 14,
    hotspotY: 3,
    fallback: 'pointer',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M13 3C13 1.8 16 1.8 16 3V13H17.5C18.8 13 19.5 13.8 19.5 15V14.5C20.8 14.5 21.5 15.3 21.5 16.5V17.5H22.2C23.4 17.5 24 18.2 24 19.5V23.5C24 27 21 29.5 17 29.5H13.5C10.5 29.5 8.5 27.5 7.5 24.5L5.2 18.8C4.8 17.7 5.5 16.7 6.5 16.6C7.6 16.5 8.5 17.2 9.2 18.5L10 20V14C10 12.8 12.8 12.8 13 14V3Z" fill="#FFFFFF" stroke="#000000" stroke-width="2" stroke-linejoin="round"/><line x1="13" y1="15" x2="13" y2="20" stroke="#000000" stroke-width="1.5" stroke-linecap="round"/><line x1="16" y1="15" x2="16" y2="20" stroke="#000000" stroke-width="1.5" stroke-linecap="round"/></svg>`,
  },
  {
    id: 'turtle',
    labelRu: 'Черепашка',
    labelUk: 'Черепашка',
    hotspotX: 16,
    hotspotY: 16,
    fallback: 'auto',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><circle cx="24" cy="14" r="4" fill="#7AD691" stroke="#0F4C29" stroke-width="1.6"/><circle cx="25" cy="13.2" r="1" fill="#000"/><path d="M6 20C6 13 10.5 8 15.5 8C20.5 8 24 13 24 20H6Z" fill="#1F8A5B" stroke="#0F4C29" stroke-width="1.8"/><path d="M15 8L12 13L15 18L18 13L15 8Z" fill="#34B379" stroke="#0F4C29" stroke-width="1.2"/><rect x="9" y="20" width="3" height="4" rx="1.5" fill="#70C486" stroke="#0F4C29" stroke-width="1.3"/><rect x="18" y="20" width="3" height="4" rx="1.5" fill="#70C486" stroke="#0F4C29" stroke-width="1.3"/></svg>`,
  },
  {
    id: 'frog',
    labelRu: 'Лягушка',
    labelUk: 'Жабка',
    hotspotX: 16,
    hotspotY: 16,
    fallback: 'auto',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><ellipse cx="16" cy="19" rx="10" ry="7.5" fill="#38B764" stroke="#0F4C29" stroke-width="1.8"/><circle cx="10.5" cy="11" r="4" fill="#38B764" stroke="#0F4C29" stroke-width="1.6"/><circle cx="21.5" cy="11" r="4" fill="#38B764" stroke="#0F4C29" stroke-width="1.6"/><circle cx="10.5" cy="11" r="2.2" fill="#FFF"/><circle cx="21.5" cy="11" r="2.2" fill="#FFF"/><circle cx="10.8" cy="11" r="1.2" fill="#000"/><circle cx="21.2" cy="11" r="1.2" fill="#000"/><path d="M11.5 17.5C13.5 19.5 18.5 19.5 20.5 17.5" stroke="#0F4C29" stroke-width="1.6" stroke-linecap="round"/></svg>`,
  },
  {
    id: 'seal',
    labelRu: 'Тюлень',
    labelUk: 'Тюлень',
    hotspotX: 16,
    hotspotY: 16,
    fallback: 'auto',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><ellipse cx="16" cy="18" rx="11" ry="8" fill="#9BB4CC" stroke="#1E293B" stroke-width="1.8"/><circle cx="19" cy="14" r="1.8" fill="#141B1F"/><circle cx="24" cy="14" r="1.8" fill="#141B1F"/><ellipse cx="22" cy="17.5" rx="3" ry="2" fill="#E6EFF7"/><ellipse cx="22" cy="16.5" rx="1.2" ry="0.9" fill="#1E293B"/></svg>`,
  },
  {
    id: 'syringe',
    labelRu: 'Шприц (медицинский)',
    labelUk: 'Шприц (медичний)',
    hotspotX: 3,
    hotspotY: 3,
    fallback: 'auto',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><line x1="3" y1="3" x2="10" y2="10" stroke="#64748B" stroke-width="2" stroke-linecap="round"/><path d="M9 12L12 9L23 20L20 23L9 12Z" fill="#E0F2FE" stroke="#0F172A" stroke-width="1.6" stroke-linejoin="round"/><path d="M13 16L16 13L21 18L18 21L13 16Z" fill="#38BDF8"/><line x1="19" y1="24" x2="24" y2="19" stroke="#0F172A" stroke-width="2" stroke-linecap="round"/><line x1="22" y1="22" x2="27" y2="27" stroke="#0F172A" stroke-width="2.2" stroke-linecap="round"/><line x1="25" y1="29" x2="29" y2="25" stroke="#0F172A" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  },
  {
    id: 'pixel-sword',
    labelRu: 'Пиксельный меч',
    labelUk: 'Піксельний меч',
    hotspotX: 4,
    hotspotY: 4,
    fallback: 'auto',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M4 4H10V7H13V10H16V13H19V16H22V19H25V22H28V25H25V28H22V25H19V22H16V19H13V16H10V13H7V10H4V4Z" fill="#38BDF8" stroke="#0F172A" stroke-width="1.5"/><rect x="17" y="19" width="8" height="3" transform="rotate(-45 17 19)" fill="#F59E0B" stroke="#0F172A" stroke-width="1.2"/><rect x="22" y="22" width="5" height="5" fill="#92400E" stroke="#0F172A" stroke-width="1.3"/></svg>`,
  },
  {
    id: 'pixel-hand',
    labelRu: 'Пиксельная рука',
    labelUk: 'Піксельна рука',
    hotspotX: 11,
    hotspotY: 3,
    fallback: 'pointer',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M11 3H15V13H18V11H21V13H24V15H26V23H23V27H11V24H8V21H5V17H8V15H11V3Z" fill="#FFFFFF" stroke="#000000" stroke-width="2"/></svg>`,
  },
  {
    id: 'neon-cyan',
    labelRu: 'Неоновый кибер-курсор',
    labelUk: 'Неоновий кібер-курсор',
    hotspotX: 4,
    hotspotY: 3,
    fallback: 'auto',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M5 3L25 14L15 17L12 27L5 3Z" fill="#06B6D4" stroke="#ECFEFF" stroke-width="2" stroke-linejoin="round"/></svg>`,
  },
  {
    id: 'cat-paw',
    labelRu: 'Кошачья лапка',
    labelUk: 'Котяча лапка',
    hotspotX: 16,
    hotspotY: 12,
    fallback: 'pointer',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><ellipse cx="16" cy="21" rx="7" ry="6" fill="#FDE68A" stroke="#78350F" stroke-width="1.8"/><circle cx="9" cy="12" r="2.8" fill="#FDE68A" stroke="#78350F" stroke-width="1.6"/><circle cx="14" cy="9" r="2.8" fill="#FDE68A" stroke="#78350F" stroke-width="1.6"/><circle cx="19" cy="9" r="2.8" fill="#FDE68A" stroke="#78350F" stroke-width="1.6"/><circle cx="23" cy="12" r="2.8" fill="#FDE68A" stroke="#78350F" stroke-width="1.6"/><ellipse cx="16" cy="21.5" rx="3.8" ry="3" fill="#FDA4AF"/></svg>`,
  },
  {
    id: 'magic-wand',
    labelRu: 'Волшебная палочка',
    labelUk: 'Чарівна паличка',
    hotspotX: 5,
    hotspotY: 5,
    fallback: 'pointer',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><line x1="9" y1="9" x2="27" y2="27" stroke="#6D28D9" stroke-width="4" stroke-linecap="round"/><line x1="9" y1="9" x2="14" y2="14" stroke="#EDE9FE" stroke-width="3" stroke-linecap="round"/><path d="M8 2L9.5 6L13.5 7.5L9.5 9L8 13L6.5 9L2.5 7.5L6.5 6L8 2Z" fill="#FBBF24" stroke="#92400E" stroke-width="1.2"/></svg>`,
  },
  {
    id: 'crosshair-pro',
    labelRu: 'Прицел (FPS Crosshair)',
    labelUk: 'Приціл (FPS Crosshair)',
    hotspotX: 16,
    hotspotY: 16,
    fallback: 'auto',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><circle cx="16" cy="16" r="9" fill="none" stroke="#10B981" stroke-width="2"/><circle cx="16" cy="16" r="2" fill="#EF4444"/><line x1="16" y1="3" x2="16" y2="9" stroke="#10B981" stroke-width="2"/><line x1="16" y1="23" x2="16" y2="29" stroke="#10B981" stroke-width="2"/><line x1="3" y1="16" x2="9" y2="16" stroke="#10B981" stroke-width="2"/><line x1="23" y1="16" x2="29" y2="16" stroke="#10B981" stroke-width="2"/></svg>`,
  },
  {
    id: 'banana',
    labelRu: 'Банан',
    labelUk: 'Банан',
    hotspotX: 7,
    hotspotY: 7,
    fallback: 'pointer',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M7 6C7 17 15 26 26 25C22 21 15 15 12 6H7Z" fill="#FACC15" stroke="#854D0E" stroke-width="2" stroke-linejoin="round"/><rect x="6" y="4" width="5" height="3" rx="1" fill="#78350F"/></svg>`,
  },
  {
    id: 'pizza',
    labelRu: 'Кусочек пиццы',
    labelUk: 'Шматочок піци',
    hotspotX: 6,
    hotspotY: 6,
    fallback: 'pointer',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M5 6L27 14L15 28L5 6Z" fill="#FDE047" stroke="#9A3412" stroke-width="2" stroke-linejoin="round"/><path d="M27 14L15 28L18 30L30 16L27 14Z" fill="#EA580C" stroke="#9A3412" stroke-width="1.5" stroke-linejoin="round"/><circle cx="13" cy="14" r="2.2" fill="#DC2626"/><circle cx="19" cy="17" r="2" fill="#DC2626"/><circle cx="15" cy="21" r="1.8" fill="#DC2626"/></svg>`,
  },
  {
    id: 'rocket',
    labelRu: 'Ракета',
    labelUk: 'Ракета',
    hotspotX: 5,
    hotspotY: 5,
    fallback: 'pointer',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M6 6C14 6 22 12 26 20L20 26C12 22 6 14 6 6Z" fill="#F8FAFC" stroke="#0F172A" stroke-width="2" stroke-linejoin="round"/><path d="M6 6L13 8L8 13L6 6Z" fill="#EF4444"/><circle cx="15" cy="15" r="2.8" fill="#38BDF8" stroke="#0F172A" stroke-width="1.5"/><path d="M22 22L27 27" stroke="#F97316" stroke-width="3" stroke-linecap="round"/></svg>`,
  },
];

export function getCursorCssValue(
  presetId: string | undefined,
  mode: 'default' | 'pointer'
): string {
  const fallback = mode === 'pointer' ? 'pointer' : 'auto';
  if (!presetId || presetId === 'system') {
    return fallback;
  }
  const preset = CURSOR_PRESETS.find((p) => p.id === presetId);
  if (!preset || !preset.svg) {
    return fallback;
  }
  return `${svgToDataUri(preset.svg)} ${preset.hotspotX} ${preset.hotspotY}, ${fallback}`;
}

export function applyCursorStyles(
  cursorDefault?: string,
  cursorPointer?: string
): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.style.setProperty(
    '--vt-cursor-default',
    getCursorCssValue(cursorDefault, 'default')
  );
  root.style.setProperty(
    '--vt-cursor-pointer',
    getCursorCssValue(cursorPointer, 'pointer')
  );
}
