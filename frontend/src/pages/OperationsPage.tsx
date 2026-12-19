import { useEffect, useState } from 'react';
import type { JournalOperation, OperationType, ProductStatus } from '../types/product';
import { getOperationsJournal } from '../api/operations';
import { StatusBadge } from '../components/StatusBadge';

const OPERATION_LABELS: Record<OperationType, string> = {
  income: 'Приход',
  outcome: 'Списание',
  move: 'Перемещение',
};

const STATUS_LABELS: Record<ProductStatus, string> = {
  in_stock: 'В наличии',
  issued: 'Выдан',
  reserved: 'Зарезервирован',
};

function formatDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  return date.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function OperationsPage() {
  const [operations, setOperations] = useState<JournalOperation[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isCancelled = false;
    setIsLoading(true);

    getOperationsJournal().then((data) => {
      if (!isCancelled) {
        setOperations(data);
        setIsLoading(false);
      }
    });

    return () => {
      isCancelled = true;
    };
  }, []);

  return (
    <div>
      <div style={{ marginBottom: '20px' }}>
        <h2 style={{ margin: '0 0 6px 0', fontSize: '22px', color: '#1f2937' }}>
          Журнал складских операций
        </h2>
        <p style={{ margin: 0, fontSize: '14px', color: '#6b7280' }}>
          Все приходы, списания и перемещения товаров (новые записи сверху)
        </p>
      </div>

      {isLoading ? (
        <p style={{ color: '#6b7280', padding: '20px 0' }}>Загрузка журнала операций...</p>
      ) : operations.length === 0 ? (
        <div
          style={{
            padding: '32px 20px',
            textAlign: 'center',
            backgroundColor: '#f9fafb',
            border: '1px solid #e5e7eb',
            borderRadius: '8px',
            color: '#4b5563',
          }}
        >
          Журнал операций пока пуст. Выполните первую складскую операцию.
        </div>
      ) : (
        <div
          style={{
            overflowX: 'auto',
            border: '1px solid #e5e7eb',
            borderRadius: '8px',
            backgroundColor: '#ffffff',
          }}
        >
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #e5e7eb', backgroundColor: '#f9fafb' }}>
                <th style={{ padding: '14px 16px', fontSize: '13px', color: '#4b5563' }}>
                  Дата и время
                </th>
                <th style={{ padding: '14px 16px', fontSize: '13px', color: '#4b5563' }}>
                  Товар
                </th>
                <th style={{ padding: '14px 16px', fontSize: '13px', color: '#4b5563' }}>
                  Тип операции
                </th>
                <th style={{ padding: '14px 16px', fontSize: '13px', color: '#4b5563' }}>
                  Количество
                </th>
                <th style={{ padding: '14px 16px', fontSize: '13px', color: '#4b5563' }}>
                  Статус перемещения
                </th>
              </tr>
            </thead>
            <tbody>
              {operations.map((op) => (
                <tr key={op.id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                  <td style={{ padding: '14px 16px', color: '#374151', whiteSpace: 'nowrap' }}>
                    {formatDate(op.created_at)}
                  </td>
                  <td style={{ padding: '14px 16px', color: '#111827', fontWeight: 500 }}>
                    {op.product_name || `Товар #${op.product_id}`}
                  </td>
                  <td style={{ padding: '14px 16px', color: '#374151' }}>
                    {OPERATION_LABELS[op.type]}
                  </td>
                  <td style={{ padding: '14px 16px', color: '#111827' }}>
                    {op.type === 'move'
                      ? '—'
                      : `${op.type === 'income' ? '+' : '-'}${op.quantity ?? 0} шт.`}
                  </td>
                  <td style={{ padding: '14px 16px' }}>
                    {op.type === 'move' && op.to_status ? (
                      <StatusBadge status={op.to_status} />
                    ) : op.type === 'move' ? (
                      STATUS_LABELS.in_stock
                    ) : (
                      <span style={{ color: '#9ca3af' }}>—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
