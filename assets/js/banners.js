import { get } from './storage.js?v=firestore-reads-fix-20270101-1';

export const allBanners = () => get('banners', []);
