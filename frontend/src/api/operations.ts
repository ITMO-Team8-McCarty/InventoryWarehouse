import type { JournalOperation } from '../types/product';

const MOCK_OPERATIONS: JournalOperation[] = [
  {
    id: 103,
    product_id: 1,
    product_name: 'Стол письменный',
    type: 'move',
    to_status: 'in_stock',
    created_at: '2026-12-10T09:00:00Z',
  },
  {
    id: 102,
    product_id: 1,
    product_name: 'Стол письменный',
    type: 'outcome',
    quantity: 3,
    created_at: '2026-12-05T14:30:00Z',
  },
  {
    id: 101,
    product_id: 1,
    product_name: 'Стол письменный',
    type: 'income',
    quantity: 15,
    created_at: '2026-12-01T10:20:00Z',
  },
];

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
    return sortNewestFirst(MOCK_OPERATIONS);
  }
}

function sortNewestFirst(items: JournalOperation[]): JournalOperation[] {
  return [...items].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
}
