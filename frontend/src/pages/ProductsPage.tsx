import { useEffect, useMemo, useState } from 'react';
import type { OperationType, Product, ProductStatus } from '../types/product';
import { ApiValidationError, createProduct, searchProducts } from '../api/products';
import { ProductSearch } from '../components/ProductSearch';
import { StatusBadge } from '../components/StatusBadge';

interface ProductsPageProps {
  onSelectProduct: (productId: number) => void;
  onQuickOperation: (productId: number, type: OperationType) => void;
  onNotify?: (message: string, type?: 'success' | 'error') => void;
}

type StatusFilter = 'all' | ProductStatus;
type SortField = 'name' | 'balance';
type SortOrder = 'asc' | 'desc';

export function ProductsPage({
  onSelectProduct,
  onQuickOperation,
  onNotify,
}: ProductsPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sortField, setSortField] = useState<SortField>('name');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');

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

  const stats = useMemo(() => {
    const totalPositions = products.length;
    const totalUnits = products.reduce((sum, p) => sum + p.balance, 0);
    const inStockCount = products.filter((p) => p.status === 'in_stock').length;
    const lowStockCount = products.filter((p) => p.balance < 5).length;
    return { totalPositions, totalUnits, inStockCount, lowStockCount };
  }, [products]);

  const filteredAndSortedProducts = useMemo(() => {
    const byStatus =
      statusFilter === 'all'
        ? products
        : products.filter((p) => p.status === statusFilter);

    return [...byStatus].sort((a, b) => {
      if (sortField === 'name') {
        const cmp = a.name.localeCompare(b.name, 'ru');
        return sortOrder === 'asc' ? cmp : -cmp;
      }
      return sortOrder === 'asc' ? a.balance - b.balance : b.balance - a.balance;
    });
  }, [products, statusFilter, sortField, sortOrder]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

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
      onNotify?.(`Товар «${trimmed}» добавлен на склад`, 'success');
      setNewProductName('');
      await loadProducts(searchQuery);
    } catch (err) {
      if (err instanceof ApiValidationError) {
        setCreateError(err.fields[0]?.message || err.message);
      } else {
        setCreateError('Ошибка при создании товара. Проверьте соединение с сервером.');
      }
    } finally {
      setIsCreating(false);
    }
  };

    const kpiCards = [
    {
      label: 'Всего наименований',
      value: `${stats.totalPositions} поз.`,
      accent: 'var(--accent)',
      bg: 'var(--accent-soft)',
      icon: '📦',
    },
    {
      label: 'Общий остаток',
      value: `${stats.totalUnits} шт.`,
      accent: 'var(--success)',
      bg: 'var(--success-soft)',
      icon: '📊',
    },
    {
      label: 'В наличии',
      value: `${stats.inStockCount} поз.`,
      accent: 'var(--accent)',
      bg: 'var(--accent-soft)',
      icon: '✅',
    },
    {
      label: 'Низкий остаток (< 5)',
      value: `${stats.lowStockCount} поз.`,
      accent: stats.lowStockCount > 0 ? 'var(--warning)' : 'var(--text-muted)',
      bg: stats.lowStockCount > 0 ? 'var(--warning-soft)' : 'var(--bg-subtle)',
      icon: '⚠️',
    },
  ];

  const filterTabs: { id: StatusFilter; label: string; count: number }[] = [
    { id: 'all', label: 'Все', count: products.length },
    {
      id: 'in_stock',
      label: 'В наличии',
      count: products.filter((p) => p.status === 'in_stock').length,
    },
    {
      id: 'reserved',
      label: 'Зарезервированы',
      count: products.filter((p) => p.status === 'reserved').length,
    },
    {
      id: 'issued',
      label: 'Выданы',
      count: products.filter((p) => p.status === 'issued').length,
    },
  ];

  return (
    <div>
      <div style={{ marginBottom: '22px' }}>
        <h2 style={{ margin: '0 0 6px 0', fontSize: '22px', fontWeight: 700 }}>
          Управление товарами склада
        </h2>
        <p style={{ margin: 0, fontSize: '14px', color: 'var(--text-secondary)' }}>
          Отслеживайте остатки, фильтруйте по статусам или запускайте операции прямо из таблицы
        </p>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
          gap: '14px',
          marginBottom: '24px',
        }}
      >
        {kpiCards.map((card) => (
          <div
            key={card.label}
            style={{
              padding: '16px',
              backgroundColor: 'var(--bg-subtle)',
              border: '1px solid var(--border-color)',
              borderRadius: '10px',
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
            }}
          >
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '10px',
                backgroundColor: card.bg,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '18px',
                flexShrink: 0,
              }}
            >
              {card.icon}
            </div>
            <div>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '2px' }}>
                {card.label}
              </div>
              <div style={{ fontSize: '19px', fontWeight: 700, color: card.accent }}>
                {card.value}
              </div>
            </div>
          </div>
        ))}
      </div>

      <form
        onSubmit={handleCreateProduct}
        style={{
          marginBottom: '20px',
          padding: '14px 16px',
          backgroundColor: 'var(--bg-subtle)',
          border: '1px solid var(--border-color)',
          borderRadius: '10px',
        }}
      >
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <input
            type="text"
            value={newProductName}
            onChange={(e) => {
              setNewProductName(e.target.value);
              setCreateError('');
            }}
            placeholder="Новый товар (например, Монитор Dell 27)"
            style={{
              flex: 1,
              minWidth: '220px',
              padding: '10px 14px',
              fontSize: '14px',
              border: '1px solid',
              borderColor: createError ? 'var(--danger)' : 'var(--border-color)',
              borderRadius: '8px',
              backgroundColor: 'var(--bg-card)',
              color: 'var(--text-primary)',
              outline: 'none',
            }}
          />
          <button
            type="submit"
            disabled={isCreating}
            style={{
              padding: '10px 18px',
              fontSize: '14px',
              fontWeight: 600,
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-text)',
              border: 'none',
              borderRadius: '8px',
              cursor: isCreating ? 'not-allowed' : 'pointer',
              opacity: isCreating ? 0.7 : 1,
              whiteSpace: 'nowrap',
            }}
          >
            {isCreating ? 'Добавление...' : '+ Добавить товар'}
          </button>
        </div>
        {createError && (
          <div style={{ color: 'var(--danger)', fontSize: '13px', marginTop: '6px' }}>
            {createError}
          </div>
        )}
      </form>

      <div
        style={{
          display: 'flex',
          gap: '12px',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '16px',
        }}
      >
        <ProductSearch value={searchQuery} onChange={setSearchQuery} />

        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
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
                {tab.label} ({tab.count})
              </button>
            );
          })}
        </div>
      </div>

            {isLoading ? (
        <p style={{ color: 'var(--text-muted)', padding: '20px 0' }}>
          Загрузка списка товаров...
        </p>
      ) : filteredAndSortedProducts.length === 0 ? (
        <div
          style={{
            padding: '36px 20px',
            textAlign: 'center',
            backgroundColor: 'var(--bg-subtle)',
            border: '1px solid var(--border-color)',
            borderRadius: '10px',
            color: 'var(--text-secondary)',
          }}
        >
          {searchQuery.trim() || statusFilter !== 'all'
            ? 'По выбранным фильтрам товары не найдены'
            : 'Список товаров пока пуст. Добавьте первый товар через форму выше.'}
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
                <th
                  onClick={() => toggleSort('name')}
                  style={{
                    padding: '13px 16px',
                    fontSize: '12px',
                    textTransform: 'uppercase',
                    letterSpacing: '0.5px',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                    userSelect: 'none',
                  }}
                >
                  Название товара {sortField === 'name' ? (sortOrder === 'asc' ? '↑' : '↓') : ''}
                </th>
                <th
                  style={{
                    padding: '13px 16px',
                    fontSize: '12px',
                    textTransform: 'uppercase',
                    letterSpacing: '0.5px',
                    color: 'var(--text-muted)',
                  }}
                >
                  Статус
                </th>
                <th
                  onClick={() => toggleSort('balance')}
                  style={{
                    padding: '13px 16px',
                    fontSize: '12px',
                    textTransform: 'uppercase',
                    letterSpacing: '0.5px',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                    userSelect: 'none',
                  }}
                >
                  Остаток {sortField === 'balance' ? (sortOrder === 'asc' ? '↑' : '↓') : ''}
                </th>
                <th
                  style={{
                    padding: '13px 16px',
                    fontSize: '12px',
                    textTransform: 'uppercase',
                    letterSpacing: '0.5px',
                    color: 'var(--text-muted)',
                  }}
                >
                  Быстрые действия
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredAndSortedProducts.map((product) => (
                <tr
                  key={product.id}
                  className="table-row-hover"
                  style={{ borderBottom: '1px solid var(--border-color)' }}
                >
                  <td
                    onClick={() => onSelectProduct(product.id)}
                    style={{
                      padding: '14px 16px',
                      color: 'var(--accent)',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {product.name}
                  </td>
                  <td
                    onClick={() => onSelectProduct(product.id)}
                    style={{ padding: '14px 16px', cursor: 'pointer' }}
                  >
                    <StatusBadge status={product.status} />
                  </td>
                  <td
                    onClick={() => onSelectProduct(product.id)}
                    style={{ padding: '14px 16px', fontWeight: 600, cursor: 'pointer' }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span>{product.balance} шт.</span>
                      {product.balance === 0 ? (
                        <span
                          style={{
                            fontSize: '11px',
                            padding: '2px 7px',
                            borderRadius: '6px',
                            backgroundColor: 'var(--danger-soft)',
                            color: 'var(--danger)',
                          }}
                        >
                          Нет на складе
                        </span>
                      ) : product.balance < 5 ? (
                        <span
                          style={{
                            fontSize: '11px',
                            padding: '2px 7px',
                            borderRadius: '6px',
                            backgroundColor: 'var(--warning-soft)',
                            color: 'var(--warning)',
                          }}
                        >
                          Мало
                        </span>
                      ) : null}
                    </div>
                  </td>
                                    <td style={{ padding: '14px 16px' }}>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={() => onQuickOperation(product.id, 'income')}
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
                        + Приход
                      </button>
                      <button
                        type="button"
                        onClick={() => onQuickOperation(product.id, 'outcome')}
                        disabled={product.balance === 0}
                        style={{
                          padding: '5px 10px',
                          fontSize: '12px',
                          fontWeight: 600,
                          backgroundColor: 'var(--danger-soft)',
                          color: 'var(--danger)',
                          border: '1px solid var(--border-color)',
                          borderRadius: '6px',
                          cursor: product.balance === 0 ? 'not-allowed' : 'pointer',
                          opacity: product.balance === 0 ? 0.45 : 1,
                        }}
                      >
                        − Списание
                      </button>
                      <button
                        type="button"
                        onClick={() => onQuickOperation(product.id, 'move')}
                        style={{
                          padding: '5px 10px',
                          fontSize: '12px',
                          fontWeight: 600,
                          backgroundColor: 'var(--accent-soft)',
                          color: 'var(--accent)',
                          border: '1px solid var(--border-color)',
                          borderRadius: '6px',
                          cursor: 'pointer',
                        }}
                      >
                        ⇄ Статус
                      </button>
                    </div>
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
