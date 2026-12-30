import { MutationCache, QueryCache, QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { type Account, ApiFailure, fetchAccount, signOut } from "./api";
import { t } from "./language";
import { showToast } from "./toasts";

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

/**
 * Signs out and leads to the start page. Only the layout calls it, because it outlives the page that people leave.
 *
 * <p>The account is forgotten when the start page is there. A moment earlier, the old page would still be open,
 * and it would ask the person to sign in again.
 */
export function useSignOutToStart() {
  const setAccount = useSetAccount();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    if (!leaving || pathname !== "/") return;
    setLeaving(false);
    setAccount(null);
    showToast(t("You are signed out."));
  }, [leaving, pathname, setAccount]);
  return useMutation({
    mutationFn: signOut,
    onSuccess: async () => {
      setLeaving(true);
      await navigate("/");
    },
  });
}

/** The sign-out of the layout, for every button that needs it. */
export const SignOutContext = createContext<ReturnType<typeof useSignOutToStart> | null>(null);

export function useSignOut() {
  const signOutToStart = useContext(SignOutContext);
  if (!signOutToStart) throw new Error("Only screens inside the layout can sign out");
  return signOutToStart;
}
