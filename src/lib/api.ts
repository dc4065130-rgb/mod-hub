import type {
  AdminStatus,
  AppRequest,
  BootstrapPayload,
  ModApp,
  RequestStatus,
  StoreSettings,
  UpdateNotification,
} from '../../shared/types.ts';

async function readJson<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as T & {error?: string};
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

function authHeaders(token: string | null): Record<string, string> {
  return token ? {Authorization: `Bearer ${token}`} : {};
}

export const api = {
  async bootstrap(): Promise<BootstrapPayload> {
    const res = await fetch('/api/bootstrap');
    return readJson<BootstrapPayload>(res);
  },

  async listApps(params: {q?: string; category?: string; sort?: string}): Promise<ModApp[]> {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.category && params.category !== 'All') qs.set('category', params.category);
    if (params.sort) qs.set('sort', params.sort);
    const res = await fetch(`/api/apps?${qs.toString()}`);
    const data = await readJson<{apps: ModApp[]}>(res);
    return data.apps;
  },

  async getApp(id: string): Promise<ModApp> {
    const res = await fetch(`/api/apps/${encodeURIComponent(id)}`);
    const data = await readJson<{app: ModApp}>(res);
    return data.app;
  },

  async listUpdates(): Promise<UpdateNotification[]> {
    const res = await fetch('/api/updates');
    const data = await readJson<{updates: UpdateNotification[]}>(res);
    return data.updates;
  },

  async listPublicRequests(): Promise<AppRequest[]> {
    const res = await fetch('/api/requests');
    const data = await readJson<{requests: AppRequest[]}>(res);
    return data.requests;
  },

  async submitRequest(payload: {
    appName: string;
    category: string;
    requestedVersion: string;
    details: string;
    contactHandle: string;
  }): Promise<AppRequest> {
    const res = await fetch('/api/requests', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(payload),
    });
    const data = await readJson<{request: AppRequest}>(res);
    return data.request;
  },

  async adminStatus(token: string | null): Promise<AdminStatus> {
    const res = await fetch('/api/admin/status', {
      headers: authHeaders(token),
    });
    return readJson<AdminStatus>(res);
  },

  async adminBootstrap(password: string): Promise<{token: string; source: 'claimed'}> {
    const res = await fetch('/api/admin/bootstrap', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({password}),
    });
    return readJson<{token: string; source: 'claimed'}>(res);
  },

  async adminLogin(password: string): Promise<{token: string; source: 'env' | 'claimed'}> {
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({password}),
    });
    return readJson<{token: string; source: 'env' | 'claimed'}>(res);
  },

  async adminLogout(token: string | null): Promise<void> {
    await fetch('/api/admin/logout', {
      method: 'POST',
      headers: authHeaders(token),
    });
  },

  async adminCreateApp(token: string, formData: FormData): Promise<ModApp> {
    const res = await fetch('/api/admin/apps', {
      method: 'POST',
      headers: authHeaders(token),
      body: formData,
    });
    const data = await readJson<{app: ModApp}>(res);
    return data.app;
  },

  async adminUpdateApp(token: string, id: string, formData: FormData): Promise<ModApp> {
    const res = await fetch(`/api/admin/apps/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: authHeaders(token),
      body: formData,
    });
    const data = await readJson<{app: ModApp}>(res);
    return data.app;
  },

  async adminDeleteApp(token: string, id: string): Promise<void> {
    const res = await fetch(`/api/admin/apps/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: authHeaders(token),
    });
    await readJson<{ok: boolean}>(res);
  },

  async adminListRequests(token: string): Promise<AppRequest[]> {
    const res = await fetch('/api/admin/requests', {
      headers: authHeaders(token),
    });
    const data = await readJson<{requests: AppRequest[]}>(res);
    return data.requests;
  },

  async adminUpdateRequest(
    token: string,
    id: string,
    status: RequestStatus,
    adminNote: string,
  ): Promise<AppRequest> {
    const res = await fetch(`/api/admin/requests/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders(token),
      },
      body: JSON.stringify({status, adminNote}),
    });
    const data = await readJson<{request: AppRequest}>(res);
    return data.request;
  },

  async adminDeleteRequest(token: string, id: string): Promise<void> {
    const res = await fetch(`/api/admin/requests/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: authHeaders(token),
    });
    await readJson<{ok: boolean}>(res);
  },

  async adminSaveSettings(
    token: string,
    payload: Partial<StoreSettings>,
  ): Promise<StoreSettings> {
    const res = await fetch('/api/admin/settings', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders(token),
      },
      body: JSON.stringify(payload),
    });
    const data = await readJson<{settings: StoreSettings}>(res);
    return data.settings;
  },
};
