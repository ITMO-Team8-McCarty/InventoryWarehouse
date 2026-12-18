export type ProductStatus = 'in_stock' | 'issued' | 'reserved';

KAN-13-product-search

export type OperationType = 'income' | 'outcome' | 'move';

export interface Operation {
  id: number;
  product_id: number;
  type: OperationType;
  quantity?: number | null;
  to_status?: ProductStatus | null;
  created_at: string;
}

main
export interface Product {
  id: number;
  name: string;
  status: ProductStatus;
  balance: number;

KAN-13-product-search
  created_at?: string;

  created_at: string;
}

export interface ProductDetails extends Product {
  operations: Operation[];
main
}

export interface JournalOperation extends Operation {
  product_name?: string;
}
