import type { JournalOperation } from '../types/product';
import { getMockJournalOperations } from './products';

export async function getOperationsJournal(): Promise<JournalOperation[]> {
  try {
    const response = await fetch('/api/operations');
    if (!response.ok) {
      throw new Error('Ошибка загрузки журнала операций');
    }
    const data = await response.json();
    const list: JournalOperation[] = Array.isArray(data)
      ? data
      : data.operations || [];
    return sortNewestFirst(list);
  } catch {
    return getMockJournalOperations();
  }
}

function sortNewestFirst(items: JournalOperation[]): JournalOperation[] {
  return [...items].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
}
