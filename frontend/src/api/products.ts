import type { Product, ProductDetails } from '../types/product';

const MOCK_DETAILS: Record<number, ProductDetails> = {
  1: {
    id: 1,
    name: 'Стол письменный',
    status: 'in_stock',
    balance: 12,
    created_at: '2026-12-01T10:15:00Z',
    operations: [
      {
        id: 101,
        product_id: 1,
        type: 'income',
        quantity: 15,
        created_at: '2026-12-01T10:20:00Z',
      },
      {
        id: 102,
        product_id: 1,
        type: 'outcome',
        quantity: 3,
        created_at: '2026-12-05T14:30:00Z',
      },
      {
        id: 103,
        product_id: 1,
        type: 'move',
        to_status: 'in_stock',
        created_at: '2026-12-10T09:00:00Z',
      },
    ],
  },
  2: {
    id: 2,
    name: 'Стул офисный',
    status: 'reserved',
    balance: 4,
    created_at: '2026-12-12T16:45:00Z',
    operations: [],
  },
  3: {
    id: 3,
    name: 'Шкаф архивный',
    status: 'issued',
    balance: 2,
    created_at: '2026-12-14T11:20:00Z',
    operations: [],
  },
};

export async function searchProducts(searchQuery = ''): Promise<Product[]> {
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
    const allProducts = Object.values(MOCK_DETAILS).map(
      ({ operations, ...product }) => product
    );
    if (!trimmedQuery) {
      return allProducts;
    }
    const lowerQuery = trimmedQuery.toLowerCase();
    return allProducts.filter((item) =>
      item.name.toLowerCase().includes(lowerQuery)
    );
  }
}

export async function getProductDetails(productId: number): Promise<ProductDetails | null> {
  try {
    const response = await fetch(`/api/products/${productId}`);
    if (response.status === 404) {
      return null;
    }
    if (!response.ok) {
      throw new Error('Ошибка загрузки карточки');
    }
    const data: ProductDetails = await response.json();
    return sortOperationsNewestFirst(data);
  } catch {
    const mockItem = MOCK_DETAILS[productId];
    if (!mockItem) {
      return null;
    }
    return sortOperationsNewestFirst(mockItem);
  }
}

function sortOperationsNewestFirst(details: ProductDetails): ProductDetails {
  const sortedOps = [...(details.operations || [])].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
  return {
    ...details,
    operations: sortedOps,
  };
}
