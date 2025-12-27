# SES DNS Setup Tool - Cloudflare Worker Scope

## Overview
Build a Cloudflare Worker with a web UI that allows bulk-adding Amazon SES custom MAIL FROM DNS records to multiple Cloudflare domains at once.

## DNS Records to Add
The tool should add these 3 records to each selected domain:

### Record 1: DKIM (TXT)
- **Type:** TXT
- **Name:** `tosend._domainkey`
- **Content:** `p=MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAnW/sr9Na0EPjT8nZ1eoh0QIPLeoF+A/kXZtNDGONgN0KdOSu09iDE0CsiCs4cyOLnn5O5v5ZgC/sbpKeePKDRER/b35M0OtDRfRT3uBVL4CLgEzJx/GDMOczovK54kF49DSAAwbxBubXjoNOljlhcuzYKB5SD70MjQG0zIdveTmzANOij3U/k0Q8Y+9j9FSuMUajKhfhkS4X7cUIR8lDP6ngTIzen/pQz5POAjsD3sNvSB3nJNFqQDCzN/I/rwvSyIRlhkGuICIamUMyBCNOLEPQ1miuTDPBhDQtyZBcPumCWLOJPagWhrKYrPSHVDtZuA/W96YwX4NacditFrYy/wIDAQAB`
- **TTL:** Auto (1)

### Record 2: MX
- **Type:** MX
- **Name:** `send`
- **Content:** `feedback-smtp.us-east-1.amazonses.com`
- **Priority:** 10
- **TTL:** Auto (1)

### Record 3: SPF (TXT)
- **Type:** TXT
- **Name:** `send`
- **Content:** `v=spf1 include:amazonses.com ~all`
- **TTL:** Auto (1)

## Functional Requirements

### Authentication
- User enters their Cloudflare API token in the UI
- Token requires permissions: `Zone:Read` and `DNS:Edit`
- Token is only used for API calls, never stored persistently

### Step 1: Connect
- User enters API token
- Worker fetches all zones from the user's Cloudflare account
- Paginate through all zones (50 per page) until all are retrieved
- Display error if token is invalid

### Step 2: Select Domains
- Display all domains in a scrollable, checkbox list
- Show domain status (active/pending/etc.)
- Provide "Select All" and "Select None" buttons
- Show count of selected domains

### Step 3: Add Records
- For each selected domain, add all 3 DNS records
- Before adding, check if record already exists:
  - For TXT records: check if exact content match exists
  - For MX records: check if MX record with same name exists
- Skip records that already exist (don't duplicate)
- Show real-time progress as each domain is processed
- Display results: Created / Already Exists / Error for each record

### UI Requirements
- Clean, modern design (Tailwind CSS recommended)
- 3-step progress indicator
- Show the 3 records that will be added at the top for reference
- Color-coded status: green=created, yellow=skipped, red=error
- Mobile-responsive

## Cloudflare API Endpoints

### List Zones
```
GET https://api.cloudflare.com/client/v4/zones?page={page}&per_page=50
Headers:
  Authorization: Bearer {api_token}
  Content-Type: application/json
```

### List DNS Records (to check for existing)
```
GET https://api.cloudflare.com/client/v4/zones/{zone_id}/dns_records?type={type}&name={record_name}.{zone_name}
Headers:
  Authorization: Bearer {api_token}
  Content-Type: application/json
```

### Create DNS Record
```
POST https://api.cloudflare.com/client/v4/zones/{zone_id}/dns_records
Headers:
  Authorization: Bearer {api_token}
  Content-Type: application/json
Body:
{
  "type": "TXT" | "MX",
  "name": "record_name",
  "content": "record_content",
  "ttl": 1,
  "priority": 10  // Only for MX records
}
```

## Technical Architecture

### Worker Structure
```
/
├── src/
│   └── index.js (or index.ts)    # Worker entry point
├── public/
│   └── index.html                 # Frontend UI
├── wrangler.toml                  # Cloudflare Worker config
└── package.json
```

### Routes
- `GET /` - Serve the HTML UI
- `POST /api/zones` - Proxy to list zones
- `POST /api/dns/check` - Check if DNS record exists
- `POST /api/dns/create` - Create DNS record

The worker acts as a proxy to the Cloudflare API, adding the user's token to requests. This avoids CORS issues since requests go Worker → Cloudflare API (server-side).

### Request Format to Worker
```javascript
// Example: List zones
POST /api/zones
Body: { "token": "user_api_token" }

// Example: Create DNS record
POST /api/dns/create
Body: {
  "token": "user_api_token",
  "zone_id": "abc123",
  "record": {
    "type": "TXT",
    "name": "tosend._domainkey",
    "content": "p=MIIB...",
    "ttl": 1
  }
}
```

## Security Considerations
- Never log or store API tokens
- Validate all inputs
- Only proxy to Cloudflare API endpoints (whitelist)
- Consider rate limiting

## Deployment
Deploy as a Cloudflare Worker with a custom subdomain or route. Can be deployed to user's own Cloudflare account.
