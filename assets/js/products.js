import {get,set} from './storage.js?v=firestore-reads-fix-20270101-1';
export const allProducts=()=>get('products',[]);export const saveProducts=v=>set('products',v);export const findProduct=id=>allProducts().find(p=>String(p.id)===String(id));export const visibleProducts=()=>allProducts().filter(p=>p.status==='published');
