import { useCallback, useEffect, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * JSON state persisted in AsyncStorage under `key`. `loaded` is false until the
 * stored value has been read; updates before that are applied on top of it.
 */
export function useStored<T>(key: string, initial: T): [T, (next: T | ((prev: T) => T)) => void, boolean] {
  const [value, setValue] = useState<T>(initial);
  const [loaded, setLoaded] = useState(false);
  const ref = useRef(value);

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(key).then((raw) => {
      if (!alive) return;
      if (raw) {
        try {
          const v = JSON.parse(raw) as T;
          ref.current = v;
          setValue(v);
        } catch {}
      }
      setLoaded(true);
    }).catch(() => setLoaded(true));
    return () => { alive = false; };
  }, [key]);

  const update = useCallback((next: T | ((prev: T) => T)) => {
    const v = typeof next === "function" ? (next as (p: T) => T)(ref.current) : next;
    ref.current = v;
    setValue(v);
    AsyncStorage.setItem(key, JSON.stringify(v)).catch(() => {});
  }, [key]);

  return [value, update, loaded];
}
