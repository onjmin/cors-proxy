export default {
  async fetch(request, env) {
    const rawAllowedOrigins = env.ALLOWED_ORIGIN || '*';
    const requestOrigin = request.headers.get('Origin');

    let corsOrigin = '*';

    if (rawAllowedOrigins !== '*') {
      const allowedList = rawAllowedOrigins
        .split(',')
        .map(o => o.trim())
        .filter(Boolean);

      if (requestOrigin && allowedList.includes(requestOrigin)) {
        corsOrigin = requestOrigin;
      } else if (allowedList.length > 0) {
        corsOrigin = allowedList[0];
      }
    }

    const corsHeaders = {
      'Access-Control-Allow-Origin': corsOrigin,
      'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
      'Access-Control-Allow-Headers': '*',
      'Vary': 'Origin',
    };

    // プリフライト処理
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    const url = new URL(request.url);
    // クエリパラメータ ?url= からターゲットを取得
    const targetUrl = url.searchParams.get('url');

    if (!targetUrl) {
      return new Response('Missing "url" parameter', { status: 400, headers: corsHeaders });
    }

    try {
      // 1. エッジキャッシュ指定で任意ドメインから取得
      const response = await fetch(targetUrl, {
        cf: { cacheEverything: true, cacheTtl: 86400 }
      });

      const headers = new Headers(response.headers);
      Object.keys(corsHeaders).forEach(k => headers.set(k, corsHeaders[k]));

      // 2. ブラウザキャッシュを指定（Worker起動数の削減）
      headers.set('Cache-Control', 'public, max-age=86400');

      return new Response(response.body, { status: response.status, headers });
    } catch (error) {
      return new Response('Fetch failed', { status: 500, headers: corsHeaders });
    }
  }
};
