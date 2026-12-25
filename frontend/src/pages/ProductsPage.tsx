import { useEffect, useMemo, useState } from 'react';
import type { Product, ProductStatus } from '../types/product';
import { ApiValidationError, createProduct, getProducts } from '../api/products';
import { ProductSearch } from '../components/ProductSearch';
import { StatusBadge } from '../components/StatusBadge';
import { findClosestProductName } from '../utils/fuzzyMatch';

interface ProductsPageProps {
  onSelectProduct: (productId: number) => void;
  onNotify?: (message: string, type?: 'success' | 'error') => void;
}

type StatusFilter = 'all' | ProductStatus;
type SortField = 'name' | 'balance' | 'available';
type SortOrder = 'asc' | 'desc';

const PAGE_LIMIT = 10;

export function ProductsPage({ onSelectProduct, onNotify }: ProductsPageProps) {
  const [searchQuery, setSearchQuery] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('search') || '';
  });

  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [allProductNames, setAllProductNames] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sortField, setSortField] = useState<SortField>('name');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');

  const [newProductName, setNewProductName] = useState('');
  const [createError, setCreateError] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    const url = new URL(window.location.href);
    const trimmed = searchQuery.trim();
    if (trimmed) {
      url.searchParams.set('search', trimmed);
    } else {
      url.searchParams.delete('search');
    }
    window.history.replaceState({}, '', url.toString());
  }, [searchQuery]);

  const handleSearchChange = (newValue: string) => {
    setSearchQuery(newValue);
    setPage(1);
  };

  const loadProducts = async (query: string, currentPage: number) => {
    setIsLoading(true);
    try {
      const offset = (currentPage - 1) * PAGE_LIMIT;
      const [pagedData, fullListData] = await Promise.all([
        getProducts({ search: query.trim() || undefined, limit: PAGE_LIMIT, offset }),
        query.trim() ? getProducts({}) : Promise.resolve(null),
      ]);
      setProducts(pagedData.items);
      setHasMore(pagedData.hasMore);
      setAllProductNames((fullListData ? fullListData.items : pagedData.items).map((p) => p.name));
    } catch {
      onNotify?.('Не удалось загрузить товары', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let isCancelled = false;
    setIsLoading(true);

    const offset = (page - 1) * PAGE_LIMIT;
    Promise.all([
      getProducts({ search: searchQuery.trim() || undefined, limit: PAGE_LIMIT, offset }),
      searchQuery.trim() ? getProducts({}) : Promise.resolve(null),
    ])
      .then(([pagedData, fullListData]) => {
        if (!isCancelled) {
          setProducts(pagedData.items);
          setHasMore(pagedData.hasMore);
          setAllProductNames((fullListData ? fullListData.items : pagedData.items).map((p) => p.name));
          setIsLoading(false);
        }
      })
      .catch(() => {
        if (!isCancelled) {
          setIsLoading(false);
          onNotify?.('Ошибка загрузки списка товаров', 'error');
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [searchQuery, page]);

  const searchSuggestion = useMemo(() => {
    if (isLoading || products.length > 0 || !searchQuery.trim()) {
      return null;
    }
    return findClosestProductName(searchQuery, allProductNames);
  }, [isLoading, products.length, searchQuery, allProductNames]);

  const stats = useMemo(() => {
    const totalPositions = products.length;
    const totalUnits = products.reduce((sum, p) => sum + p.balance, 0);
    const totalAvailable = products.reduce((sum, p) => sum + p.available, 0);
    const lowStockCount = products.filter((p) => p.available < 5).length;
    return { totalPositions, totalUnits, totalAvailable, lowStockCount };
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
      if (sortField === 'available') {
        return sortOrder === 'asc' ? a.available - b.available : b.available - a.available;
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
      await loadProducts(searchQuery, page);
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
      label: 'Позиций на странице',
      value: `${stats.totalPositions} поз.`,
      accent: 'var(--accent)',
      bg: 'var(--accent-soft)',
      icon: '📦',
    },
    {
      label: 'Общий остаток',
      value: `${stats.totalUnits} шт.`,
      accent: 'var(--text-primary)',
      bg: 'var(--bg-card)',
      icon: '📊',
    },
    {
      label: 'Доступно к выдаче',
      value: `${stats.totalAvailable} шт.`,
      accent: 'var(--success)',
      bg: 'var(--success-soft)',
      icon: '✅',
    },
    {
      label: 'Низкий доступный (< 5)',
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
        <h2 style={{ margin: '0 0 6px 0', fontWeight: 700 }}>
          Управление товарами склада
        </h2>
        <p style={{ margin: 0, fontSize: '14px', color: 'var(--text-secondary)' }}>
          Нажмите на товар для просмотра карточки и истории операций (по {PAGE_LIMIT} позиций на странице)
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
            className="kpi-card"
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
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          marginBottom: '16px',
        }}
      >
        <ProductSearch
          value={searchQuery}
          onChange={handleSearchChange}
          suggestion={searchSuggestion}
          onSelectSuggestion={(name) => handleSearchChange(name)}
        />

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
                  В резерве
                </th>
                <th
                  onClick={() => toggleSort('available')}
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
                  Доступно {sortField === 'available' ? (sortOrder === 'asc' ? '↑' : '↓') : ''}
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredAndSortedProducts.map((product, index) => (
                <tr
                  key={product.id}
                  onClick={() => onSelectProduct(product.id)}
                  className="table-row-hover row-cascade"
                  style={{
                    borderBottom: '1px solid var(--border-color)',
                    cursor: 'pointer',
                    animationDelay: `${Math.min(index * 30, 300)}ms`,
                  }}
                >
                  <td
                    style={{
                      padding: '14px 16px',
                      color: 'var(--accent)',
                      fontWeight: 600,
                    }}
                  >
                    {product.name}
                  </td>
                  <td style={{ padding: '14px 16px' }}>
                    <StatusBadge status={product.status} />
                  </td>
                  <td style={{ padding: '14px 16px', fontWeight: 600 }}>
                    {product.balance} шт.
                  </td>
                  <td style={{ padding: '14px 16px', color: 'var(--warning)', fontWeight: 600 }}>
                    {product.reserved_quantity} шт.
                  </td>
                  <td style={{ padding: '14px 16px', fontWeight: 600 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ color: 'var(--success)' }}>{product.available} шт.</span>
                      {product.available === 0 ? (
                        <span
                          style={{
                            fontSize: '11px',
                            padding: '2px 7px',
                            borderRadius: '6px',
                            backgroundColor: 'var(--danger-soft)',
                            color: 'var(--danger)',
                          }}
                        >
                          Нет доступных
                        </span>
                      ) : product.available < 5 ? (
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
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Панель серверной пагинации */}
      <div
        style={{
          marginTop: '18px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
          Страница <strong>{page}</strong> (показано {filteredAndSortedProducts.length} из макс. {PAGE_LIMIT} на странице)
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            type="button"
            disabled={page <= 1 || isLoading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            style={{
              padding: '8px 14px',
              fontSize: '13px',
              fontWeight: 600,
              backgroundColor: 'var(--bg-subtle)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-color)',
              borderRadius: '8px',
              cursor: page <= 1 || isLoading ? 'not-allowed' : 'pointer',
              opacity: page <= 1 || isLoading ? 0.5 : 1,
            }}
          >
            ← Назад
          </button>

          <button
            type="button"
            disabled={!hasMore || isLoading}
            onClick={() => setPage((p) => p + 1)}
            style={{
              padding: '8px 14px',
              fontSize: '13px',
              fontWeight: 600,
              backgroundColor: 'var(--bg-subtle)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-color)',
              borderRadius: '8px',
              cursor: !hasMore || isLoading ? 'not-allowed' : 'pointer',
              opacity: !hasMore || isLoading ? 0.5 : 1,
            }}
          >
            Вперёд →
          </button>
        </div>
      </div>
    </div>
  );
}
