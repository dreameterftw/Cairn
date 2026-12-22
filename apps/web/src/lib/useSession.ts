import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, sendAction, type Action } from "./api";

/** One record, plus the single way to change it. */
export function useSession(id: string) {
  const queries = useQueryClient();
  const key = ["session", id];
  const query = useQuery({ queryKey: key, queryFn: () => api.session(id) });
  const action = useMutation({
    mutationFn: (a: Action) => sendAction(id, a, crypto.randomUUID()),
    onSuccess: (session) => queries.setQueryData(key, session),
  });
  return { query, session: query.data, act: action.mutateAsync, busy: action.isPending, error: action.error, clearError: action.reset };
}
