import { useId, useMemo, useState } from 'react';
import type { Product } from '../types/product';

interface Props {
  products: Product[];
  selected?: Product;
  onSelect: (item?: Product) => void;
  disabled?: boolean;
  invalid?: boolean;
}

export function ProductPicker({products, selected, onSelect, disabled, invalid}: Props) {
  const id = useId();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter(p => p.name.toLowerCase().includes(q) || '#' + p.id === q);
  }, [products, query]);
  const active = matches[index] ? index : 0;
  function choose(p: Product) {
    onSelect(p);
    setOpen(false);
    setQuery('');
    setIndex(0);
    document.getElementById('product-select')?.blur();
  }
  function move(next: number) {
    if (!matches.length) return;
    const i = (next + matches.length) % matches.length;
    setIndex(i);
    document.getElementById(id + '-' + i)?.scrollIntoView({block: 'nearest'});
  }
  return (
    <div className="product-picker">
      <input id="product-select" className="field" role="combobox" aria-label="Товар"
        aria-invalid={invalid} aria-controls={open ? id : undefined} aria-expanded={open} aria-autocomplete="list"
        aria-activedescendant={open && matches.length ? id + '-' + active : undefined}
        disabled={disabled} placeholder="Введите название или #ID" autoComplete="off"
        value={selected ? selected.name + '  #' + selected.id : query}
        onFocus={e => { if (selected) e.target.select(); setOpen(true); }}
        onClick={e => { if (selected) e.currentTarget.select(); setOpen(true); }}
        onBlur={() => setOpen(false)}
        onChange={e => {
          onSelect(undefined);
          setQuery(e.target.value);
          setIndex(0);
          setOpen(true);
          const list = document.getElementById(id);
          if (list) list.scrollTop = 0;
        }}
        onKeyDown={e => {
          if (e.key === 'Escape') { setOpen(false); return; }
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            if (!open) setOpen(true);
            else move(active + (e.key === 'ArrowDown' ? 1 : -1));
          }
          if (e.key === 'Enter' && open) {
            e.preventDefault();
            if (matches[active]) choose(matches[active]);
          }
        }}
      />
      {(selected || query) && !disabled && (
        <button type="button" className="clear-picker" aria-label="Очистить выбор товара"
          onClick={() => { onSelect(undefined); setQuery(''); setIndex(0);
            document.getElementById('product-select')?.focus(); setOpen(true); }}>✕</button>
      )}
      {open && !disabled && (
        <div className="product-options" id={id} role="listbox" aria-label="Подходящие товары">
          {matches.map((p, i) => (
            <div key={p.id} id={id + '-' + i} role="option" aria-selected={i === active}
              onMouseDown={e => e.preventDefault()} onClick={() => choose(p)}>
              <strong>{p.name}</strong>
              <small>#{p.id} · Доступно {p.available} из {p.balance} шт.</small>
            </div>
          ))}
          {!matches.length && <div className="picker-empty">{products.length
            ? 'Товар не найден. Проверьте название.' : 'Сначала добавьте товар на вкладке «Товары».'}</div>}
        </div>
      )}
    </div>
  );
}
