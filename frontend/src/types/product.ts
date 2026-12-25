export type ProductStatus = 'in_stock' | 'issued' | 'reserved';
export type OperationType = 'income' | 'outcome' | 'move';
export type ReservationStatus = 'active' | 'cancelled' | 'fulfilled';

export interface Product {
  id: number;
  name: string;
  status: ProductStatus;
  balance: number;
  reserved_quantity: number;
  available: number;
  created_at: string;
}

export interface Operation {
  id: number;
  product_id: number;
  type: OperationType;
  quantity: number | null;
  from_status: ProductStatus | null;
  to_status: ProductStatus | null;
  created_at: string;
}

export interface JournalOperation extends Operation {
  product_name: string;
}

export interface ProductDetails extends Product {
  operations: JournalOperation[];
}

export interface Reservation {
  id: number;
  product_id: number;
  quantity: number;
  status: ReservationStatus;
  created_at: string;
}

export interface PageQuery {
  search?: string;
  limit?: number;
  offset?: number;
}

export interface Page<T> {
  items: T[];
  hasMore: boolean;
}
