import { get, set, uid } from './storage.js?v=firestore-reads-fix-20270101-1';

const STORAGE_KEY = 'productReviews';

export function getProductReviews(productId) {
  return get(STORAGE_KEY, []).filter(review => review.productId === productId);
}

export function addProductReview(productId, { name, phone, rating, comment }) {
  const review = {
    id: uid(),
    productId,
    name: String(name).trim(),
    phone: String(phone).trim(),
    rating: Number(rating),
    comment: String(comment).trim(),
    createdAt: new Date().toISOString()
  };
  set(STORAGE_KEY, [...get(STORAGE_KEY, []), review]);
  return review;
}
