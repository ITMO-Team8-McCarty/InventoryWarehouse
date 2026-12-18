import { useEffect, useState } from 'react';
import type { OperationType, ProductDetails, ProductStatus } from '../types/product';
import { getProductDetails } from '../api/products';

interface ProductDetailsPageProps {
  productId: number;
  onBack: () => void;
}

const STATUS_LABELS: Record<ProductStatus, string> = {
  in_stock: 'В наличии',
  issued: 'Выдан',
  reserved: 'Зарезервирован',
};

const OPERATION_LABELS: Record<OperationType, string> = {
  income: 'Приход',
  outcome: 'Расход',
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

export function ProductDetailsPage({ productId, onBack }: ProductDetailsPageProps) {
  const [product, setProduct] = useState<ProductDetails | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let isCancelled = false;
    setIsLoading(true);
    setNotFound(false);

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

  if (isLoading) {
    return <p style={{ color: '#666' }}>Загрузка карточки товара...</p>;
  }

  if (notFound || !product) {
    return (
      <div>
        <button
          type="button"
          onClick={onBack}
          style={{
            marginBottom: '20px',
            padding: '8px 14px',
            color: '#111111',
            backgroundColor: '#f0f0f0',
            border: '1px solid #ccc',
            borderRadius: '6px',
            cursor: 'pointer',
          }}
        >
          ← Назад к списку товаров
        </button>

        <div
          style={{
            padding: '24px',
            textAlign: 'center',
            backgroundColor: '#fff5f5',
            border: '1px solid #f5c2c7',
            borderRadius: '8px',
            color: '#842029',
          }}
        >
          Товар с ID #{productId} не найден. Возможно, он был удален.
        </div>
      </div>
    );
  }

  return (
    <div>
      <button
        type="button"
        onClick={onBack}
        style={{
          marginBottom: '20px',
          padding: '8px 14px',
          color: '#111111',
          backgroundColor: '#f0f0f0',
          border: '1px solid #ccc',
          borderRadius: '6px',
          cursor: 'pointer',
        }}
      >
        ← Назад к списку товаров
      </button>

      <div
        style={{
          padding: '24px',
          backgroundColor: '#f9f9f9',
          border: '1px solid #e0e0e0',
          borderRadius: '8px',
          marginBottom: '28px',
        }}
      >
        <h2 style={{ marginTop: 0, marginBottom: '16px' }}>{product.name}</h2>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px' }}>
          <div>
            <div style={{ fontSize: '13px', color: '#666' }}>Уникальный ID</div>
            <div style={{ fontSize: '16px', marginTop: '4px' }}>#{product.id}</div>
          </div>

          <div>
            <div style={{ fontSize: '13px', color: '#666' }}>Текущий остаток</div>
            <div style={{ fontSize: '16px', marginTop: '4px' }}>{product.balance} шт.</div>
          </div>

          <div>
            <div style={{ fontSize: '13px', color: '#666' }}>Статус хранения</div>
            <div style={{ fontSize: '16px', marginTop: '4px' }}>{STATUS_LABELS[product.status]}</div>
          </div>

          <div>
            <div style={{ fontSize: '13px', color: '#666' }}>Дата создания</div>
            <div style={{ fontSize: '16px', marginTop: '4px' }}>{formatDate(product.created_at)}</div>
          </div>
        </div>
      </div>

      <h3 style={{ marginBottom: '14px' }}>История операций</h3>

      {product.operations.length === 0 ? (
        <div
          style={{
            padding: '20px',
            textAlign: 'center',
            backgroundColor: '#f9f9f9',
            border: '1px solid #e0e0e0',
            borderRadius: '8px',
            color: '#555',
          }}
        >
          По этому товару пока не проводилось складских операций
        </div>
      ) : (
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr style={{ borderBottom: '2px solid #ddd', backgroundColor: '#f5f5f5' }}>
              <th style={{ padding: '12px' }}>Дата и время</th>
              <th style={{ padding: '12px' }}>Тип операции</th>
              <th style={{ padding: '12px' }}>Детали</th>
            </tr>
          </thead>
          <tbody>
            {product.operations.map((op) => (
              <tr key={op.id} style={{ borderBottom: '1px solid #eee' }}>
                <td style={{ padding: '12px' }}>{formatDate(op.created_at)}</td>
                <td style={{ padding: '12px' }}>{OPERATION_LABELS[op.type]}</td>
                <td style={{ padding: '12px' }}>
                  {op.type === 'move'
                    ? `Новый статус: ${op.to_status ? STATUS_LABELS[op.to_status] : '—'}`
                    : `${op.type === 'income' ? '+' : '-'}${op.quantity ?? 0} шт.`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
