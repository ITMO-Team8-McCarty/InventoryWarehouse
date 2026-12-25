import { useState } from 'react';
import { ApiValidationError, createProductOperation, getAvailableStatuses, searchProducts } from '../api/products';
import { ProductPicker } from '../components/ProductPicker';
import { LoadError } from '../components/LoadError';
import { StatusBadge } from '../components/StatusBadge';
import { useResource } from '../hooks/useResource';
import type { OperationType, ProductStatus } from '../types/product';
import { statusNames, transition } from '../utils/status';

interface Props {
  onNotify: (message: string, type?: 'success' | 'error') => void;
  onReserve: (productId?: number) => void;
}

const actions = {
  income: ['Приход товара', 'Оформить приход'],
  outcome: ['Списание товара', 'Списать товар'],
  move: ['Перемещение товара', 'Изменить статус'],
};

async function loadForm() {
  const [products, statuses] = await Promise.all([searchProducts(), getAvailableStatuses()]);
  return { products, statuses };
}

export function OperationFormsPage({ onNotify, onReserve }: Props) {
  const {data, loading, error, reload} = useResource(loadForm);
  const [type, setType] = useState<OperationType>('income');
  const [productId, setProductId] = useState<number>();
  const [quantity, setQuantity] = useState('');
  const [target, setTarget] = useState<ProductStatus | ''>('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState('');
  const product = data?.products.find(p => p.id === productId);
  const busy = saving || loading;
  const isMove = type === 'move';

  function reset() {
    setErrors({});
    setSuccess('');
    setTarget('');
    setQuantity('');
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setSuccess('');
    const invalid: Record<string, string> = {};
    if (!product) invalid.product = 'Выберите товар из результатов поиска.';
    const count = Number(quantity);
    if (isMove) {
      if (!target || target === product?.status) invalid.to_status = 'Выберите другой статус.';
    } else if (!Number.isInteger(count) || count < 1 || count > 100000) {
      invalid.quantity = 'Введите целое число от 1 до 100 000.';
    } else if (type === 'outcome' && product && count > product.available) {
      invalid.quantity = 'Нельзя списать больше доступного остатка. Доступно ' + product.available + ' шт.';
    }
    setErrors(invalid);
    if (!product || Object.keys(invalid).length) return;
    setSaving(true);
    try {
      if (type === 'move') {
        if (!target) return;
        const change = {from_status: product.status, to_status: target};
        await createProductOperation(product.id, {type, ...change});
        setSuccess(transition(change) + '. Остаток не изменился.');
      } else {
        await createProductOperation(product.id, {type, quantity: count});
        setSuccess((type === 'income' ? 'Поступило ' : 'Списано ') + count + ' шт.');
      }
      setQuantity('');
      setTarget('');
      onNotify('Операция записана в журнал');
      reload();
    } catch (err) {
      if (err instanceof ApiValidationError) {
        const fields: Record<string, string> = {};
        for (const f of err.fields) fields[f.field] = f.message;
        if (!fields.quantity && !fields.to_status) fields.form = fields.from_status || err.message;
        setErrors(fields);
        if (fields.from_status || err.status === 404 || err.code === 'insufficient_stock') {
          setTarget('');
          reload();
        }
      } else setErrors({form: err instanceof Error ? err.message : 'Не удалось сохранить операцию.'});
    } finally { setSaving(false); }
  }

  return (
    <div>
      <h2 style={{margin: '0 0 18px'}}>Оформление складских операций</h2>
      <div className="operation-tabs">
        {(Object.keys(actions) as OperationType[]).map(key =>
          <button key={key} type="button" className="light-button" disabled={saving}
            aria-pressed={key === type} onClick={() => {setType(key); reset();}}>
            {actions[key][0]}
          </button>)}
      </div>
      {error && <LoadError message={error} retry={reload} />}
      {!data && loading && <p>Загрузка товаров…</p>}
      {success && <p role="status" className="save-result">{success}</p>}
      {data && (
        <div className="operation-layout">
          <form noValidate onSubmit={submit} className="operation-form">
            <label htmlFor="product-select">Товар</label>
            <ProductPicker products={data.products} selected={product}
              onSelect={item => {setProductId(item?.id); reset();}}
              disabled={busy} invalid={!!errors.product} />
            {errors.product && <div role="alert">{errors.product}</div>}
            {product && <div className="balance-line">
              <span>Остаток <b>{product.balance}</b> · В резерве <b>{product.reserved_quantity}</b> · Доступно <b>{product.available} шт.</b></span>
            </div>}
            {isMove ? (
              <>
                <div className="current-status">Текущий статус
                  {product ? <StatusBadge status={product.status}/> : <span>Выберите товар</span>}
                </div>
                <label htmlFor="status-select">Новый статус хранения</label>
                <select id="status-select" className="field" disabled={busy || !product}
                  value={target} onChange={e => {
                    setTarget(e.target.value as ProductStatus | ''); setErrors({}); setSuccess('');
                  }}>
                  <option value="">Выберите новый статус</option>
                  {data.statuses.filter(s => s !== product?.status).map(s =>
                    <option key={s} value={s}>{statusNames[s]}</option>)}
                </select>
                {errors.to_status && <div role="alert">{errors.to_status}</div>}
                {product && target && <div className="status-preview">
                  {transition({from_status: product.status, to_status: target})}
                </div>}
              </>
            ) : (
              <>
                <label htmlFor="quantity-input">Количество, шт.</label>
                <input id="quantity-input" className="field" type="number" step={1} min={1} max={100000}
                  disabled={busy} placeholder="От 1 до 100 000" value={quantity}
                  onChange={e => {setQuantity(e.target.value); setErrors({}); setSuccess('');}}/>
                {errors.quantity && <div role="alert">{errors.quantity}</div>}
              </>
            )}
            {errors.form && <div role="alert">{errors.form}</div>}
            <button type="submit" className="primary-button" disabled={busy}>
              {saving ? 'Сохранение…' : actions[type][1]}
            </button>
          </form>
          <aside className="operation-help">
            {isMove ? <>
              <h3>Что изменится при перемещении?</h3>
              <p>Изменится статус всей позиции. Остаток и доступное количество останутся прежними.</p>
              <p><b>На складе</b> — товар находится на хранении.</p>
              <p><b>Выдано</b> — товар передали в пользование. Для уменьшения остатка оформите списание.</p>
              <p><b>В резерве</b> — отметка в карточке. Чтобы отложить конкретное количество, создайте резерв.</p>
              <button type="button" className="light-button" disabled={busy}
                onClick={() => onReserve(product?.id)}>Перейти к резервам →</button>
            </> : <>
              <h3>{type === 'income' ? 'Приёмка на склад' : 'Списание со склада'}</h3>
              <p>{type === 'income'
                ? 'Укажите, сколько единиц поступило. Это количество прибавится к текущему остатку.'
                : 'Списать можно только доступные единицы. В них не входят активные резервы.'}</p>
              {product && <p>Статус хранения <StatusBadge status={product.status}/></p>}
              {product && Number.isInteger(Number(quantity)) && Number(quantity) > 0 &&
                Number(quantity) <= 100000 && (type === 'income' || Number(quantity) <= product.available) &&
                <p className="status-preview">Остаток после операции — {product.balance + (type === 'income' ? 1 : -1) * Number(quantity)} шт.</p>}
            </>}
          </aside>
        </div>
      )}
    </div>
  );
}
