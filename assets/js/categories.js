import {get,set} from './storage.js';export const allCategories=()=>get('categories',[]);export const saveCategories=v=>set('categories',v);
