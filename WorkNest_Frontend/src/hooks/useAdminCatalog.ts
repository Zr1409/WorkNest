import { useCallback, useEffect, useState } from "react";
import api from "@/api/axiosConfig";

/** Keep the local list editable after a successful mutation. */
export function useAdminCatalog<T>(path: string) {
  const [data, setData] = useState<T[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt(n => n + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    setState("loading");
    api.get(path, { signal: controller.signal }).then(response => {
      if (controller.signal.aborted) return;
      if (!Array.isArray(response.data)) throw new TypeError();
      setData(response.data);
      setState("ready");
    }).catch(() => {
      if (!controller.signal.aborted) setState("error");
    });
    return () => controller.abort();
  }, [path, attempt]);

  return { data, setData, state, retry };
}
