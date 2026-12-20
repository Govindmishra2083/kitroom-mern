export async function request(path, { method = 'GET', body, signal } = {}) {
  let response;
  try {
    response = await fetch('/api' + path, {
      method, signal, credentials: 'same-origin',
      headers: body ? { 'Content-Type': 'application/json', 'X-Kitroom': '1' } : {},
      body: JSON.stringify(body),
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error('Connection lost. Refresh the desk to check whether your changes were saved.');
  }
  if (response.status === 204) return;
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    throw Object.assign(new Error(data?.error?.message || 'Unexpected response from the desk.'), {
      status: response.status, fields: data?.error?.fields,
    });
  }
  return data;
}
