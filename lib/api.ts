import Constants from 'expo-constants';

function getApiUrl(): string {
  const url = Constants.expoConfig?.extra?.apiUrl;
  if (typeof url === 'string' && url.length > 0) return url.replace(/\/$/, '');
  return 'http://127.0.0.1:3000';
}

export const API_URL = getApiUrl();

export type User = {
  id: string;
  email: string;
  name: string;
  phone: string;
  preferredCategories: string[];
};

export type ProviderSummary = {
  id: string;
  name: string;
  imageUrl: string;
  category: string;
  tagline?: string;
  rating: number;
  reviewCount: number;
  accentColor?: string;
};

export type ProviderDetail = ProviderSummary & {
  bio: string;
  workStartHour: number;
  workEndHour: number;
  slotMinutes: number;
};

export type Slot = { startTime: string; endTime: string; available: boolean };

export type ReviewItem = {
  id: string;
  rating: number;
  comment: string;
  createdAt: string;
  authorName: string;
  isYours: boolean;
};

export type ReviewsPayload = {
  averageRating: number;
  reviewCount: number;
  reviews: ReviewItem[];
};

export type MyReviewPayload = {
  review: { id: string; rating: number; comment: string; createdAt: string } | null;
};

export type Appointment = {
  id: string;
  startTime: string;
  endTime: string;
  status: string;
  notes: string;
  provider: {
    id: string;
    name: string;
    imageUrl: string;
    category: string;
    accentColor?: string;
  } | null;
};

export type WaitlistEntry = {
  id: string;
  startTime: string;
  status: string;
  createdAt: string;
  provider: Appointment['provider'];
};

export type InboxItem = {
  id: string;
  type: string;
  title: string;
  body: string;
  read: boolean;
  meta: Record<string, unknown> | null;
  createdAt: string;
};

async function parseJson<T>(res: Response): Promise<T> {
  const text = await res.text();
  if (!text) return {} as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(text.slice(0, 200) || 'Invalid response');
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { token?: string | null } = {}
): Promise<T> {
  const { token, headers, ...rest } = options;
  const res = await fetch(`${API_URL}${path}`, {
    ...rest,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
  });
  const data = await parseJson<{ error?: string } & T>(res);
  if (!res.ok) {
    const msg = typeof data === 'object' && data && 'error' in data ? String((data as { error: string }).error) : res.statusText;
    throw new Error(msg || 'Request failed');
  }
  return data as T;
}

export const authApi = {
  register: (body: { email: string; password: string; name: string }) =>
    apiFetch<{ token: string; user: User }>('/api/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  login: (body: { email: string; password: string }) =>
    apiFetch<{ token: string; user: User }>('/api/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  updateMe: (
    token: string,
    body: { name?: string; phone?: string; preferredCategories?: string[] }
  ) => apiFetch<{ user: User }>('/api/auth/me', { method: 'PATCH', token, body: JSON.stringify(body) }),
};

export const providersApi = {
  list: () => apiFetch<ProviderSummary[]>('/api/providers'),
  get: (id: string) => apiFetch<ProviderDetail>(`/api/providers/${id}`),
  slots: (id: string, token?: string | null, opts?: { rescheduleAppointmentId?: string }) => {
    const q =
      opts?.rescheduleAppointmentId != null && opts.rescheduleAppointmentId !== ''
        ? `?rescheduleForAppointment=${encodeURIComponent(opts.rescheduleAppointmentId)}`
        : '';
    return apiFetch<{ slots: Slot[] }>(`/api/providers/${id}/slots${q}`, { token: token ?? undefined });
  },
  reviews: (id: string, token?: string | null) =>
    apiFetch<ReviewsPayload>(`/api/providers/${id}/reviews`, { token: token ?? undefined }),
  myReview: (token: string, id: string) =>
    apiFetch<MyReviewPayload>(`/api/providers/${id}/reviews/me`, { token }),
  submitReview: (token: string, id: string, body: { rating: number; comment?: string }) =>
    apiFetch<{ review: ReviewItem }>(`/api/providers/${id}/reviews`, {
      method: 'POST',
      token,
      body: JSON.stringify(body),
    }),
};

export const appointmentsApi = {
  list: (token: string) => apiFetch<Appointment[]>('/api/appointments', { token }),
  get: (token: string, id: string) => apiFetch<Appointment>(`/api/appointments/${encodeURIComponent(id)}`, { token }),
  book: (token: string, body: { providerId: string; startTime: string; notes?: string }) =>
    apiFetch<Appointment>('/api/appointments', { method: 'POST', token, body: JSON.stringify(body) }),
  cancel: (token: string, id: string) =>
    apiFetch<{ ok: boolean }>(`/api/appointments/${id}/cancel`, { method: 'PATCH', token, body: '{}' }),
  reschedule: (token: string, id: string, body: { startTime: string }) =>
    apiFetch<Appointment>(`/api/appointments/${id}/reschedule`, {
      method: 'PATCH',
      token,
      body: JSON.stringify(body),
    }),
};

export const favoritesApi = {
  list: (token: string) => apiFetch<{ providerIds: string[] }>('/api/favorites', { token }),
  add: (token: string, providerId: string) =>
    apiFetch<Record<string, never>>(`/api/favorites/${encodeURIComponent(providerId)}`, {
      method: 'POST',
      token,
      body: '{}',
    }),
  remove: (token: string, providerId: string) =>
    apiFetch<Record<string, never>>(`/api/favorites/${encodeURIComponent(providerId)}`, {
      method: 'DELETE',
      token,
    }),
};

export const waitlistApi = {
  list: (token: string) => apiFetch<WaitlistEntry[]>('/api/waitlist', { token }),
  join: (token: string, body: { providerId: string; startTime: string }) =>
    apiFetch<WaitlistEntry>('/api/waitlist', { method: 'POST', token, body: JSON.stringify(body) }),
  leave: (token: string, id: string) =>
    apiFetch<{ ok: boolean }>(`/api/waitlist/${encodeURIComponent(id)}`, { method: 'DELETE', token }),
};

export const notificationsApi = {
  list: (token: string) => apiFetch<InboxItem[]>('/api/notifications', { token }),
  markRead: (token: string, id: string) =>
    apiFetch<{ id: string; read: boolean }>(`/api/notifications/${encodeURIComponent(id)}/read`, {
      method: 'PATCH',
      token,
      body: '{}',
    }),
  markAllRead: (token: string) =>
    apiFetch<{ ok: boolean }>('/api/notifications/read-all', { method: 'PATCH', token, body: '{}' }),
};
