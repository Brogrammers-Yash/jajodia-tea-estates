import { useEffect, useState } from 'react';

// First click asks "Confirm?", second click removes. It resets after three seconds.
export default function RemoveButton({ onConfirm, label = 'Remove entry' }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return undefined;
    const t = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <button className={`rm${armed ? ' arm' : ''}`} type="button" aria-label={label} onClick={() => (armed ? onConfirm() : setArmed(true))}>
      {armed ? 'Confirm?' : 'Remove'}
    </button>
  );
}
