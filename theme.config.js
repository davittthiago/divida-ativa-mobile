/** @type {const} */
const themeColors = {
  primary: { light: '#1A56DB', dark: '#3F83F8' },
  background: { light: '#F3F4F6', dark: '#111827' },
  surface: { light: '#FFFFFF', dark: '#1F2937' },
  foreground: { light: '#111928', dark: '#F9FAFB' },
  muted: { light: '#6B7280', dark: '#9CA3AF' },
  border: { light: '#E5E7EB', dark: '#374151' },
  success: { light: '#057A55', dark: '#31C48D' },
  warning: { light: '#C27803', dark: '#FACA15' },
  error: { light: '#E02424', dark: '#F98080' },
  // Fases específicas
  phaseNotified: { light: '#C27803', dark: '#FACA15' },
  phaseInstallment: { light: '#1A56DB', dark: '#3F83F8' },
  phasePaid: { light: '#057A55', dark: '#31C48D' },
  phaseLegal: { light: '#D03801', dark: '#FF8A4C' },
  phaseProtested: { light: '#E02424', dark: '#F98080' },
  phasePending: { light: '#6B7280', dark: '#9CA3AF' },
};

module.exports = { themeColors };
