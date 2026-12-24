import {get,set} from './storage.js';export const allBanners=()=>get('banners',[]);export const saveBanners=v=>set('banners',v);
