import { get, set } from './storage.js?v=firestore-reads-fix-20270101-1';

const defaultSections = [
  { id: 'home-new-arrivals', title: 'Hàng mới về', type: 'new', enabled: true },
  { id: 'home-featured', title: 'Sản phẩm nổi bật', type: 'featured', enabled: true }
];

export const getSections = () => {
  const configured = get('homepage', []);
  const sections = Array.isArray(configured) ? configured.filter(section => section.type !== 'bestselling' && section.title !== 'Dụng cụ bán chạy') : [];
  const existingTypes = new Set(sections.map(section => section.type));
  return [...sections, ...defaultSections.filter(section => !existingTypes.has(section.type))];
};

export const saveSections = value => set('homepage', value);
