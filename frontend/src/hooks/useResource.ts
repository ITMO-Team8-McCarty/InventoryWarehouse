import { useEffect, useState } from 'react';

// После записи обновляем данные отдельным запросом. Ошибка чтения
// не должна предлагать повторно провести уже сохранённую операцию.
export function useResource<T>(load: () => Promise<T>) {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{
    revision: number;
    data?: T;
    error?: string;
    loader: typeof load;
  }>();
  useEffect(() => {
    let active = true;
    // В режиме разработки StrictMode повторно запускает эффект.
    // Отложенный старт позволяет отменить первый запрос до отправки.
    const start = window.setTimeout(() => {
      load().then(
        data => { if (active) setResult({ revision, loader: load, data }); },
        err => {
          if (active) setResult({ revision, loader: load, error:
            err instanceof Error ? err.message : 'Не удалось получить данные.' });
        }
      );
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(start);
    };
  }, [load, revision]);
  const loading = result?.revision !== revision || result.loader !== load;
  return {
    data: result?.loader === load ? result.data : undefined,
    loading,
    error: loading ? undefined : result.error,
    reload: () => setRevision(n => n + 1),
  };
}
