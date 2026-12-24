import {get,set} from './storage.js';
export const cartItems=()=>get('cart',[]);
export const cartCount=()=>cartItems().reduce((n,x)=>n+x.quantity,0);
export const addToCart=id=>{const items=cartItems();const row=items.find(x=>x.productId===id);if(row)row.quantity++;else items.push({productId:id,quantity:1});set('cart',items);return cartCount()};
export const setQuantity=(id,quantity)=>{let items=cartItems();items=quantity<=0?items.filter(x=>x.productId!==id):items.map(x=>x.productId===id?{...x,quantity}:x);set('cart',items)};
export const clearCart=()=>set('cart',[]);
