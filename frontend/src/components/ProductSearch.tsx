interface ProductSearchProps {
  value: string;
  onChange: (newValue: string) => void;
}

export function ProductSearch({ value, onChange }: ProductSearchProps) {
  return (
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
      )}
    </div>
  );
}
