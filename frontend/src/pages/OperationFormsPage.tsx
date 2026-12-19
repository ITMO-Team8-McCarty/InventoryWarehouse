import { useEffect, useState } from 'react';
import type { OperationType, Product, ProductStatus } from '../types/product';
import {
  ApiValidationError,
  createProductOperation,
  getAvailableStatuses,
  searchProducts,
} from '../api/products';
import { StatusBadge } from '../components/StatusBadge';

interface OperationFormsPageProps {
  initialProductId?: number | null;
  initialOperationType?: OperationType;
  onNotify?: (message: string, type?: 'success' | 'error') => void;
}

const STATUS_LABELS: Record<ProductStatus, string> = {
  in_stock: 'В наличии',
  issued: 'Выдан',
  reserved: 'Зарезервирован',
};

const TAB_TITLES: Record<OperationType, string> = {
  income: 'Приход товара',
  outcome: 'Списание товара',
  move: 'Перемещение товара',
};

export function OperationFormsPage({
  initialProductId = null,
  initialOperationType = 'income',
  onNotify,
}: OperationFormsPageProps) {
  const [activeOperation, setActiveOperation] = useState<OperationType>(initialOperationType);
  const [products, setProducts] = useState<Product[]>([]);
  const [statuses, setStatuses] = useState<ProductStatus[]>(['in_stock', 'issued', 'reserved']);

  const [selectedProductId, setSelectedProductId] = useState<string>(
    initialProductId ? String(initialProductId) : ''
  );
  const [quantityInput, setQuantityInput] = useState<string>('');
  const [toStatus, setToStatus] = useState<ProductStatus>('issued');

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string>('');
  const [successMessage, setSuccessMessage] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadData = async () => {
    const [productsList, statusesList] = await Promise.all([
      searchProducts(''),
      getAvailableStatuses(),
    ]);
    setProducts(productsList);
    setStatuses(statusesList);

    if (initialProductId && initialOperationType === 'move') {
      const target = productsList.find((p) => p.id === initialProductId);
      if (target) {
        const nextStatus = statusesList.find((s) => s !== target.status);
        if (nextStatus) {
          setToStatus(nextStatus);
        }
      }
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const selectedProduct = products.find((p) => p.id === Number(selectedProductId)) || null;

  const handleSwitchOperation = (type: OperationType) => {
    setActiveOperation(type);
    setFieldErrors({});
    setGeneralError('');
    setSuccessMessage('');

    if (selectedProduct && type === 'move') {
      const nextStatus = statuses.find((s) => s !== selectedProduct.status);
      if (nextStatus) {
        setToStatus(nextStatus);
      }
    }
  };

  const handleProductChange = (newId: string) => {
    setSelectedProductId(newId);
    setFieldErrors({});
    setGeneralError('');
    setSuccessMessage('');

    const found = products.find((p) => p.id === Number(newId));
    if (found && activeOperation === 'move') {
      const nextStatus = statuses.find((s) => s !== found.status);
      if (nextStatus) {
        setToStatus(nextStatus);
      }
    }
  };

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};

    if (!selectedProduct) {
      errors.product = 'Пожалуйста, выберите товар из списка';
    }

    if (activeOperation === 'income' || activeOperation === 'outcome') {
      const num = Number(quantityInput);
      if (!quantityInput.trim() || !Number.isInteger(num) || num < 1 || num > 100000) {
        errors.quantity = 'Введите целое положительное число от 1 до 100 000';
      } else if (
        activeOperation === 'outcome' &&
        selectedProduct &&
        num > selectedProduct.balance
      ) {
        errors.quantity = `Нельзя списать больше текущего остатка (${selectedProduct.balance} шт.)`;
      }
    }

    if (activeOperation === 'move') {
      if (!toStatus) {
        errors.to_status = 'Выберите новый статус хранения';
      } else if (selectedProduct && toStatus === selectedProduct.status) {
        errors.to_status = 'Новый статус должен отличаться от текущего статуса товара';
      }
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneralError('');
    setSuccessMessage('');


    if (!validateForm() || !selectedProduct) {
      return;
    }

    setIsSubmitting(true);
    try {
      if (activeOperation === 'move') {
        await createProductOperation(selectedProduct.id, {
          type: 'move',
          to_status: toStatus,
        });
      } else {
        await createProductOperation(selectedProduct.id, {
          type: activeOperation,
          quantity: Number(quantityInput),
        });
      }

      await loadData();
      setQuantityInput('');
      setFieldErrors({});
      setSuccessMessage(`Операция «${TAB_TITLES[activeOperation]}» успешно выполнена!`);
      onNotify?.(`Операция «${TAB_TITLES[activeOperation]}» выполнена`, 'success');

    } catch (err) {
      if (err instanceof ApiValidationError) {
        setGeneralError(err.message);
        const mapped: Record<string, string> = {};
        for (const item of err.fields) {
          mapped[item.field] = item.message;
        }
        setFieldErrors(mapped);
      } else {
        setGeneralError('Не удалось выполнить операцию. Попробуйте еще раз.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };
    return (
    <div>
      <div style={{ marginBottom: '20px' }}>
        <h2 style={{ margin: '0 0 6px 0', fontSize: '22px', fontWeight: 700, color: 'var(--text-primary)' }}>
          Оформление складских операций
        </h2>
        <p style={{ margin: 0, fontSize: '14px', color: 'var(--text-secondary)' }}>
          Выберите тип действия, укажите товар и заполните параметры операции
        </p>
      </div>

      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '24px' }}>
        {(['income', 'outcome', 'move'] as OperationType[]).map((type) => {
          const isActive = activeOperation === type;
          return (
            <button
              key={type}
              type="button"
              onClick={() => handleSwitchOperation(type)}
              style={{
                padding: '10px 18px',
                fontSize: '14px',
                fontWeight: 600,
                borderRadius: '8px',
                border: '1px solid',
                borderColor: isActive ? 'var(--accent)' : 'var(--border-color)',
                backgroundColor: isActive ? 'var(--accent)' : 'var(--bg-subtle)',
                color: isActive ? 'var(--accent-text)' : 'var(--text-primary)',
                cursor: 'pointer',
              }}
            >
              {TAB_TITLES[type]}
            </button>
          );
        })}
      </div>

      <form
        onSubmit={handleSubmit}
        style={{
          maxWidth: '520px',
          padding: '24px',
          backgroundColor: 'var(--bg-subtle)',
          border: '1px solid var(--border-color)',
          borderRadius: '12px',
        }}
      >
        <h3 style={{ marginTop: 0, marginBottom: '18px', fontSize: '18px', color: 'var(--text-primary)' }}>
          {TAB_TITLES[activeOperation]}
        </h3>

        <div style={{ marginBottom: '16px' }}>
          <label
            htmlFor="product-select"
            style={{ display: 'block', marginBottom: '6px', fontSize: '14px', color: 'var(--text-secondary)' }}
          >
            Товар
          </label>
          <select
            id="product-select"
            value={selectedProductId}
            onChange={(e) => handleProductChange(e.target.value)}
            style={{
              width: '100%',
              padding: '10px 12px',
              fontSize: '15px',
              borderRadius: '8px',
              border: '1px solid',
              borderColor: fieldErrors.product ? 'var(--danger)' : 'var(--border-color)',
              backgroundColor: 'var(--bg-card)',
              color: 'var(--text-primary)',
              outline: 'none',
            }}
          >
            <option value="">-- Выберите товар --</option>
            {products.map((product) => (
              <option key={product.id} value={product.id}>
                {product.name} (остаток: {product.balance} шт.)
              </option>
            ))}
          </select>
          {fieldErrors.product && (
            <div style={{ color: 'var(--danger)', fontSize: '13px', marginTop: '4px' }}>
              {fieldErrors.product}
            </div>
          )}
        </div>

        {selectedProduct && (
          <div
            style={{
              padding: '12px 14px',
              marginBottom: '16px',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              borderRadius: '8px',
              fontSize: '14px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '8px',
            }}
          >
            <span style={{ color: 'var(--text-secondary)' }}>
              Текущий остаток: <strong style={{ color: 'var(--text-primary)' }}>{selectedProduct.balance} шт.</strong>
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-secondary)' }}>
              Статус: <StatusBadge status={selectedProduct.status} />
            </span>
          </div>
        )}

        {activeOperation === 'move' ? (
          <div style={{ marginBottom: '20px' }}>
            <label
              htmlFor="status-select"
              style={{ display: 'block', marginBottom: '6px', fontSize: '14px', color: 'var(--text-secondary)' }}
            >
              Новый статус хранения
            </label>
            <select
              id="status-select"
              value={toStatus}
              onChange={(e) => {
                setToStatus(e.target.value as ProductStatus);
                setFieldErrors({});
              }}
              style={{
                width: '100%',
                padding: '10px 12px',
                fontSize: '15px',
                borderRadius: '8px',
                border: '1px solid',
                borderColor: fieldErrors.to_status ? 'var(--danger)' : 'var(--border-color)',
                backgroundColor: 'var(--bg-card)',
                color: 'var(--text-primary)',
                outline: 'none',
              }}
            >
              {statuses.map((st) => (
                <option
                  key={st}
                  value={st}
                  disabled={selectedProduct ? st === selectedProduct.status : false}
                >
                  {STATUS_LABELS[st] || st}
                  {selectedProduct && st === selectedProduct.status ? ' (текущий)' : ''}
                </option>
              ))}
            </select>
            {fieldErrors.to_status && (
              <div style={{ color: 'var(--danger)', fontSize: '13px', marginTop: '4px' }}>
                {fieldErrors.to_status}
              </div>
            )}
          </div>
        ) : (
          <div style={{ marginBottom: '20px' }}>
            <label
              htmlFor="quantity-input"
              style={{ display: 'block', marginBottom: '6px', fontSize: '14px', color: 'var(--text-secondary)' }}
            >
              Количество (шт.)
            </label>
            <input
              id="quantity-input"
              type="number"
              min={1}
              max={100000}
              step={1}
              value={quantityInput}
              onChange={(e) => {
                setQuantityInput(e.target.value);
                setFieldErrors({});
              }}
              placeholder="Введите целое число от 1 до 100 000"
              style={{
                width: '100%',
                padding: '10px 12px',
                fontSize: '15px',
                borderRadius: '8px',
                border: '1px solid',
                borderColor: fieldErrors.quantity ? 'var(--danger)' : 'var(--border-color)',
                backgroundColor: 'var(--bg-card)',
                color: 'var(--text-primary)',
                outline: 'none',
              }}
            />
            {fieldErrors.quantity && (
              <div style={{ color: 'var(--danger)', fontSize: '13px', marginTop: '4px' }}>
                {fieldErrors.quantity}
              </div>
            )}
          </div>
        )}

        {generalError && (
          <div
            style={{
              padding: '12px',
              marginBottom: '16px',
              backgroundColor: 'var(--danger-soft)',
              border: '1px solid var(--border-color)',
              borderRadius: '8px',
              color: 'var(--danger)',
              fontSize: '14px',
            }}
          >
            {generalError}
          </div>
        )}

        {successMessage && (
          <div
            style={{
              padding: '12px',
              marginBottom: '16px',
              backgroundColor: 'var(--success-soft)',
              border: '1px solid var(--border-color)',
              borderRadius: '8px',
              color: 'var(--success)',
              fontSize: '14px',
            }}
          >
            {successMessage}
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          style={{
            width: '100%',
            padding: '12px 16px',
            fontSize: '15px',
            fontWeight: 600,
            backgroundColor: 'var(--accent)',
            color: 'var(--accent-text)',
            border: 'none',
            borderRadius: '8px',
            cursor: isSubmitting ? 'not-allowed' : 'pointer',
            opacity: isSubmitting ? 0.7 : 1,
          }}
        >
          {isSubmitting ? 'Выполнение...' : `Подтвердить: ${TAB_TITLES[activeOperation]}`}
        </button>
      </form>
    </div>
  );
}
