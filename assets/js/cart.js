import {get,set} from './storage.js?v=order-lookup-v18-20261225-1';
export const cartItems=()=>get('cart',[]);
export const cartCount=()=>cartItems().reduce((n,x)=>n+x.quantity,0);
export const addToCart=id=>{const productId=String(id),items=cartItems(),row=items.find(x=>String(x.productId)===productId);if(row)row.quantity++;else items.push({productId,quantity:1});set('cart',items);return cartCount()};
export const setQuantity=(id,quantity)=>{const productId=String(id);let items=cartItems();if(quantity<=0)items=items.filter(x=>String(x.productId)!==productId);else if(items.some(x=>String(x.productId)===productId))items=items.map(x=>String(x.productId)===productId?{...x,productId,quantity}:x);else items.push({productId,quantity});set('cart',items)};
export const clearCart=()=>set('cart',[]);
