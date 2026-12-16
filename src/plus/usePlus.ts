import { useEffect, useState } from 'react';

import { FREE, dateKey, hasPlus, type Entitlement } from '../rules';
import { getEntitlement } from './purchases';

/** The current subscription, read once when a screen opens. */
export function usePlus() {
  const [entitlement, setEntitlement] = useState<Entitlement>(FREE);
  useEffect(() => {
    let live = true;
    getEntitlement()
      .then((e) => live && setEntitlement(e))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  const today = dateKey(new Date());
  return { entitlement, setEntitlement, today, plus: hasPlus(entitlement, today) };
}
