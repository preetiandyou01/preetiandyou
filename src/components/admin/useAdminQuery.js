import { useCallback, useEffect, useRef, useState } from 'react';
import { adminApi } from '../../lib/adminApi';

/** Load data from the admin API. Returns { data, error, loading, reload, setData }. */
export default function useAdminQuery(action, body) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const key = JSON.stringify(body || {});
  const seq = useRef(0);

  const reload = useCallback(async () => {
    const id = (seq.current += 1);
    setLoading(true);
    setError(null);
    try {
      const result = await adminApi(action, JSON.parse(key));
      if (id === seq.current) setData(result);
    } catch (err) {
      if (id === seq.current) setError(err);
    } finally {
      if (id === seq.current) setLoading(false);
    }
  }, [action, key]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loading data from the server on mount
    reload();
  }, [reload]);

  return { data, error, loading, reload, setData };
}
