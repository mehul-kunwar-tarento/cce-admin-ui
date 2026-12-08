import { http } from 'msw';

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';

// Notes every request to a path and lets it go on to the handler that answers it,
// so a test can check what was sent
export function recordRequests(method: Method, path: string) {
  const urls: URL[] = [];
  const bodies: unknown[] = [];
  const handler = http[method](path, async ({ request }) => {
    urls.push(new URL(request.url));
    // Some posts (e.g. a role sync) have no body
    const text = await request.clone().text();
    if (text !== '') {
      bodies.push(JSON.parse(text));
    }
    // No answer here: the next matching handler answers
  });
  return { handler: handler, urls: urls, bodies: bodies };
}
