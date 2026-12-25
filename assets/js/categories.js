import {get,set} from './storage.js?v=order-lookup-v18-20261225-1';export const allCategories=()=>get('categories',[]);export const saveCategories=v=>set('categories',v);
