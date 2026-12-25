import { useEffect, useState } from 'react';
import type { OperationType, ProductDetails, ProductStatus } from '../types/product';
import { deleteProduct, getProductDetails } from '../api/products';
import { StatusBadge } from '../components/StatusBadge';

interface ProductDetailsPageProps {
  productId: number;
  onBack: () => void;
  onNotify?: (message: string, type?: 'success' | 'error') => void;
}

const STATUS_LABELS: Record<ProductStatus, string> = {
  in_stock: 'В наличии',
  issued: 'Выдан',
  reserved: 'Зарезервирован',
};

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

export function ProductDetailsPage({ productId, onBack, onNotify }: ProductDetailsPageProps) {
  const [product, setProduct] = useState<ProductDetails | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    let isCancelled = false;
    setIsLoading(true);
    setNotFound(false);
    setConfirmDelete(false);

    getProductDetails(productId).then((data) => {
      if (!isCancelled) {
        if (!data) {
          setNotFound(true);
          setProduct(null);
        } else {
          setProduct(data);
        }
        setIsLoading(false);
      }
    });

    return () => {
      isCancelled = true;
    };
  }, [productId]);

  const handleDelete = async () => {
    if (!product) return;
    setIsDeleting(true);
    try {
      await deleteProduct(product.id);
      onNotify?.(`Товар «${product.name}» удалён`, 'success');
      onBack();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Не удалось удалить товар';
      onNotify?.(msg, 'error');
      setIsDeleting(false);
      setConfirmDelete(false);
    }
  };

  const backButton = (
    <button
      type="button"
      onClick={onBack}
      style={{
        padding: '8px 14px',
        fontSize: '14px',
        fontWeight: 500,
        backgroundColor: 'var(--bg-subtle)',
        color: 'var(--text-primary)',
        border: '1px solid var(--border-color)',
        borderRadius: '8px',
        cursor: 'pointer',
      }}
    >
      ← Назад к списку товаров
    </button>
  );

  if (isLoading) {
    return <p style={{ color: 'var(--text-muted)' }}>Загрузка карточки товара...</p>;
  }

  if (notFound || !product) {
    return (
      <div>
        <div style={{ marginBottom: '20px' }}>{backButton}</div>
        <div
          style={{
            padding: '24px',
            textAlign: 'center',
            backgroundColor: 'var(--danger-soft)',
            border: '1px solid var(--border-color)',
            borderRadius: '10px',
            color: 'var(--danger)',
          }}
        >
          Товар с ID #{productId} не найден. Возможно, он был удален.
        </div>
      </div>
    );
  }
    return (
    <div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '10px',
          marginBottom: '20px',
        }}
      >
        {backButton}

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              style={{
                padding: '8px 14px',
                fontSize: '13px',
                fontWeight: 600,
                backgroundColor: 'var(--danger-soft)',
                color: 'var(--danger)',
                border: '1px solid var(--border-color)',
                borderRadius: '8px',
                cursor: 'pointer',
              }}
            >
              🗑 Удалить товар
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleDelete}
                style={{
                  padding: '8px 14px',
                  fontSize: '13px',
                  fontWeight: 600,
                  backgroundColor: 'var(--danger)',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '8px',
                  cursor: isDeleting ? 'not-allowed' : 'pointer',
                }}
              >
                {isDeleting ? 'Удаление...' : 'Точно удалить?'}
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setConfirmDelete(false)}
                style={{
                  padding: '8px 12px',
                  fontSize: '13px',
                  backgroundColor: 'var(--bg-subtle)',
                  color: 'var(--text-secondary)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '8px',
                  cursor: 'pointer',
                }}
              >
                Отмена
              </button>
            </>
          )}
        </div>
      </div>

      <div
        style={{
          padding: '24px',
          backgroundColor: 'var(--bg-subtle)',
          border: '1px solid var(--border-color)',
          borderRadius: '12px',
          marginBottom: '28px',
        }}
      >
        <h2 style={{ marginTop: 0, marginBottom: '18px', color: 'var(--text-primary)' }}>
          {product.name}
        </h2>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(155px, 1fr))', gap: '14px' }}>
          <div style={{ padding: '12px', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '8px' }}>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Уникальный ID</div>
            <div style={{ fontSize: '16px', fontWeight: 700, marginTop: '4px', color: 'var(--text-primary)' }}>#{product.id}</div>
          </div>

          <div style={{ padding: '12px', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '8px' }}>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Общий остаток</div>
            <div style={{ fontSize: '16px', fontWeight: 700, marginTop: '4px', color: 'var(--text-primary)' }}>{product.balance} шт.</div>
          </div>

          <div style={{ padding: '12px', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '8px' }}>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>В резерве</div>
            <div style={{ fontSize: '16px', fontWeight: 700, marginTop: '4px', color: 'var(--warning)' }}>{product.reserved_quantity} шт.</div>
          </div>

          <div style={{ padding: '12px', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '8px' }}>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Доступно</div>
            <div style={{ fontSize: '16px', fontWeight: 700, marginTop: '4px', color: 'var(--success)' }}>{product.available} шт.</div>
          </div>

          <div style={{ padding: '12px', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '8px' }}>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '6px' }}>Статус хранения</div>
            <StatusBadge status={product.status} />
          </div>

          <div style={{ padding: '12px', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '8px' }}>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Дата создания</div>
            <div style={{ fontSize: '14px', fontWeight: 600, marginTop: '4px', color: 'var(--text-primary)' }}>{formatDate(product.created_at)}</div>
          </div>
        </div>
      </div>

      <h3 style={{ marginBottom: '14px', fontSize: '18px', color: 'var(--text-primary)' }}>История операций</h3>

      {product.operations.length === 0 ? (
        <div
          style={{
            padding: '24px',
            textAlign: 'center',
            backgroundColor: 'var(--bg-subtle)',
            border: '1px solid var(--border-color)',
            borderRadius: '10px',
            color: 'var(--text-secondary)',
          }}
        >
          По этому товару пока не проводилось складских операций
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
                <th style={{ padding: '13px 16px', fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)' }}>Дата и время</th>
                <th style={{ padding: '13px 16px', fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)' }}>Тип операции</th>
                <th style={{ padding: '13px 16px', fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)' }}>Детали</th>
              </tr>
            </thead>
            <tbody>
              {product.operations.map((op, index) => (
                <tr
                  key={op.id}
                  className="table-row-hover row-cascade"
                  style={{
                    borderBottom: '1px solid var(--border-color)',
                    animationDelay: `${Math.min(index * 30, 300)}ms`,
                  }}
                >
                  <td style={{ padding: '14px 16px', color: 'var(--text-secondary)' }}>{formatDate(op.created_at)}</td>
                  <td style={{ padding: '14px 16px', fontWeight: 600, color: 'var(--text-primary)' }}>{OPERATION_LABELS[op.type]}</td>
                  <td style={{ padding: '14px 16px', color: 'var(--text-primary)' }}>
                    {op.type === 'move'
                      ? `Новый статус: ${op.to_status ? STATUS_LABELS[op.to_status] : '—'}`
                      : `${op.type === 'income' ? '+' : '−'}${op.quantity ?? 0} шт.`}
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
