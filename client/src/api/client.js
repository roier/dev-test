export class ApiError extends Error {
  constructor(message, status, data = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

async function request(path, options = {}) {
  const { body, headers, ...rest } = options;

  const response = await fetch(path, {
    credentials: 'include',
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    ...rest,
  });

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await response.json();
  }

  if (!response.ok) {
    const message =
      (data && typeof data.error === 'string' && data.error) ||
      `Request failed (${response.status})`;
    throw new ApiError(message, response.status, data);
  }

  return data;
}

export async function fetchCurrentUser() {
  const data = await request('/api/users/me', { method: 'GET' });
  return data.user;
}

export async function login({ email, password, rememberMe = false }) {
  const data = await request('/api/auth/login', {
    method: 'POST',
    body: { email, password, rememberMe },
  });
  return data.user;
}

export async function logout() {
  await request('/api/auth/logout', { method: 'POST' });
}

export async function fetchBalance() {
  const data = await request('/api/users/me/balance', { method: 'GET' });
  return data.balance;
}

export async function updateProfile(updates) {
  const data = await request('/api/users/me', {
    method: 'PATCH',
    body: updates,
  });
  return data.user;
}
