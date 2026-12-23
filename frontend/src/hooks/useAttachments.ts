import { useState, useEffect } from 'react';
export function useAttachments() {
  const [notes, setNotes] = useState<File | null>(null);
  const [thumbnail, setThumbnail] = useState('');
  useEffect(
    () => () => {
      if (thumbnail) URL.revokeObjectURL(thumbnail);
    },
    [thumbnail]
  );
  const selectThumbnail = (file?: File) => setThumbnail(file ? URL.createObjectURL(file) : '');
  return { notes, setNotes, thumbnail, selectThumbnail };
}
