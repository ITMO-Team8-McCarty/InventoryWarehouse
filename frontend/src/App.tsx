feat/blue-theme-and-search
import { useEffect, useState } from 'react';
import { useState } from 'react';
main
import { ProductsPage } from './pages/ProductsPage';
import { ProductDetailsPage } from './pages/ProductDetailsPage';
import { OperationsPage } from './pages/OperationsPage';
import { OperationFormsPage } from './pages/OperationFormsPage';

type ActiveTab = 'products' | 'operations' | 'new-operation';

function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('products');
  const [selectedProductId, setSelectedProductId] = useState<number | null>(null);
feat/blue-theme-and-search
  const [toast, setToast] = useState<ToastData | null>(null);

  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('inventarsklad-theme');
    return saved === 'dark' ? 'dark' : 'light';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('inventarsklad-theme', theme);
  }, [theme]);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
  };

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

main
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
feat/blue-theme-and-search
    return (
    <div style={{ minHeight: '100vh', position: 'relative', color: 'var(--text-primary)' }}>
      <svg
        viewBox="0 0 1440 650"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        className="ambient-waves"
        style={{
          position: 'fixed',
          inset: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
          zIndex: 0,
        }}
      >
        <g
          stroke="var(--accent)"
          strokeWidth="2.4"
          strokeOpacity="0.18"
          strokeLinecap="round"
        >
          <path d="M-60 220 C 120 170, 150 400, 350 365 C 550 330, 620 80, 830 65 C 990 50, 920 270, 1080 290 C 1220 310, 1290 500, 1500 420" />
          <path d="M-60 248 C 110 198, 140 428, 355 393 C 565 358, 635 108, 845 93 C 1005 78, 910 298, 1070 318 C 1210 338, 1280 528, 1500 448" />
          <path d="M-60 276 C 100 226, 130 456, 360 421 C 580 386, 650 136, 860 121 C 1020 106, 900 326, 1060 346 C 1200 366, 1270 556, 1500 476" />
          <path d="M-60 304 C 90 254, 120 484, 365 449 C 595 414, 665 164, 875 149 C 1035 134, 890 354, 1050 374 C 1190 394, 1260 584, 1500 504" />
          <path d="M-60 332 C 80 282, 110 512, 370 477 C 610 442, 680 192, 890 177 C 1050 162, 880 382, 1040 402 C 1180 422, 1250 612, 1500 532" />
          <path d="M-60 360 C 70 310, 100 540, 375 505 C 625 470, 695 220, 905 205 C 1065 190, 870 410, 1030 430 C 1170 450, 1240 640, 1500 560" />
        </g>
      </svg>

      <svg
        viewBox="0 0 600 420"
        fill="none"
        className="ambient-waves-corner"
        style={{
          position: 'fixed',
          top: '-30px',
          right: '-40px',
          width: '540px',
          height: '380px',
          pointerEvents: 'none',
          zIndex: 0,
        }}
      >
        <g
          stroke="var(--accent)"
          strokeWidth="2.2"
          strokeOpacity="0.16"
          strokeLinecap="round"
        >
          <path d="M120 -20 C 170 70, 290 60, 340 150 C 390 240, 510 210, 620 290" />
          <path d="M148 -20 C 198 70, 318 60, 368 150 C 418 240, 538 210, 648 290" />
          <path d="M176 -20 C 226 70, 346 60, 396 150 C 446 240, 566 210, 676 290" />
          <path d="M204 -20 C 254 70, 374 60, 424 150 C 474 240, 594 210, 704 290" />
          <path d="M232 -20 C 282 70, 402 60, 452 150 C 502 240, 622 210, 732 290" />
        </g>
      </svg>

      <svg
        viewBox="0 0 1440 260"
        fill="none"
        preserveAspectRatio="xMidYMax slice"
        className="ambient-waves-bottom"
        style={{
          position: 'fixed',
          bottom: '-15px',
          left: 0,
          width: '100%',
          height: '240px',
          pointerEvents: 'none',
          zIndex: 0,
        }}
      >
        <g
          stroke="var(--accent)"
          strokeWidth="2.2"
          strokeOpacity="0.16"
          strokeLinecap="round"
        >
          <path d="M 160 280 C 380 280, 520 90, 720 90 C 920 90, 1060 280, 1280 280" />
          <path d="M 160 302 C 380 302, 520 112, 720 112 C 920 112, 1060 302, 1280 302" />
          <path d="M 160 324 C 380 324, 520 134, 720 134 C 920 134, 1060 324, 1280 324" />
          <path d="M 160 346 C 380 346, 520 156, 720 156 C 920 156, 1060 346, 1280 346" />
          <path d="M 160 368 C 380 368, 520 178, 720 178 C 920 178, 1060 368, 1280 368" />
        </g>
      </svg>
            <header

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f3f4f6', fontFamily: 'sans-serif' }}>
      <header
        main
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
feat/blue-theme-and-search
            <main style={{ maxWidth: '1040px', margin: '0 auto', padding: '28px 20px', position: 'relative', zIndex: 1 }}>

      <main style={{ maxWidth: '960px', margin: '0 auto', padding: '28px 20px' }}>
main
        <div
          style={{
            backgroundColor: '#ffffff',
            padding: '24px',
            borderRadius: '10px',
            boxShadow: '0 1px 3px rgba(0, 0, 0, 0.08)',
          }}
        >
          {activeTab === 'new-operation' ? (
feat/blue-theme-and-search
            <OperationFormsPage onNotify={showToast} />

            <OperationFormsPage />
main
          ) : activeTab === 'operations' ? (
            <OperationsPage />
          ) : selectedProductId !== null ? (
            <ProductDetailsPage
              productId={selectedProductId}
              onBack={() => setSelectedProductId(null)}
            />
          ) : (
feat/blue-theme-and-search
            <ProductsPage
              onSelectProduct={setSelectedProductId}
              onNotify={showToast}
            />

            <ProductsPage onSelectProduct={setSelectedProductId} />
main
          )}
        </div>
      </main>
    </div>
  );
}

export default App;
