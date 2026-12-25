const RAW_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '';
export const API_BASE_URL = RAW_BASE.replace(/\/+$/, '');

export function apiUrl(path: string): string {
  if (!path.startsWith('/')) {
    return `${API_BASE_URL}/${path}`;
  }
  return `${API_BASE_URL}${path}`;
}

export async function parseJsonSafe<T = Record<string, unknown>>(
  res: Response,
  fallbackError = 'Server returned an unexpected response.',
): Promise<T> {
  const contentType = res.headers.get('content-type') || '';
  const text = await res.text();

  if (contentType.includes('application/json')) {
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new Error(fallbackError);
    }
  }

  // Handle static hosts (like Vercel without backend API) returning plain text/HTML 404
  if (
    res.status === 404 &&
    (text.includes('The page could not be found') ||
      text.includes('NOT_FOUND') ||
      text.trimStart().startsWith('<!doctype') ||
      text.trimStart().startsWith('<html'))
  ) {
    throw new Error(
      'Backend API (/api) is not running on this Vercel URL. Open ZOYA on its published AI Studio URL, or set VITE_API_BASE_URL to your live backend server.',
    );
  }

  if (text.trimStart().startsWith('<!doctype') || text.trimStart().startsWith('<html')) {
    throw new Error(
      `Backend API returned HTML instead of JSON (HTTP ${res.status}). Check that the ZOYA server is running.`,
    );
  }

  throw new Error(text.trim().slice(0, 180) || fallbackError);
}
