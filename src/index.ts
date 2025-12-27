const CLOUDFLARE_API = 'https://api.cloudflare.com/client/v4';

interface Env {}

interface ZonesRequest {
  email: string;
  token: string;
  page?: number;
}

interface DnsCheckRequest {
  email: string;
  token: string;
  zone_id: string;
  zone_name: string;
  type: string;
  name: string;
  content?: string;
}

interface DnsCreateRequest {
  email: string;
  token: string;
  zone_id: string;
  record: {
    type: string;
    name: string;
    content: string;
    ttl: number;
    priority?: number;
  };
}

function getAuthHeaders(email: string, token: string) {
  return {
    'X-Auth-Email': email,
    'X-Auth-Key': token,
    'Content-Type': 'application/json',
  };
}

async function handleZones(request: Request): Promise<Response> {
  const body: ZonesRequest = await request.json();

  if (!body.email || !body.token) {
    return Response.json({ success: false, error: 'Email and token required' }, { status: 400 });
  }

  const page = body.page || 1;
  const url = `${CLOUDFLARE_API}/zones?page=${page}&per_page=50`;

  const response = await fetch(url, {
    headers: getAuthHeaders(body.email, body.token),
  });

  const data = await response.json();
  return Response.json(data);
}

async function handleDnsCheck(request: Request): Promise<Response> {
  const body: DnsCheckRequest = await request.json();

  if (!body.email || !body.token || !body.zone_id || !body.type || !body.name || !body.zone_name) {
    return Response.json({ success: false, error: 'Missing required fields' }, { status: 400 });
  }

  const recordName = `${body.name}.${body.zone_name}`;
  const url = `${CLOUDFLARE_API}/zones/${body.zone_id}/dns_records?type=${body.type}&name=${encodeURIComponent(recordName)}`;

  const response = await fetch(url, {
    headers: getAuthHeaders(body.email, body.token),
  });

  const data: any = await response.json();

  if (!data.success) {
    return Response.json(data);
  }

  // Helper to normalize TXT content (strip surrounding quotes)
  const normalize = (s: string) => s.replace(/^"|"$/g, '');

  // Check if matching record exists
  let exists = false;
  if (data.result && data.result.length > 0) {
    if (body.content) {
      // For TXT records, compare normalized content (ignoring quote differences)
      const normalizedCheck = normalize(body.content);
      exists = data.result.some((r: any) => normalize(r.content) === normalizedCheck);
    } else {
      // For MX records, just check if record with same name exists
      exists = true;
    }
  }

  return Response.json({ success: true, exists, records: data.result });
}

async function handleDnsCreate(request: Request): Promise<Response> {
  const body: DnsCreateRequest = await request.json();

  if (!body.email || !body.token || !body.zone_id || !body.record) {
    return Response.json({ success: false, error: 'Missing required fields' }, { status: 400 });
  }

  const url = `${CLOUDFLARE_API}/zones/${body.zone_id}/dns_records`;

  const recordBody: any = {
    type: body.record.type,
    name: body.record.name,
    content: body.record.content,
    ttl: body.record.ttl,
  };

  if (body.record.priority !== undefined) {
    recordBody.priority = body.record.priority;
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: getAuthHeaders(body.email, body.token),
    body: JSON.stringify(recordBody),
  });

  const data = await response.json();
  return Response.json(data);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;

    // Handle API routes
    if (request.method === 'POST') {
      if (path === '/api/zones') {
        return handleZones(request);
      }
      if (path === '/api/dns/check') {
        return handleDnsCheck(request);
      }
      if (path === '/api/dns/create') {
        return handleDnsCreate(request);
      }
    }

    // For GET requests, let the assets handler serve static files
    // Return 404 for unmatched API routes
    if (path.startsWith('/api/')) {
      return Response.json({ success: false, error: 'Not found' }, { status: 404 });
    }

    // Let assets binding handle static files (index.html)
    return new Response('Not found', { status: 404 });
  },
} satisfies ExportedHandler<Env>;
