import { useEffect, useState } from 'react';
import type { Product } from '../types/product';
import { ApiValidationError, createProduct, searchProducts } from '../api/products';
import { ProductSearch } from '../components/ProductSearch';
import { StatusBadge } from '../components/StatusBadge';

interface ProductsPageProps {
  onSelectProduct: (productId: number) => void;
}

export function ProductsPage({ onSelectProduct }: ProductsPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [newProductName, setNewProductName] = useState('');
  const [createError, setCreateError] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  const loadProducts = async (query: string) => {
    setIsLoading(true);
    const result = await searchProducts(query);
    setProducts(result);
    setIsLoading(false);
  };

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

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError('');

    const trimmed = newProductName.trim();
    if (!trimmed) {
      setCreateError('Введите название товара');
      return;
    }
    if (trimmed.length > 200) {
      setCreateError('Название не должно превышать 200 символов');
      return;
    }

    setIsCreating(true);
    try {
      await createProduct(trimmed);
      setNewProductName('');
      await loadProducts(searchQuery);
    } catch (err) {
      if (err instanceof ApiValidationError) {
        setCreateError(err.fields[0]?.message || err.message);
      } else {
        setCreateError('Ошибка при создании товара. Проверьте, запущен ли сервер.');
      }
    } finally {
      setIsCreating(false);
    }
  };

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

      <form
        onSubmit={handleCreateProduct}
        style={{
          marginBottom: '20px',
          padding: '16px',
          backgroundColor: '#f9fafb',
          border: '1px solid #e5e7eb',
          borderRadius: '8px',
        }}
      >
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <input
            type="text"
            value={newProductName}
            onChange={(e) => {
              setNewProductName(e.target.value);
              setCreateError('');
            }}
            placeholder="Название нового товара (например, Стол письменный)"
            style={{
              flex: 1,
              minWidth: '220px',
              padding: '10px 14px',
              fontSize: '15px',
              border: '1px solid',
              borderColor: createError ? '#dc2626' : '#d1d5db',
              borderRadius: '6px',
              backgroundColor: '#ffffff',
              color: '#111827',
            }}
          />
          <button
            type="submit"
            disabled={isCreating}
            style={{
              padding: '10px 18px',
              fontSize: '14px',
              fontWeight: 500,
              backgroundColor: isCreating ? '#93c5fd' : '#2563eb',
              color: '#ffffff',
              border: 'none',
              borderRadius: '6px',
              cursor: isCreating ? 'not-allowed' : 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            {isCreating ? 'Добавление...' : '+ Добавить товар'}
          </button>
        </div>
        {createError && (
          <div style={{ color: '#dc2626', fontSize: '13px', marginTop: '6px' }}>
            {createError}
          </div>
        )}
      </form>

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
            : 'Список товаров пока пуст. Добавьте первый товар через форму выше.'}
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
