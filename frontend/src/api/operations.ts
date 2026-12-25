import type { JournalOperation, OperationType, PageQuery } from '../types/product';
import { page } from './http';

export interface JournalQuery extends PageQuery {
  product_id?: number;
  type?: OperationType;
}

export function getOperations(query: JournalQuery = {}) {
  return page<JournalOperation>('operations', query);
}

export async function getOperationsJournal(): Promise<JournalOperation[]> {
  return (await getOperations()).items;
}
