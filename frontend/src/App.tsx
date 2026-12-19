import { useState } from 'react';
import { ProductsPage } from './pages/ProductsPage';
import { ProductDetailsPage } from './pages/ProductDetailsPage';
import { OperationsPage } from './pages/OperationsPage';
import { OperationFormsPage } from './pages/OperationFormsPage';

type ActiveTab = 'products' | 'operations' | 'new-operation';

function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('products');
  const [selectedProductId, setSelectedProductId] = useState<number | null>(null);

  const openProductsTab = () => {
    setActiveTab('products');
    setSelectedProductId(null);
  };

  const openOperationsTab = () => {
    setActiveTab('operations');
    setSelectedProductId(null);
  };

  const openNewOperationTab = () => {
    setActiveTab('new-operation');
    setSelectedProductId(null);
  };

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
            onClick={openProductsTab}
            style={{ fontSize: '20px', fontWeight: 700, cursor: 'pointer', letterSpacing: '0.3px' }}
          >
            InventarSklad
          </div>

          <nav style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={openProductsTab}
              style={{
                padding: '8px 14px',
                fontSize: '14px',
                backgroundColor: activeTab === 'products' ? '#3b82f6' : 'transparent',
                color: '#ffffff',
                border: '1px solid',
                borderColor: activeTab === 'products' ? '#3b82f6' : '#475569',
                borderRadius: '6px',
                cursor: 'pointer',
              }}
            >
              Товары
            </button>

            <button
              type="button"
              onClick={openOperationsTab}
              style={{
                padding: '8px 14px',
                fontSize: '14px',
                backgroundColor: activeTab === 'operations' ? '#3b82f6' : 'transparent',
                color: '#ffffff',
                border: '1px solid',
                borderColor: activeTab === 'operations' ? '#3b82f6' : '#475569',
                borderRadius: '6px',
                cursor: 'pointer',
              }}
            >
              Журнал операций
            </button>

            <button
              type="button"
              onClick={openNewOperationTab}
              style={{
                padding: '8px 14px',
                fontSize: '14px',
                backgroundColor: activeTab === 'new-operation' ? '#10b981' : '#059669',
                color: '#ffffff',
                border: '1px solid',
                borderColor: activeTab === 'new-operation' ? '#34d399' : '#059669',
                borderRadius: '6px',
                cursor: 'pointer',
              }}
            >
              + Провести операцию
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
          {activeTab === 'new-operation' ? (
            <OperationFormsPage />
          ) : activeTab === 'operations' ? (
            <OperationsPage />
          ) : selectedProductId !== null ? (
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
