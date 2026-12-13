export type ProductStatus = 'in_stock' | 'issued' | 'reserved';

export interface Product {
  id: number;
  name: string;
  status: ProductStatus;
  balance: number;
  created_at?: string;
}
