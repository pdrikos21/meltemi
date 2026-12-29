/** Calls to the API. Cookies travel by themselves; this file adds the CSRF token and reads the errors. */

export type Account = {
  email: string;
  username: string | null;
  fullName: string;
  role: "PASSENGER" | "ADMIN";
  mustChangePassword: boolean;
};

export type SystemStatus = {
  api: string;
  database: string;
  replicaSet: string | null;
  transactionsSupported: boolean;
  upcomingFlights: number;
};

/** An answer that is not a success. The code comes from the API; status 0 means that nobody answered. */
export class ApiFailure extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields: string[];

  constructor(status: number, code: string, fields: string[] = []) {
    super(code);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

async function send(path: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(`/api/v1${path}`, init);
  } catch (error) {
    // A cancelled request is not a failure of the API
    if (init.signal?.aborted) throw error;
    throw new ApiFailure(0, "UNREACHABLE");
  }
}

async function failure(response: Response): Promise<ApiFailure> {
  const body = (await response.json().catch(() => null)) as { code?: string; fields?: string[] } | null;
  return new ApiFailure(response.status, body?.code ?? "UNEXPECTED", body?.fields ?? []);
}

async function get<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await send(path, { signal });
  if (!response.ok) throw await failure(response);
  return (await response.json()) as T;
}

function csrfToken(): string | null {
  const match = /(?:^|; )XSRF-TOKEN=([^;]*)/.exec(document.cookie);
  return match?.[1] ?? null;
}

async function post<T>(path: string, body?: object): Promise<T> {
  // Signing out removes the token, and any GET brings a new one
  if (!csrfToken()) await send("/auth/me", {});
  const response = await send(path, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-XSRF-TOKEN": csrfToken() ?? "" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) throw await failure(response);
  return (response.status === 204 ? undefined : await response.json()) as T;
}

/** The signed-in account, or null for a visitor. */
export async function fetchAccount(signal?: AbortSignal): Promise<Account | null> {
  try {
    return await get<Account>("/auth/me", signal);
  } catch (error) {
    if (error instanceof ApiFailure && error.status === 401) return null;
    throw error;
  }
}

export type Registration = {
  email: string;
  username: string;
  fullName: string;
  passport: string;
  password: string;
};

export const register = (registration: Registration) => post<Account>("/auth/register", registration);
export const signIn = (login: string, password: string) => post<Account>("/auth/login", { login, password });
export const signOut = () => post<void>("/auth/logout");
export const changePassword = (currentPassword: string, newPassword: string) =>
  post<Account>("/auth/change-password", { currentPassword, newPassword });

/** Returns the code that opens the account again. The API never shows it a second time. */
export const deactivateAccount = async (password: string) =>
  (await post<{ code: string }>("/accounts/me/deactivate", { password })).code;
export const reactivateAccount = (passport: string, code: string) =>
  post<void>("/accounts/reactivate", { passport, code });

/** Reads the system status. A 503 still has a body, because the API itself is alive. */
export async function fetchStatus(signal?: AbortSignal): Promise<SystemStatus> {
  const response = await send("/status", { signal });
  if (!response.ok && response.status !== 503) throw await failure(response);
  return (await response.json()) as SystemStatus;
}
