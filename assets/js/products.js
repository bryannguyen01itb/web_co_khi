import {get,set} from './storage.js';
export const allProducts=()=>get('products',[]);export const saveProducts=v=>set('products',v);export const findProduct=id=>allProducts().find(p=>p.id===id);export const visibleProducts=()=>allProducts().filter(p=>p.status==='published');
