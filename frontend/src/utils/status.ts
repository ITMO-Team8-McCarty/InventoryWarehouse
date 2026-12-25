import type { Operation, ProductStatus } from '../types/product';

export const statusNames: Record<ProductStatus, string> = {
  in_stock: 'На складе',
  issued: 'Выдано',
  reserved: 'В резерве',
};

export function transition(op: Pick<Operation, 'from_status' | 'to_status'>) {
  return (op.from_status ? statusNames[op.from_status] : '—') + ' → ' +
    (op.to_status ? statusNames[op.to_status] : '—');
}
