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
      // User-Agentが空/Bot判定で403を返すサーバー（setomumcskin.ehoh.net等）への対策
      const userAgent = request.headers.get('User-Agent') || 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

      const fetchHeaders = {
        'User-Agent': userAgent,
        'Accept': request.headers.get('Accept') || '*/*',
      };

      // 転送先リクエスト
      const response = await fetch(targetUrl, {
        method: request.method,
        headers: fetchHeaders,
        cf: { cacheEverything: true, cacheTtl: 86400 }
      });

      const headers = new Headers(response.headers);
      Object.keys(corsHeaders).forEach(k => headers.set(k, corsHeaders[k]));

      // ブラウザキャッシュを指定（Worker起動数の削減）
      headers.set('Cache-Control', 'public, max-age=86400');

      // HEAD リクエストの場合は body に null を指定
      const body = request.method === 'HEAD' ? null : response.body;

      return new Response(body, { status: response.status, headers });
    } catch (error) {
      return new Response('Fetch failed', { status: 500, headers: corsHeaders });
    }
  }
};
