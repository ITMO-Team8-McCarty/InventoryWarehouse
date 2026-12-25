interface ProductSearchProps {
  value: string;
  onChange: (newValue: string) => void;
  suggestion?: string | null;
  onSelectSuggestion?: (suggestedName: string) => void;
}

export function ProductSearch({
  value,
  onChange,
  suggestion,
  onSelectSuggestion,
}: ProductSearchProps) {
  return (
feat/blue-theme-and-search
    <div style={{ flex: 1, minWidth: '240px' }}>
      <div style={{ position: 'relative' }}>
        <span
          style={{
            position: 'absolute',
            left: '12px',
            top: '50%',
            transform: 'translateY(-50%)',
            color: 'var(--text-muted)',
            fontSize: '15px',
            pointerEvents: 'none',
          }}
        >
          🔍
        </span>
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Поиск товаров по названию..."
          style={{
            width: '100%',
            padding: '10px 38px 10px 36px',
            fontSize: '14px',
            backgroundColor: 'var(--bg-card)',
            color: 'var(--text-primary)',
            border: '1px solid var(--border-color)',
            borderRadius: '8px',
            outline: 'none',
          }}
        />
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            title="Очистить поиск"
            style={{
              position: 'absolute',
              right: '8px',
              top: '50%',
              transform: 'translateY(-50%)',
              padding: '4px 8px',
              fontSize: '12px',
              backgroundColor: 'var(--bg-subtle)',
              color: 'var(--text-secondary)',
              border: '1px solid var(--border-color)',
              borderRadius: '6px',
              cursor: 'pointer',
            }}
          >
            ✕
          </button>
        )}
      </div>

      {suggestion && onSelectSuggestion && (
        <div
          style={{
            marginTop: '6px',
            fontSize: '13px',
            color: 'var(--text-secondary)',
          }}
        >
          Возможно, вы имели в виду:{' '}
          <button
            type="button"
            onClick={() => onSelectSuggestion(suggestion)}
            style={{
              padding: 0,
              background: 'none',
              border: 'none',
              color: 'var(--accent)',
              fontWeight: 600,
              textDecoration: 'underline',
              cursor: 'pointer',
              fontSize: '13px',
            }}
          >
            {suggestion}
          </button>
        </div>
    <div style={{ display: 'flex', gap: '8px', marginBottom: '20px' }}>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Поиск товаров по названию..."
        style={{
          flex: 1,
          padding: '10px 14px',
          backgroundColor: '#ffffff',
          color: '#111827',
          fontSize: '16px',
          border: '1px solid #ccc',
          borderRadius: '6px',
        }}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          style={{
            padding: '10px 16px',
            fontSize: '14px',
            backgroundColor: '#f0f0f0',
            border: '1px solid #ccc',
            borderRadius: '6px',
            cursor: 'pointer',
          }}
        >
          Очистить
        </button>
main
      )}
    </div>
  );
}
