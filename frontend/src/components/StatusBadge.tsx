import type { ProductStatus } from '../types/product';

interface StatusBadgeProps {
  status: ProductStatus;
}

const STATUS_CONFIG: Record<
  ProductStatus,
  { label: string; bg: string; color: string; dot: string }
> = {
  in_stock: {
    label: 'В наличии',
    bg: 'var(--success-soft)',
    color: 'var(--success)',
    dot: 'var(--success)',
  },
  issued: {
    label: 'Выдан',
    bg: 'var(--danger-soft)',
    color: 'var(--danger)',
    dot: 'var(--danger)',
  },
  reserved: {
    label: 'Зарезервирован',
    bg: 'var(--warning-soft)',
    color: 'var(--warning)',
    dot: 'var(--warning)',
  },
};

export function StatusBadge({ status }: StatusBadgeProps) {
  const config = STATUS_CONFIG[status] || {
    label: status,
    bg: 'var(--bg-subtle)',
    color: 'var(--text-secondary)',
    dot: 'var(--text-muted)',
  };

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        padding: '4px 10px',
        fontSize: '12px',
        fontWeight: 600,
        borderRadius: '999px',
        backgroundColor: config.bg,
        color: config.color,
        border: '1px solid var(--border-color)',
        whiteSpace: 'nowrap',
      }}
    >
      <span
        style={{
          width: '6px',
          height: '6px',
          borderRadius: '50%',
          backgroundColor: config.dot,
        }}
      />
      {config.label}
    </span>
  );
}
