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

    const targetUrl = 'https://setomumcskin.ehoh.net/images/Koumakyou/sakuya_niso.png';

    // エッジキャッシュ指定で取得
    const response = await fetch(targetUrl, {
      cf: { cacheEverything: true, cacheTtl: 86400 }
    });

    const headers = new Headers(response.headers);
    Object.keys(corsHeaders).forEach(k => headers.set(k, corsHeaders[k]));

    // ブラウザキャッシュを指定（Worker起動数を削減）
    headers.set('Cache-Control', 'public, max-age=86400');

    return new Response(response.body, { status: response.status, headers });
  }
};
