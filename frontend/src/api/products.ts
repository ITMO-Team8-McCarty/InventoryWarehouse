import type { Product } from '../types/product';

const MOCK_PRODUCTS: Product[] = [
  { id: 1, name: 'Стол письменный', status: 'in_stock', balance: 12 },
  { id: 2, name: 'Стул офисный', status: 'in_stock', balance: 25 },
  { id: 3, name: 'Стул', status: 'reserved', balance: 4 },
  { id: 4, name: 'Шкаф архивный', status: 'issued', balance: 2 },
  { id: 5, name: 'Лампа настольная', status: 'in_stock', balance: 18 },
];

export async function searchProducts(searchQuery: string): Promise<Product[]> {
  const trimmedQuery = searchQuery.trim();
  const url = trimmedQuery
    ? `/api/products?search=${encodeURIComponent(trimmedQuery)}`
    : '/api/products';

  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error('Ошибка ответа сервера');
    }
    const data = await response.json();
    return Array.isArray(data) ? data : data.products || [];
  } catch {
    if (!trimmedQuery) {
      return MOCK_PRODUCTS;
    }
    const lowerQuery = trimmedQuery.toLowerCase();
    return MOCK_PRODUCTS.filter((item) =>
      item.name.toLowerCase().includes(lowerQuery)
    );
  }
}
