import { useState } from 'react';
import { ProductsPage } from './pages/ProductsPage';
import { ProductDetailsPage } from './pages/ProductDetailsPage';

function App() {
  const [selectedProductId, setSelectedProductId] = useState<number | null>(null);

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f3f4f6', fontFamily: 'sans-serif' }}>
      <header
        style={{
          backgroundColor: '#1e293b',
          color: '#ffffff',
          padding: '16px 24px',
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)',
        }}
      >
        <div
          style={{
            maxWidth: '960px',
            margin: '0 auto',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div
            onClick={() => setSelectedProductId(null)}
            style={{ fontSize: '20px', fontWeight: 700, cursor: 'pointer', letterSpacing: '0.3px' }}
          >
            InventarSklad
          </div>

          <nav style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              onClick={() => setSelectedProductId(null)}
              style={{
                padding: '8px 14px',
                fontSize: '14px',
                backgroundColor: selectedProductId === null ? '#3b82f6' : 'transparent',
                color: '#ffffff',
                border: '1px solid',
                borderColor: selectedProductId === null ? '#3b82f6' : '#475569',
                borderRadius: '6px',
                cursor: 'pointer',
              }}
            >
              Товары
            </button>
          </nav>
        </div>
      </header>

      <main style={{ maxWidth: '960px', margin: '0 auto', padding: '28px 20px' }}>
        <div
          style={{
            backgroundColor: '#ffffff',
            padding: '24px',
            borderRadius: '10px',
            boxShadow: '0 1px 3px rgba(0, 0, 0, 0.08)',
          }}
        >
          {selectedProductId !== null ? (
            <ProductDetailsPage
              productId={selectedProductId}
              onBack={() => setSelectedProductId(null)}
            />
          ) : (
            <ProductsPage onSelectProduct={setSelectedProductId} />
          )}
        </div>
      </main>
    </div>
  );
}

export default App;
