import type { Language } from '../domain/calendar'
export const dictionaries = {
  fa: { appName: 'هفته‌های زندگی', today: 'امروز', save: 'ذخیره', cancel: 'لغو', delete: 'حذف', edit: 'ویرایش', back: 'بازگشت', settings: 'تنظیمات', unavailable: 'این نما در دسترس نیست', backToGrid: 'بازگشت به هفته‌های زندگی' },
  en: { appName: 'Life in Weeks', today: 'Today', save: 'Save', cancel: 'Cancel', delete: 'Delete', edit: 'Edit', back: 'Back', settings: 'Settings', unavailable: 'This view is unavailable', backToGrid: 'Back to Life in Weeks' },
} as const
export type TranslationKey = keyof typeof dictionaries.fa
export function translate(language: Language, key: TranslationKey): string { return dictionaries[language][key] }
export function direction(language: Language): 'rtl' | 'ltr' { return language === 'fa' ? 'rtl' : 'ltr' }
export function numberText(value: number, language: Language): string { return new Intl.NumberFormat(language === 'fa' ? 'fa-IR' : 'en-US').format(value) }
