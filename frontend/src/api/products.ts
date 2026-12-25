import type { PageQuery, Product, ProductDetails, ProductStatus, Operation } from '../types/product';
import { ApiValidationError, json, page, request } from './http';

export { ApiValidationError };
export type { ApiFieldError } from './http';

export type CreateOperationPayload =
  | { type: 'income' | 'outcome'; quantity: number }
  | { type: 'move'; from_status: ProductStatus; to_status: ProductStatus };

export function getProducts(query: PageQuery = {}) {
  return page<Product>('products', query);
}

export async function searchProducts(searchQuery = ''): Promise<Product[]> {
  return (await getProducts({ search: searchQuery.trim() })).items;
}

export async function getProductDetails(productId: number): Promise<ProductDetails | null> {
  try {
    return await json<ProductDetails>('products/' + productId);
  } catch (err) {
    if (err instanceof ApiValidationError && err.status === 404) return null;
    throw err;
  }
}

export function getAvailableStatuses() {
  return json<ProductStatus[]>('statuses');
}

export function createProduct(name: string) {
  return json<Product>('products', 'POST', { name: name.trim() });
}

export async function deleteProduct(productId: number): Promise<void> {
  await request('products/' + productId, 'DELETE');
}

export function createProductOperation(productId: number, payload: CreateOperationPayload) {
  return json<Operation>('products/' + productId + '/operations', 'POST', payload);
}
