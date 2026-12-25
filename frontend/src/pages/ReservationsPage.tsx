import { useEffect, useState } from 'react';
import type { Product, Reservation, ReservationStatus } from '../types/product';
import { getProducts } from '../api/products';
import { closeReservation, createReservation, getReservations } from '../api/reservations';

interface ReservationsPageProps {
  onNotify?: (message: string, type?: 'success' | 'error') => void;
}

type FilterStatus = 'all' | ReservationStatus;

const RES_STATUS_CONFIG: Record<
  ReservationStatus,
  { label: string; bg: string; color: string }
> = {
  active: { label: 'Активен', bg: 'var(--warning-soft)', color: 'var(--warning)' },
  fulfilled: { label: 'Исполнен', bg: 'var(--success-soft)', color: 'var(--success)' },
  cancelled: { label: 'Отменён', bg: 'var(--danger-soft)', color: 'var(--danger)' },
};

function formatDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function ReservationsPage({ onNotify }: ReservationsPageProps) {
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<FilterStatus>('all');

  const [selectedProductId, setSelectedProductId] = useState('');
  const [quantityInput, setQuantityInput] = useState('');
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [closingId, setClosingId] = useState<number | null>(null);

  const loadAll = async () => {
    setIsLoading(true);
    try {
      const [resList, prodData] = await Promise.all([
        getReservations(statusFilter === 'all' ? {} : { status: statusFilter }),
        getProducts({}),
      ]);
      setReservations(Array.isArray(resList) ? resList : resList.items ?? []);
      setProducts(prodData.items ?? []);
    } catch {
      onNotify?.('Не удалось загрузить список резервов', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [statusFilter]);

  const selectedProduct = products.find((p) => p.id === Number(selectedProductId)) || null;

  const handleCreateReservation = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!selectedProduct) {
      setFormError('Выберите товар для резервирования');
      return;
    }

    const qty = Number(quantityInput);
    if (!quantityInput.trim() || !Number.isInteger(qty) || qty < 1 || qty > 100000) {
      setFormError('Введите целое число от 1 до 100 000');
      return;
    }
    if (qty > selectedProduct.available) {
      setFormError(`Недостаточно доступного товара (доступно: ${selectedProduct.available} шт.)`);
      return;
    }

    setIsSubmitting(true);
    try {
      await createReservation(selectedProduct.id, qty);
      setQuantityInput('');
      onNotify?.(`Создан резерв на ${qty} шт. товара «${selectedProduct.name}»`, 'success');
      await loadAll();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Ошибка при создании резерва';
      setFormError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = async (id: number, status: 'fulfilled' | 'cancelled') => {
    setClosingId(id);
    try {
      await closeReservation(id, status);
      onNotify?.(
        status === 'fulfilled'
          ? 'Резерв исполнен (остаток списан)'
          : 'Резерв отменён (товар возвращён в доступный остаток)',
        'success'
      );
      await loadAll();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Не удалось закрыть резерв';
      onNotify?.(msg, 'error');
    } finally {
      setClosingId(null);
    }
  };
    const productMap = new Map(products.map((p) => [p.id, p.name]));

  const filterTabs: { id: FilterStatus; label: string }[] = [
    { id: 'all', label: 'Все резервы' },
    { id: 'active', label: 'Активные' },
    { id: 'fulfilled', label: 'Исполненные' },
    { id: 'cancelled', label: 'Отменённые' },
  ];

  return (
    <div>
      <div style={{ marginBottom: '20px' }}>
        <h2 style={{ margin: '0 0 6px 0', color: 'var(--text-primary)' }}>
          Управление резервами
        </h2>
        <p style={{ margin: 0, fontSize: '14px', color: 'var(--text-secondary)' }}>
          Резервируйте часть доступного остатка, исполняйте или отменяйте активные резервы
        </p>
      </div>

      <form
        onSubmit={handleCreateReservation}
        style={{
          marginBottom: '22px',
          padding: '16px',
          backgroundColor: 'var(--bg-subtle)',
          border: '1px solid var(--border-color)',
          borderRadius: '10px',
        }}
      >
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
          <select
            value={selectedProductId}
            onChange={(e) => {
              setSelectedProductId(e.target.value);
              setFormError('');
            }}
            style={{
              flex: 2,
              minWidth: '220px',
              padding: '10px 12px',
              fontSize: '14px',
              borderRadius: '8px',
              border: '1px solid var(--border-color)',
              backgroundColor: 'var(--bg-card)',
              color: 'var(--text-primary)',
            }}
          >
            <option value="">-- Выберите товар --</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} (доступно: {p.available} шт.)
              </option>
            ))}
          </select>

          <input
            type="number"
            min={1}
            max={100000}
            step={1}
            value={quantityInput}
            onChange={(e) => {
              setQuantityInput(e.target.value);
              setFormError('');
            }}
            placeholder="Количество (шт.)"
            style={{
              flex: 1,
              minWidth: '150px',
              padding: '10px 12px',
              fontSize: '14px',
              borderRadius: '8px',
              border: '1px solid var(--border-color)',
              backgroundColor: 'var(--bg-card)',
              color: 'var(--text-primary)',
            }}
          />

          <button
            type="submit"
            disabled={isSubmitting}
            style={{
              padding: '10px 18px',
              fontSize: '14px',
              fontWeight: 600,
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-text)',
              border: 'none',
              borderRadius: '8px',
              cursor: isSubmitting ? 'not-allowed' : 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            {isSubmitting ? 'Создание...' : '+ Зарезервировать'}
          </button>
        </div>

        {formError && (
          <div style={{ color: 'var(--danger)', fontSize: '13px', marginTop: '8px' }}>
            {formError}
          </div>
        )}
      </form>

      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '16px' }}>
        {filterTabs.map((tab) => {
          const active = statusFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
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
              {tab.label}
            </button>
          );
        })}
      </div>

      {isLoading ? (
        <p style={{ color: 'var(--text-muted)', padding: '20px 0' }}>Загрузка резервов...</p>
      ) : reservations.length === 0 ? (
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
          Резервов по выбранному фильтру пока нет.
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
                <th style={{ padding: '13px 16px', fontSize: '12px', textTransform: 'uppercase', color: 'var(--text-muted)' }}>Дата</th>
                <th style={{ padding: '13px 16px', fontSize: '12px', textTransform: 'uppercase', color: 'var(--text-muted)' }}>Товар</th>
                <th style={{ padding: '13px 16px', fontSize: '12px', textTransform: 'uppercase', color: 'var(--text-muted)' }}>Кол-во</th>
                <th style={{ padding: '13px 16px', fontSize: '12px', textTransform: 'uppercase', color: 'var(--text-muted)' }}>Статус</th>
                <th style={{ padding: '13px 16px', fontSize: '12px', textTransform: 'uppercase', color: 'var(--text-muted)' }}>Действия</th>
              </tr>
            </thead>
            <tbody>
              {reservations.map((res, index) => {
                const cfg = RES_STATUS_CONFIG[res.status];
                return (
                  <tr
                    key={res.id}
                    className="table-row-hover row-cascade"
                    style={{
                      borderBottom: '1px solid var(--border-color)',
                      animationDelay: `${Math.min(index * 30, 300)}ms`,
                    }}
                  >
                    <td style={{ padding: '14px 16px', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                      {formatDate(res.created_at)}
                    </td>
                    <td style={{ padding: '14px 16px', fontWeight: 600, color: 'var(--text-primary)' }}>
                      {productMap.get(res.product_id) || `Товар #${res.product_id}`}
                    </td>
                    <td style={{ padding: '14px 16px', fontWeight: 600 }}>
                      {res.quantity} шт.
                    </td>
                    <td style={{ padding: '14px 16px' }}>
                      <span
                        style={{
                          padding: '4px 10px',
                          fontSize: '12px',
                          fontWeight: 600,
                          borderRadius: '999px',
                          backgroundColor: cfg.bg,
                          color: cfg.color,
                          border: '1px solid var(--border-color)',
                        }}
                      >
                        {cfg.label}
                      </span>
                    </td>
                    <td style={{ padding: '14px 16px' }}>
                      {res.status === 'active' ? (
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            disabled={closingId === res.id}
                            onClick={() => handleClose(res.id, 'fulfilled')}
                            style={{
                              padding: '5px 10px',
                              fontSize: '12px',
                              fontWeight: 600,
                              backgroundColor: 'var(--success-soft)',
                              color: 'var(--success)',
                              border: '1px solid var(--border-color)',
                              borderRadius: '6px',
                              cursor: 'pointer',
                            }}
                          >
                            ✓ Исполнить
                          </button>
                          <button
                            type="button"
                            disabled={closingId === res.id}
                            onClick={() => handleClose(res.id, 'cancelled')}
                            style={{
                              padding: '5px 10px',
                              fontSize: '12px',
                              fontWeight: 600,
                              backgroundColor: 'var(--danger-soft)',
                              color: 'var(--danger)',
                              border: '1px solid var(--border-color)',
                              borderRadius: '6px',
                              cursor: 'pointer',
                            }}
                          >
                            ✕ Отменить
                          </button>
                        </div>
                      ) : (
                        <span style={{ color: 'var(--text-muted)', fontSize: '13px' }}>—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
