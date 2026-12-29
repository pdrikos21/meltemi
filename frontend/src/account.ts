import { MutationCache, QueryCache, QueryClient, useQuery, useQueryClient } from "@tanstack/react-query";
import { type Account, ApiFailure, fetchAccount } from "./api";

const ACCOUNT_KEY = ["account"];

/** Notices from any answer that the session has ended, so the app can lead to the sign-in screen. */
export function createQueryClient(retry: number): QueryClient {
  const onError = (error: unknown) => {
    if (error instanceof ApiFailure && error.code === "NOT_SIGNED_IN") {
      queryClient.setQueryData(ACCOUNT_KEY, null);
    }
  };
  const queryClient = new QueryClient({
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({ onError }),
    defaultOptions: { queries: { retry } },
  });
  return queryClient;
}

/** Who is signed in. Every screen reads the same copy, so the header and the pages always agree. */
export function useAccount() {
  return useQuery({
    queryKey: ACCOUNT_KEY,
    queryFn: ({ signal }) => fetchAccount(signal),
    staleTime: 60_000,
  });
}

/** Call it with the answer of a sign-in, or with null after a sign-out. */
export function useSetAccount() {
  const queryClient = useQueryClient();
  return (account: Account | null) => {
    // Nothing that belonged to the previous person may stay on the screen
    queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== ACCOUNT_KEY[0] });
    queryClient.setQueryData(ACCOUNT_KEY, account);
  };
}
