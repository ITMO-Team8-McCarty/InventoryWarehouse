import { useEffect, useState } from 'react';
import type { Product, ProductStatus } from './types/product';
import { searchProducts } from './api/products';
import { ProductSearch } from './components/ProductSearch';

const STATUS_LABELS: Record<ProductStatus, string> = {
  in_stock: 'В наличии',
  issued: 'Выдан',
  reserved: 'Зарезервирован',
};

function App() {
  const [searchQuery, setSearchQuery] = useState('');
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(false);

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
    <div style={{ maxWidth: '800px', margin: '40px auto', padding: '0 20px', fontFamily: 'sans-serif' }}>
      <h1 style={{ marginBottom: '20px' }}>InventarSklad — Товары</h1>

      <ProductSearch value={searchQuery} onChange={setSearchQuery} />

      {isLoading ? (
        <p style={{ color: '#666' }}>Загрузка товаров...</p>
      ) : products.length === 0 ? (
        <div
          style={{
            padding: '24px',
            textAlign: 'center',
            backgroundColor: '#f9f9f9',
            border: '1px solid #e0e0e0',
            borderRadius: '8px',
            color: '#555',
          }}
        >
          {searchQuery.trim()
            ? `По запросу «${searchQuery.trim()}» ничего не найдено`
            : 'Список товаров пока пуст'}
        </div>
      ) : (
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr style={{ borderBottom: '2px solid #ddd', backgroundColor: '#f5f5f5' }}>
              <th style={{ padding: '12px' }}>Название</th>
              <th style={{ padding: '12px' }}>Статус</th>
              <th style={{ padding: '12px' }}>Остаток</th>
            </tr>
          </thead>
          <tbody>
            {products.map((product) => (
              <tr key={product.id} style={{ borderBottom: '1px solid #eee' }}>
                <td style={{ padding: '12px' }}>{product.name}</td>
                <td style={{ padding: '12px' }}>{STATUS_LABELS[product.status]}</td>
                <td style={{ padding: '12px' }}>{product.balance} шт.</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export default App;
