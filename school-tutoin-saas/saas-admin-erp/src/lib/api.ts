const DEFAULT_ORIGIN =
  typeof window !== 'undefined' &&
  !['5173', '5174', '3000'].includes(window.location.port)
    ? window.location.origin
    : 'http://127.0.0.1:8000';

export const API_ORIGIN = import.meta.env.VITE_API_ORIGIN || DEFAULT_ORIGIN;
export const API_BASE = `${API_ORIGIN}/api/v1`;
const TOKEN_KEY = 'school_tutoin_erp_token';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export function assetUrl(path: string | null | undefined): string {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${API_ORIGIN}${path.startsWith('/') ? '' : '/'}${path}`;
}

export class ErpApiError extends Error {
  status: number;
  fieldErrors: Record<string, string[]>;

  constructor(message: string, status: number, fieldErrors: Record<string, string[]> = {}) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

function parseErrorPayload(raw: string, status: number): ErpApiError {
  try {
    const json = raw ? JSON.parse(raw) : {};
    const errors = (json.errors || {}) as Record<string, string[]>;
    const firstFieldMsg = Object.values(errors)[0]?.[0];
    const message =
      firstFieldMsg ||
      (typeof json.message === 'string' && json.message) ||
      `Server returned status ${status}`;
    return new ErpApiError(message, status, errors);
  } catch {
    return new ErpApiError(raw || `Request failed (${status})`, status);
  }
}

export async function apiRequest<T = any>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      cache: 'no-store',
    });
  } catch {
    throw new ErpApiError(
      `Cannot connect to Laravel API at ${API_ORIGIN}. Make sure Laravel server (port 8000) is running.`,
      0
    );
  }

  const text = await res.text();
  if (!res.ok) {
    throw parseErrorPayload(text, res.status);
  }
  return (text ? JSON.parse(text) : {}) as T;
}

/**
 * Multipart upload with REAL upload percentage progress via XMLHttpRequest
 * so the user ALWAYS sees exact upload progress & detailed error messages.
 */
export function apiUploadWithProgress<T = any>(
  path: string,
  formData: FormData,
  onProgress?: (pct: number) => void
): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE}${path}`, true);
    xhr.setRequestHeader('Accept', 'application/json');
    const token = getToken();
    if (token) {
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    }

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && onProgress) {
        onProgress(Math.min(100, Math.round((ev.loaded / ev.total) * 100)));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText) as T);
        } catch {
          resolve({} as T);
        }
      } else {
        reject(parseErrorPayload(xhr.responseText, xhr.status));
      }
    };

    xhr.onerror = () => {
      reject(
        new ErpApiError(
          `Network error uploading to ${API_ORIGIN}. Check Laravel API server on port 8000.`,
          0
        )
      );
    };

    xhr.send(formData);
  });
}

export function speakText(text: string, rate = 0.98, lang = 'en-GB'): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.rate = rate;
  u.lang = lang;
  window.speechSynthesis.speak(u);
}

export function stopSpeaking(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
}
