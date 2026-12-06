const DEFAULT_DIRECT_URL =
  import.meta.env.VITE_DIRECT_BACKEND_URL || 'http://localhost:4001';

function buildBaseUrl(mode, directUrl) {
  if (mode === 'direct') {
    const trimmed = (directUrl || DEFAULT_DIRECT_URL).replace(/\/+$/, '');
    return `${trimmed}/api/v1/auth`;
  }
  return '/api/v1/auth';
}

async function parseResponseBody(response) {
  const contentType = response.headers.get('content-type') || '';
  const text = await response.text();
  if (!text) return null;
  if (contentType.includes('application/json')) {
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export async function apiRequest({
  mode = 'proxy',
  directUrl = DEFAULT_DIRECT_URL,
  path,
  method = 'POST',
  body,
  customPath,
}) {
  const url = customPath
    ? mode === 'direct'
      ? `${(directUrl || DEFAULT_DIRECT_URL).replace(/\/+$/, '')}${customPath}`
      : customPath
    : `${buildBaseUrl(mode, directUrl)}${path}`;

  const startedAt = performance.now();
  const timestamp = new Date().toLocaleTimeString();

  try {
    const response = await fetch(url, {
      method,
      credentials: 'include',
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    const data = await parseResponseBody(response);
    const durationMs = Math.round(performance.now() - startedAt);

    return {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      ok: response.ok,
      status: response.status,
      statusText: response.statusText,
      method,
      url,
      mode,
      requestBody: body ?? null,
      responseBody: data,
      durationMs,
      timestamp,
    };
  } catch (error) {
    const durationMs = Math.round(performance.now() - startedAt);
    return {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      ok: false,
      status: 0,
      statusText: 'NETWORK_ERROR',
      method,
      url,
      mode,
      requestBody: body ?? null,
      responseBody: {
        error: error.message || 'Network request failed',
        hint: 'Ensure user-service is running on port 4001 (and Postgres + Redis are up).',
      },
      durationMs,
      timestamp,
    };
  }
}

export function pingBackend({ mode, directUrl }) {
  return apiRequest({
    mode,
    directUrl,
    method: 'GET',
    customPath: mode === 'direct' ? '/' : '/backend-health',
  });
}

export function sendOtp({ mode, directUrl, payload }) {
  return apiRequest({
    mode,
    directUrl,
    path: '/send-otp',
    method: 'POST',
    body: payload,
  });
}

export function verifyOtp({ mode, directUrl, otp }) {
  return apiRequest({
    mode,
    directUrl,
    path: '/verify-otp',
    method: 'POST',
    body: { otp },
  });
}

export function loginUser({ mode, directUrl, payload }) {
  return apiRequest({
    mode,
    directUrl,
    path: '/login',
    method: 'POST',
    body: payload,
  });
}

export function refreshSession({ mode, directUrl }) {
  return apiRequest({
    mode,
    directUrl,
    path: '/refresh',
    method: 'POST',
  });
}

export function verifyGoogleIdToken({ mode, directUrl, idToken, routePath = '/google' }) {
  return apiRequest({
    mode,
    directUrl,
    path: routePath,
    method: 'POST',
    body: { idToken },
  });
}
