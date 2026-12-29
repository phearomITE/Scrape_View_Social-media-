export const CONTENT_PULSE_VIEWS = [
  { id: 'overview', label: 'Overview & Analytics' },
  { id: 'matrix', label: 'Weekly Event Matrix' },
  { id: 'competitor', label: 'Competitor Intelligence' },
  { id: 'executive', label: 'Marketing Analysis' },
  { id: 'settings', label: 'Brand Settings' }
];

export function isContentPulseView(value) {
  return CONTENT_PULSE_VIEWS.some(({ id }) => id === value);
}
