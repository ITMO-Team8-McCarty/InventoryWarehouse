import { useMemo, useState } from 'react';
import type { OperationType } from '../types/product';
import { getOperationsJournal } from '../api/operations';
import { useResource } from '../hooks/useResource';
import { LoadError } from '../components/LoadError';
import { transition } from '../utils/status';

interface OperationsPageProps {
  onNotify?: (message: string, type?: 'success' | 'error') => void;
}

type OpFilter = 'all' | OperationType;

const OPERATION_LABELS: Record<OperationType, string> = {
  income: 'Приход',
  outcome: 'Списание',
  move: 'Перемещение',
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

export function OperationsPage({ onNotify }: OperationsPageProps) {
  const { data, loading: isLoading, error, reload } = useResource(getOperationsJournal);
  const [typeFilter, setTypeFilter] = useState<OpFilter>('all');
  const [search, setSearch] = useState('');
  const operations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data ?? []).filter(op => (op.product_name || '').toLowerCase().includes(q) ||
      '#' + op.product_id === q);
  }, [data, search]);
  const filteredOperations = typeFilter === 'all' ? operations : operations.filter(op => op.type === typeFilter);

  const csvName = (name: string) => {
    const safe = /^[=+@\-\t\r]/.test(name) ? "'" + name : name;
    return '"' + safe.replace(/"/g, '""') + '"';
  };

  const handleExportCsv = () => {
    if (filteredOperations.length === 0) {
      onNotify?.('Нет данных для экспорта', 'error');
      return;
    }

    const headers = ['Дата и время', 'Товар', 'Тип операции', 'Количество', 'Изменение статуса'];
    const rows = filteredOperations.map((op) => [
      formatDate(op.created_at),
      csvName(op.product_name || `Товар #${op.product_id}`),
      OPERATION_LABELS[op.type],
      op.type === 'move' ? '' : `${op.type === 'income' ? '+' : '-'}${op.quantity ?? 0}`,
      op.type === 'move' ? transition(op) : '',
    ]);

    const csvContent =
      '\uFEFF' + [headers.join(';'), ...rows.map((r) => r.join(';'))].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `inventarsklad-operations-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);

    onNotify?.('Отчёт CSV успешно скачан', 'success');
  };

  const filterTabs: { id: OpFilter; label: string; count: number }[] = [
    { id: 'all', label: 'Все', count: operations.length },
    { id: 'income', label: 'Приход', count: operations.filter((o) => o.type === 'income').length },
    { id: 'outcome', label: 'Списание', count: operations.filter((o) => o.type === 'outcome').length },
    { id: 'move', label: 'Перемещение', count: operations.filter((o) => o.type === 'move').length },
  ];
  return (
    <div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: '12px',
          marginBottom: '20px',
        }}
      >
        <div>
          <h2 style={{ margin: '0 0 6px 0', color: 'var(--text-primary)' }}>
            Журнал складских операций
          </h2>
          <p style={{ margin: 0, fontSize: '14px', color: 'var(--text-secondary)' }}>
            Все приходы, списания и перемещения товаров (новые записи сверху)
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          style={{
            padding: '9px 16px',
            fontSize: '13px',
            fontWeight: 600,
            backgroundColor: 'var(--accent)',
            color: 'var(--accent-text)',
            border: 'none',
            borderRadius: '8px',
            cursor: 'pointer',
          }}
        >
          ↓ Скачать отчёт (CSV)
        </button>
      </div>

      <input type="search" className="field journal-search" aria-label="Поиск товара в журнале"
        placeholder="Поиск по названию товара или #ID" value={search}
        onChange={e => setSearch(e.target.value)}/>
      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '16px' }}>
        {filterTabs.map((tab) => {
          const active = typeFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setTypeFilter(tab.id)}
              style={{
                padding: '8px 12px',
                fontSize: '13px',
                fontWeight: active ? 600 : 500,
                borderRadius: '8px',
                border: '1px solid',
                borderColor: active ? 'var(--accent)' : 'var(--border-color)',
                backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-card)',
                color: active ? 'var(--accent)' : 'var(--text-secondary)',
                cursor: 'pointer',
              }}
            >
              {tab.label} ({tab.count})
            </button>
          );
        })}
      </div>

      {error ? <LoadError message={error} retry={reload}/> : isLoading ? (
        <p style={{ color: 'var(--text-muted)', padding: '20px 0' }}>Загрузка журнала операций...</p>
      ) : filteredOperations.length === 0 ? (
        <div
          style={{
            padding: '32px 20px',
            textAlign: 'center',
            backgroundColor: 'var(--bg-subtle)',
            border: '1px solid var(--border-color)',
            borderRadius: '10px',
            color: 'var(--text-secondary)',
          }}
        >
          {search.trim() ? 'Нет операций по заданным условиям.' : typeFilter === 'all'
            ? 'Журнал операций пока пуст. Выполните первую складскую операцию.'
            : 'Операций выбранного типа пока нет.'}
        </div>
      ) : (
        <div
          style={{
            overflowX: 'auto',
            border: '1px solid var(--border-color)',
            borderRadius: '10px',
            backgroundColor: 'var(--bg-card)',
          }}
        >
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}>
                <th style={{ padding: '13px 16px', fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)' }}>
                  Дата и время
                </th>
                <th style={{ padding: '13px 16px', fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)' }}>
                  Товар
                </th>
                <th style={{ padding: '13px 16px', fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)' }}>
                  Тип операции
                </th>
                <th style={{ padding: '13px 16px', fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)' }}>
                  Количество
                </th>
                <th style={{ padding: '13px 16px', fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)' }}>
                  Статус перемещения
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredOperations.map((op, index) => (
                <tr
                  key={op.id}
                  className="table-row-hover row-cascade"
                  style={{
                    borderBottom: '1px solid var(--border-color)',
                    animationDelay: `${Math.min(index * 30, 300)}ms`,
                  }}
                >
                  <td style={{ padding: '14px 16px', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                    {formatDate(op.created_at)}
                  </td>
                  <td style={{ padding: '14px 16px', color: 'var(--text-primary)', fontWeight: 600 }}>
                    {op.product_name || `Товар #${op.product_id}`}
                  </td>
                  <td style={{ padding: '14px 16px', color: op.type === 'income' ? 'var(--success)' : op.type === 'outcome' ? 'var(--danger)' : 'var(--accent)', fontWeight: 600 }}>
                    {OPERATION_LABELS[op.type]}
                  </td>
                  <td
                    style={{
                      padding: '14px 16px',
                      fontWeight: 600,
                      color:
                        op.type === 'income'
                          ? 'var(--success)'
                          : op.type === 'outcome'
                            ? 'var(--danger)'
                            : 'var(--text-muted)',
                    }}
                  >
                    {op.type === 'move'
                      ? '—'
                      : `${op.type === 'income' ? '+' : '−'}${op.quantity ?? 0} шт.`}
                  </td>
                  <td style={{ padding: '14px 16px' }}>
                    {op.type === 'move' ? transition(op) : '—'}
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
