export const APP_CATEGORIES = ['Games', 'Social', 'Video & Music', 'Communication', 'Education', 'Productivity', 'News', 'System', 'Other'];

export const CATEGORY_COLORS = {
  Games: '#ea4335',
  Social: '#4285f4',
  'Video & Music': '#7b1fa2',
  Communication: '#34a853',
  Education: '#fbbc05',
  Productivity: '#46bdc6',
  News: '#ff6d00',
  System: '#888',
  Other: '#aaa',
};

// Family Control: Arabic display names. The English keys stay the stored values.
export const CATEGORY_LABELS_AR = {
  Games: 'ألعاب',
  Social: 'تواصل اجتماعي',
  'Video & Music': 'فيديو وموسيقى',
  Communication: 'اتصال',
  Education: 'تعليم',
  Productivity: 'إنتاجية',
  News: 'أخبار',
  System: 'النظام',
  Other: 'أخرى',
};
export const categoryLabel = (name) => CATEGORY_LABELS_AR[name] || name;
