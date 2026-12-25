export function LoadError({ message, retry }: {message: string; retry: () => void}) {
  return (
    <div role="alert" className="load-error">
      {message}
      <button type="button" className="light-button" onClick={retry}>Повторить загрузку</button>
    </div>
  );
}
