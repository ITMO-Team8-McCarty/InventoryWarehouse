import type {
  JournalOperation,
  OperationType,
  Product,
  ProductDetails,
  ProductStatus,
} from '../types/product';

export interface CreateOperationPayload {
  type: OperationType;
  quantity?: number;
  to_status?: ProductStatus;
}

export interface ApiFieldError {
  field: string;
  message: string;
}

export class ApiValidationError extends Error {
  fields: ApiFieldError[];

  constructor(message: string, fields: ApiFieldError[] = []) {
    super(message);
    this.fields = fields;
  }
}

const MOCK_DETAILS: Record<number, ProductDetails> = {
  1: {
    id: 1,
    name: 'Стол письменный',
    status: 'in_stock',
    balance: 12,
    created_at: '2026-12-01T10:15:00Z',
    operations: [
      {
        id: 103,
        product_id: 1,
        type: 'move',
        to_status: 'in_stock',
        created_at: '2026-12-10T09:00:00Z',
      },
      {
        id: 102,
        product_id: 1,
        type: 'outcome',
        quantity: 3,
        created_at: '2026-12-05T14:30:00Z',
      },
      {
        id: 101,
        product_id: 1,
        type: 'income',
        quantity: 15,
        created_at: '2026-12-01T10:20:00Z',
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

export async function getAvailableStatuses(): Promise<ProductStatus[]> {
  try {
    const response = await fetch('/api/statuses');
    if (!response.ok) {
      throw new Error('Ошибка загрузки статусов');
    }
    const data = await response.json();
    return Array.isArray(data) ? data : data.statuses || ['in_stock', 'issued', 'reserved'];
  } catch {
    return ['in_stock', 'issued', 'reserved'];
  }
}

export async function createProduct(name: string): Promise<Product> {
  const trimmedName = name.trim();
  const response = await fetch('/api/products', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: trimmedName }),
  });

  if (response.status === 400) {
    const errBody = await response.json();
    const message = errBody?.error?.message || 'Некорректное название товара';
    const fields = errBody?.error?.fields || [];
    throw new ApiValidationError(message, fields);
  }

  if (!response.ok) {
    throw new Error('Не удалось создать товар на сервере');
  }

  return response.json();
}

export async function deleteProduct(productId: number): Promise<void> {
  try {
    const response = await fetch(`/api/products/${productId}`, {
      method: 'DELETE',
    });

    if (response.status === 404) {
      throw new ApiValidationError('Товар уже был удален или не найден');
    }

    if (!response.ok) {
      throw new Error('Ошибка сервера при удалении товара');
    }
  } catch (error) {
    if (error instanceof ApiValidationError) {
      throw error;
    }
    delete MOCK_DETAILS[productId];
  }
}

export async function createProductOperation(
  productId: number,
  payload: CreateOperationPayload
): Promise<void> {
  try {
    const response = await fetch(`/api/products/${productId}/operations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (response.status === 400 || response.status === 404) {
      const errBody = await response.json();
      const message = errBody?.error?.message || 'Ошибка проверки данных';
      const fields = errBody?.error?.fields || [];
      throw new ApiValidationError(message, fields);
    }

    if (!response.ok) {
      throw new Error('Ошибка сервера при выполнении операции');
    }
  } catch (error) {
    if (error instanceof ApiValidationError) {
      throw error;
    }

    const item = MOCK_DETAILS[productId];
    if (!item) {
      throw new ApiValidationError('Выбранный товар не найден');
    }

    if (payload.type === 'outcome') {
      const qty = payload.quantity ?? 0;
      if (qty > item.balance) {
        throw new ApiValidationError(
          `Недостаточно товара на складе (доступно: ${item.balance} шт.)`,
          [{ field: 'quantity', message: `Максимум для списания: ${item.balance} шт.` }]
        );
      }
      item.balance -= qty;
    } else if (payload.type === 'income') {
      item.balance += payload.quantity ?? 0;
    } else if (payload.type === 'move' && payload.to_status) {
      if (payload.to_status === item.status) {
        throw new ApiValidationError(
          'Товар уже находится в этом статусе',
          [{ field: 'to_status', message: 'Выберите статус, отличный от текущего' }]
        );
      }
      item.status = payload.to_status;
    }

    item.operations.unshift({
      id: Date.now(),
      product_id: productId,
      type: payload.type,
      quantity: payload.type === 'move' ? null : payload.quantity,
      to_status: payload.type === 'move' ? payload.to_status : null,
      created_at: new Date().toISOString(),
    });
  }
}

export function getMockJournalOperations(): JournalOperation[] {
  const allOps: JournalOperation[] = [];
  for (const product of Object.values(MOCK_DETAILS)) {
    for (const op of product.operations) {
      allOps.push({
        ...op,
        product_name: product.name,
      });
    }
  }
  return allOps.sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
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
