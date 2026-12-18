import { useEffect, useState } from 'react';
import type { Product } from '../types/product';
import { searchProducts } from '../api/products';
import { ProductSearch } from '../components/ProductSearch';
import { StatusBadge } from '../components/StatusBadge';

interface ProductsPageProps {
  onSelectProduct: (productId: number) => void;
}

export function ProductsPage({ onSelectProduct }: ProductsPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isCancelled = false;
    setIsLoading(true);

    searchProducts(searchQuery).then((result) => {
      if (!isCancelled) {
        setProducts(result);
        setIsLoading(false);
      }
    });

    return () => {
      isCancelled = true;
    };
  }, [searchQuery]);

  return (
    <div>
      <div style={{ marginBottom: '20px' }}>
        <h2 style={{ margin: '0 0 6px 0', fontSize: '22px', color: '#1f2937' }}>
          Список товаров на складе
        </h2>
        <p style={{ margin: 0, fontSize: '14px', color: '#6b7280' }}>
          Нажмите на название товара, чтобы открыть его карточку и историю операций
        </p>
      </div>

      <ProductSearch value={searchQuery} onChange={setSearchQuery} />

      {isLoading ? (
        <p style={{ color: '#6b7280', padding: '20px 0' }}>Загрузка списка товаров...</p>
      ) : products.length === 0 ? (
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
          {searchQuery.trim()
            ? `По запросу «${searchQuery.trim()}» товары не найдены`
            : 'Список товаров пока пуст. Добавьте первый товар на склад.'}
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
                  Название товара
                </th>
                <th style={{ padding: '14px 16px', fontSize: '13px', color: '#4b5563' }}>
                  Статус хранения
                </th>
                <th style={{ padding: '14px 16px', fontSize: '13px', color: '#4b5563' }}>
                  Текущий остаток
                </th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => (
                <tr
                  key={product.id}
                  onClick={() => onSelectProduct(product.id)}
                  style={{
                    borderBottom: '1px solid #f3f4f6',
                    cursor: 'pointer',
                    transition: 'background-color 0.15s',
                  }}
                >
                  <td
                    style={{
                      padding: '14px 16px',
                      color: '#2563eb',
                      fontWeight: 500,
                    }}
                  >
                    {product.name}
                  </td>
                  <td style={{ padding: '14px 16px' }}>
                    <StatusBadge status={product.status} />
                  </td>
                  <td style={{ padding: '14px 16px', color: '#111827', fontWeight: 500 }}>
                    {product.balance} шт.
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
