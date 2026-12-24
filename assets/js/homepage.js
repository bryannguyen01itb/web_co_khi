import {get,set} from './storage.js';export const getSections=()=>get('homepage',[]);export const saveSections=v=>set('homepage',v);
