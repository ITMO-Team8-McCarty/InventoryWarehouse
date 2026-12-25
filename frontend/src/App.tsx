import { useEffect, useState } from 'react';
import { ProductsPage } from './pages/ProductsPage';
import { ProductDetailsPage } from './pages/ProductDetailsPage';
import { OperationsPage } from './pages/OperationsPage';
import { OperationFormsPage } from './pages/OperationFormsPage';
import { ReservationsPage } from './pages/ReservationsPage';

type ActiveTab = 'products' | 'operations' | 'reservations' | 'new-operation';
type ThemeMode = 'light' | 'dark';

interface ToastData {
  message: string;
  type: 'success' | 'error';
}

function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('products');
  const [reservationProduct, setReservationProduct] = useState<number>();
  const [selectedProductId, setSelectedProductId] = useState<number | null>(null);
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

  const openProductsTab = () => {
    setToast(null);
    setActiveTab('products');
    setSelectedProductId(null);
  };

  const openOperationsTab = () => {
    setToast(null);
    setActiveTab('operations');
    setSelectedProductId(null);
  };

  const openReservationsTab = (productId?: number) => {
    setToast(null);
    setReservationProduct(productId);
    setActiveTab('reservations');
    setSelectedProductId(null);
  };

  const openNewOperationTab = () => {
    setToast(null);
    setActiveTab('new-operation');
    setSelectedProductId(null);
  };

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
        <g stroke="var(--accent)" strokeWidth="2.4" strokeOpacity="0.18" strokeLinecap="round">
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
        <g stroke="var(--accent)" strokeWidth="2.2" strokeOpacity="0.16" strokeLinecap="round">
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
        <g stroke="var(--accent)" strokeWidth="2.2" strokeOpacity="0.16" strokeLinecap="round">
          <path d="M 160 280 C 380 280, 520 90, 720 90 C 920 90, 1060 280, 1280 280" />
          <path d="M 160 302 C 380 302, 520 112, 720 112 C 920 112, 1060 302, 1280 302" />
          <path d="M 160 324 C 380 324, 520 134, 720 134 C 920 134, 1060 324, 1280 324" />
          <path d="M 160 346 C 380 346, 520 156, 720 156 C 920 156, 1060 346, 1280 346" />
          <path d="M 160 368 C 380 368, 520 178, 720 178 C 920 178, 1060 368, 1280 368" />
        </g>
      </svg>
      <header
        style={{
          backgroundColor: 'var(--bg-card)',
          backdropFilter: 'blur(8px)',
          borderBottom: '1px solid var(--border-color)',
          padding: '14px 24px',
          boxShadow: 'var(--shadow-sm)',
          position: 'sticky',
          top: 0,
          zIndex: 10,
        }}
      >
        <div
          style={{
            maxWidth: '1040px',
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
            className="brand-heading"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              fontSize: '24px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            <span
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-text)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '16px',
              }}
            >
              📦
            </span>
            <span className="brand-heading">InventarSklad</span>
          </div>

          <nav style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
            <button
              type="button"
              onClick={openProductsTab}
              style={{
                padding: '8px 14px',
                fontSize: '14px',
                fontWeight: 600,
                backgroundColor: activeTab === 'products' ? 'var(--accent-soft)' : 'transparent',
                color: activeTab === 'products' ? 'var(--accent)' : 'var(--text-secondary)',
                border: '1px solid',
                borderColor: activeTab === 'products' ? 'var(--accent)' : 'transparent',
                borderRadius: '8px',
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
                fontWeight: 600,
                backgroundColor: activeTab === 'operations' ? 'var(--accent-soft)' : 'transparent',
                color: activeTab === 'operations' ? 'var(--accent)' : 'var(--text-secondary)',
                border: '1px solid',
                borderColor: activeTab === 'operations' ? 'var(--accent)' : 'transparent',
                borderRadius: '8px',
                cursor: 'pointer',
              }}
            >
              Журнал операций
            </button>

            <button
              type="button"
              onClick={() => openReservationsTab()}
              style={{
                padding: '8px 14px',
                fontSize: '14px',
                fontWeight: 600,
                backgroundColor: activeTab === 'reservations' ? 'var(--accent-soft)' : 'transparent',
                color: activeTab === 'reservations' ? 'var(--accent)' : 'var(--text-secondary)',
                border: '1px solid',
                borderColor: activeTab === 'reservations' ? 'var(--accent)' : 'transparent',
                borderRadius: '8px',
                cursor: 'pointer',
              }}
            >
              Резервы
            </button>

            <button
              type="button"
              onClick={openNewOperationTab}
              style={{
                padding: '8px 16px',
                fontSize: '14px',
                fontWeight: 600,
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-text)',
                border: 'none',
                borderRadius: '8px',
                cursor: 'pointer',
              }}
            >
              + Провести операцию
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              title="Переключить тему оформления"
              style={{
                padding: '8px 12px',
                fontSize: '14px',
                backgroundColor: 'var(--bg-subtle)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-color)',
                borderRadius: '8px',
                cursor: 'pointer',
              }}
            >
              {theme === 'light' ? '🌙 Темная' : '☀️ Светлая'}
            </button>
          </nav>
        </div>
      </header>

      <main style={{ maxWidth: '1040px', margin: '0 auto', padding: '28px 20px', position: 'relative', zIndex: 1 }}>
        <div
          key={`${activeTab}-${selectedProductId ?? 'list'}`}
          className="page-transition"
          style={{
            backgroundColor: 'var(--bg-card)',
            backdropFilter: 'blur(8px)',
            padding: '24px',
            borderRadius: '14px',
            border: '1px solid var(--border-color)',
            boxShadow: 'var(--shadow-md)',
          }}
        >
          {activeTab === 'new-operation' ? (
            <OperationFormsPage onReserve={openReservationsTab} onNotify={showToast} />
          ) : activeTab === 'operations' ? (
            <OperationsPage onNotify={showToast} />
          ) : activeTab === 'reservations' ? (
            <ReservationsPage initialProductId={reservationProduct} onNotify={showToast} />
          ) : selectedProductId !== null ? (
            <ProductDetailsPage
              productId={selectedProductId}
              onBack={() => setSelectedProductId(null)}
              onNotify={showToast}
            />
          ) : (
            <ProductsPage
              onSelectProduct={setSelectedProductId}
              onNotify={showToast}
            />
          )}
        </div>
      </main>

      {toast && (
        <div
          role="status" className="toast-banner"
          style={{
            position: 'fixed',
            right: '24px',
            bottom: '24px',
            zIndex: 50,
            padding: '13px 18px',
            borderRadius: '10px',
            backgroundColor: toast.type === 'success' ? 'var(--bg-card)' : 'var(--danger-soft)',
            color: toast.type === 'success' ? 'var(--success)' : 'var(--danger)',
            border: '1px solid',
            borderColor: toast.type === 'success' ? 'var(--success)' : 'var(--danger)',
            boxShadow: 'var(--shadow-md)',
            fontSize: '14px',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <span>{toast.type === 'success' ? '✓' : '✕'}</span>
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}

export default App;
