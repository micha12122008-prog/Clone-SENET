export interface AchievementCatalogItem {
  code: 'HOURS_10' | 'HOURS_50' | 'EARLY_SESSION' | 'DRINKS_10_SESSION';
  title: string;
  description: string;
  frameCode: string;
}

/**
 * Рівно 4 досягнення клубу відповідно до ТЗ Тижня 7.
 * Інших досягнень у системі немає.
 */
export const ACHIEVEMENT_CATALOG: readonly AchievementCatalogItem[] = [
  {
    code: 'HOURS_10',
    title: '10 годин у клубі',
    description: 'Провести 10 годин в ігрових сесіях клубу',
    frameCode: 'frame_10_hours',
  },
  {
    code: 'HOURS_50',
    title: '50 годин у клубі',
    description: 'Провести 50 годин в ігрових сесіях клубу',
    frameCode: 'frame_50_hours',
  },
  {
    code: 'EARLY_SESSION',
    title: 'Ранній старт (до 08:00)',
    description: 'Сесія почалася до 08:00',
    frameCode: 'frame_early_bird',
  },
  {
    code: 'DRINKS_10_SESSION',
    title: '10 напоїв за одну сесію',
    description: 'Замовити 10 напоїв за одну сесію',
    frameCode: 'frame_10_drinks',
  },
] as const;

export type AchievementCode = (typeof ACHIEVEMENT_CATALOG)[number]['code'];

export const ACHIEVEMENT_FRAME_MAP: Record<string, AchievementCode> = {
  frame_10_hours: 'HOURS_10',
  frame_50_hours: 'HOURS_50',
  frame_early_bird: 'EARLY_SESSION',
  frame_10_drinks: 'DRINKS_10_SESSION',
};

export const PRESET_AVATAR_FRAMES = [
  'frame_novice',
  'frame_pro_sniper',
  'frame_headshot_king',
  'frame_cyber_admin',
] as const;

export const DRINK_MENU_CATEGORIES = new Set<string>([
  'Кава',
  'Енергетики',
  'Газовані напої',
  'Чай',
]);

export const CLUB_TIMEZONE = 'Europe/Kyiv';
