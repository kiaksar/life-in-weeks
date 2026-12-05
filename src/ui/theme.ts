/** Theme preference is deliberately independent of language and calendar. */
export type ThemePreference = 'light' | 'dark' | 'system'
export const THEME_STORAGE_KEY = 'life-in-weeks-theme'

export function applyTheme(preference: ThemePreference): void {
  document.documentElement.dataset.theme = preference
  document.documentElement.style.colorScheme = preference === 'system' ? 'light dark' : preference
}

/** Put this script in the document head before stylesheets to avoid a theme flash. */
export const themeBootstrapScript = `(function(){try{var t=localStorage.getItem('${THEME_STORAGE_KEY}');t=t==='light'||t==='dark'?t:'system';document.documentElement.dataset.theme=t;document.documentElement.style.colorScheme=t==='system'?'light dark':t}catch(e){document.documentElement.dataset.theme='system'}})();`

export function setTheme(preference: ThemePreference): void {
  try { localStorage.setItem(THEME_STORAGE_KEY, preference) } catch { /* Storage can be unavailable. */ }
  applyTheme(preference)
}
