import { useEffect, useState } from 'react';
import type { Product, ProductStatus } from './types/product';
import { getProductsList } from './api/products';
import { ProductDetailsPage } from './pages/ProductDetailsPage';

const STATUS_LABELS: Record<ProductStatus, string> = {
  in_stock: 'В наличии',
  issued: 'Выдан',
  reserved: 'Зарезервирован',
};

function App() {
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<number | null>(null);

  useEffect(() => {
    getProductsList().then(setProducts);
  }, []);

  return (
    <div style={{ maxWidth: '800px', margin: '40px auto', padding: '0 20px', fontFamily: 'sans-serif' }}>
      <h1 style={{ marginBottom: '24px' }}>InventarSklad</h1>

      {selectedProductId !== null ? (
        <ProductDetailsPage
          productId={selectedProductId}
          onBack={() => setSelectedProductId(null)}
        />
      ) : (
        <div>
          <p style={{ color: '#555', marginBottom: '16px' }}>
            Выберите товар из списка, чтобы открыть его карточку:
          </p>

          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid #ddd', backgroundColor: '#f5f5f5' }}>
                <th style={{ padding: '12px' }}>ID</th>
                <th style={{ padding: '12px' }}>Название</th>
                <th style={{ padding: '12px' }}>Статус</th>
                <th style={{ padding: '12px' }}>Остаток</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => (
                <tr
                  key={product.id}
                  onClick={() => setSelectedProductId(product.id)}
                  style={{ borderBottom: '1px solid #eee', cursor: 'pointer' }}
                >
                  <td style={{ padding: '12px' }}>#{product.id}</td>
                  <td style={{ padding: '12px', color: '#0d6efd', textDecoration: 'underline' }}>
                    {product.name}
                  </td>
                  <td style={{ padding: '12px' }}>{STATUS_LABELS[product.status]}</td>
                  <td style={{ padding: '12px' }}>{product.balance} шт.</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div style={{ marginTop: '24px' }}>
            <button
              type="button"
              onClick={() => setSelectedProductId(999)}
              style={{
                padding: '8px 14px',
                fontSize: '13px',
                color: '#212529',
                backgroundColor: '#f8f9fa',
                border: '1px solid #ccc',
                borderRadius: '6px',
                cursor: 'pointer',
              }}
            >
              Проверить несуществующий товар (ID #999)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
