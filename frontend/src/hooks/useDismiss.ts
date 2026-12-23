import { useEffect } from 'react';
import { closeDialog } from '../store/ui';
export function useDismiss() {
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape') closeDialog();
    }
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, []);
}
