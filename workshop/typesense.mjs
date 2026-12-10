// Every script in Part 1 talks to Typesense through this one function.
export const TYPESENSE_URL = 'http://localhost:8108';
export const ADMIN_KEY = 'xyz';

// Send a request to the Typesense API and return the reply as text.
// `body` can be an object (sent as JSON) or a string (sent as it is).
export async function typesense(method, path, body) {
  let res;
  try {
    res = await fetch(TYPESENSE_URL + path, {
      method,
      headers: { 'X-TYPESENSE-API-KEY': ADMIN_KEY },
      body: typeof body === 'object' ? JSON.stringify(body) : body,
    });
  } catch {
    throw new Error(
      `Can't reach Typesense at ${TYPESENSE_URL}. Is the container running?`,
    );
  }
  const text = await res.text();
  if (!res.ok) throw new Error(`Typesense answered ${res.status}: ${text}`);
  return text;
}
