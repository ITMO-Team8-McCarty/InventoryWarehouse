import type { ProductStatus } from '../types/product';

interface StatusBadgeProps {
  status: ProductStatus;
}

const STATUS_CONFIG: Record<
  ProductStatus,
  { label: string; bg: string; color: string; border: string }
> = {
  in_stock: {
    label: 'В наличии',
    bg: '#e6f4ea',
    color: '#137333',
    border: '#ceead6',
  },
  issued: {
    label: 'Выдан',
    bg: '#fce8e6',
    color: '#c5221f',
    border: '#fad2cf',
  },
  reserved: {
    label: 'Зарезервирован',
    bg: '#fef7e0',
    color: '#b06000',
    border: '#feefc3',
  },
};

export function StatusBadge({ status }: StatusBadgeProps) {
  const config = STATUS_CONFIG[status] || {
    label: status,
    bg: '#f1f3f4',
    color: '#3c4043',
    border: '#dadce0',
  };

  return (
    <span
      style={{
        display: 'inline-block',
        padding: '4px 10px',
        fontSize: '13px',
        fontWeight: 500,
        borderRadius: '12px',
        backgroundColor: config.bg,
        color: config.color,
        border: `1px solid ${config.border}`,
        whiteSpace: 'nowrap',
      }}
    >
      {config.label}
    </span>
  );
}
