import type {SaveFailureKind} from './SaveFailure';

import {useState} from 'react';
import {saveFailureOf} from './SaveFailure';

/**
 * Saving an item's form: whether it is saving, and why it last failed. A save that resolves leaves the form saving,
 * as the form closes then.
 */
export function useFormSave() {
  const [isSaving, setIsSaving] = useState(false);
  const [failure, setFailure] = useState<SaveFailureKind | null>(null);

  const save = async (run: () => Promise<void> | void) => {
    setFailure(null);
    setIsSaving(true);

    try {
      await run();
    } catch (error) {
      setFailure(await saveFailureOf(error));
      setIsSaving(false);
    }
  };

  return {isSaving, failure, save};
}
