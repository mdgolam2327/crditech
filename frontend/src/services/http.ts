// Keep cookie, bearer and multipart request options specific to each endpoint.
export function request(path: string, init?: RequestInit) {
  return fetch(path, init);
}
