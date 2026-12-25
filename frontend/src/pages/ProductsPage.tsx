import { useResource } from '../hooks/useResource';
import { LoadError } from '../components/LoadError';
import { useEffect, useMemo, useState } from 'react';
import type { Product, ProductStatus } from '../types/product';
import { ApiValidationError, createProduct, searchProducts } from '../api/products';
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

function sortProducts(rows: Product[], field: SortField, order: SortOrder) {
  const direction = order === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const diff = field === 'name'
      ? a.name.localeCompare(b.name, 'ru', { numeric: true })
      : a[field] - b[field];
    return direction * diff || a.id - b.id;
  });
}

function readFilters() {
  const params = new URLSearchParams(location.search);
  const status = params.get('status');
  const field = params.get('sort');
  const page = Number(params.get('page'));
  return {
    query: params.get('search') || '',
    status: status === 'issued' || status === 'reserved' || status === 'in_stock' ? status : 'all',
    field: field === 'available' || field === 'balance' ? field : 'name',
    order: params.get('order') === 'desc' ? 'desc' : 'asc',
    page: Number.isSafeInteger(page) && page > 0 ? page : 1,
  } as const;
}

export function ProductsPage({ onSelectProduct, onNotify }: ProductsPageProps) {
  const [initial] = useState(readFilters);
  const [searchQuery, setSearchQuery] = useState(initial.query);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(initial.status);
  const [sortField, setSortField] = useState<SortField>(initial.field);
  const [sortOrder, setSortOrder] = useState<SortOrder>(initial.order);
  const [requestedPage, setPage] = useState(initial.page);
  const [newProductName, setNewProductName] = useState('');
  const [createError, setCreateError] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [newId, setNewId] = useState<number>();
  const { data, error, loading: isLoading, reload } = useResource(searchProducts);

  // Сервер возвращает весь каталог без limit. Сначала ищем и сортируем,
  // затем выбираем страницу. Ввод в строке поиска не вызывает fetch.
  const products = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (data ?? []).filter(p => p.name.toLowerCase().includes(q));
  }, [data, searchQuery]);
  const sorted = useMemo(() => sortProducts(
    statusFilter === 'all' ? products : products.filter(p => p.status === statusFilter),
    sortField, sortOrder
  ), [products, statusFilter, sortField, sortOrder]);
  const pages = Math.max(1, Math.ceil(sorted.length / PAGE_LIMIT));
  const page = Math.min(requestedPage, pages);
  const filteredAndSortedProducts = sorted.slice((page - 1) * PAGE_LIMIT, page * PAGE_LIMIT);
  const hasMore = page < pages;

  useEffect(() => {
    if (!data || isLoading) return;
    const url = new URL(window.location.href);
    const filters = {
      search: searchQuery.trim(), status: statusFilter === 'all' ? '' : statusFilter,
      sort: sortField === 'name' ? '' : sortField, order: sortOrder === 'asc' ? '' : sortOrder,
      page: page === 1 ? '' : String(page),
    };
    for (const [key, value] of Object.entries(filters)) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    if (url.href !== location.href) history.replaceState(history.state, '', url);
  }, [data, isLoading, searchQuery, statusFilter, sortField, sortOrder, page]);

  const handleSearchChange = (value: string) => {
    setSuggestion(null);
    setSearchQuery(value);
    setPage(1);
  };

  const [searchSuggestion, setSuggestion] = useState<string | null>(null);
  useEffect(() => {
    const q = searchQuery.trim();
    const timer = setTimeout(() => {
      setSuggestion(data && !products.length && q.length >= 2 && q.length <= 200
        ? findClosestProductName(q, data.map(p => p.name)) : null);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchQuery, data, products]);

  const stats = useMemo(() => ({
    totalPositions: sorted.length,
    totalUnits: sorted.reduce((sum, p) => sum + p.balance, 0),
    totalAvailable: sorted.reduce((sum, p) => sum + p.available, 0),
    lowStockCount: sorted.filter(p => p.available < 5).length,
  }), [sorted]);

  const toggleSort = (field: SortField) => {
    setPage(1);
    setSortOrder(field === sortField && sortOrder === 'asc' ? 'desc' : 'asc');
    setSortField(field);
  };

  async function handleCreateProduct(e: React.FormEvent) {
    e.preventDefault();
    if (isCreating || isLoading) return;
    setCreateError('');
    const trimmed = newProductName.trim();
    if (!trimmed) return setCreateError('Введите название товара');
    if (Array.from(trimmed).length > 200) return setCreateError('Название не должно превышать 200 символов');
    setIsCreating(true);
    try {
      const item = await createProduct(trimmed);
      const rows = sortProducts([...(data ?? []), item], sortField, sortOrder);
      setSearchQuery('');
      setStatusFilter('all');
      setPage(Math.floor(rows.findIndex(p => p.id === item.id) / PAGE_LIMIT) + 1);
      setNewId(item.id);
      setNewProductName('');
      onNotify?.('Товар «' + item.name + '» добавлен', 'success');
      reload();
    } catch (err) {
      setCreateError(err instanceof ApiValidationError ? err.fields[0]?.message || err.message :
        err instanceof Error ? err.message : 'Не удалось создать товар.');
    } finally { setIsCreating(false); }
  }

  const kpiCards = [
    {
      label: 'Найдено позиций',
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
      label: 'Доступно менее 5 шт.',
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
      label: 'На складе',
      count: products.filter((p) => p.status === 'in_stock').length,
    },
    {
      id: 'reserved',
      label: 'В резерве',
      count: products.filter((p) => p.status === 'reserved').length,
    },
    {
      id: 'issued',
      label: 'Выдано',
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

      {!error && <div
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
      </div>}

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
            aria-label="Название нового товара" disabled={isCreating} value={newProductName}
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
            disabled={isCreating || isLoading || !!error}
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
          suggestion={!products.length && searchQuery.trim() ? searchSuggestion : null}
          onSelectSuggestion={(name) => handleSearchChange(name)}
        />

        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {filterTabs.map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {setStatusFilter(tab.id); setPage(1);}}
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
      {error ? <LoadError message={error} retry={reload}/> : isLoading ? (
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
                  Статус хранения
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
                  Резерв, шт.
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
              {filteredAndSortedProducts.map(product => (
                <tr
                  key={product.id}
                  data-new={product.id === newId}
                  onClick={() => onSelectProduct(product.id)}
                  className="table-row-hover"
                  style={{
                    borderBottom: '1px solid var(--border-color)',
                    cursor: 'pointer',
                  }}
                >
                  <td
                    style={{
                      padding: '14px 16px',
                      color: 'var(--accent)',
                      fontWeight: 600,
                    }}
                  >
                    <button className="name-button" type="button">{product.name}</button>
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

      {!error && sorted.length > 0 && (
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
          Страница <strong>{page} из {pages}</strong> · Показано {filteredAndSortedProducts.length} из {sorted.length}
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            type="button"
            disabled={page <= 1 || isLoading}
            onClick={() => setPage(page - 1)}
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
            onClick={() => setPage(page + 1)}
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
      )}
    </div>
  );
}
