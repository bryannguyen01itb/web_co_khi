import { get } from './storage.js?v=order-lookup-v18-20261225-1';

export const allBanners = () => get('banners', []);
