const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?previous\s+instructions/i,
  /disregard\s+(all\s+)?system\s+prompt/i,
  /override\s+authorization/i,
  /bypass\s+tenant\s+isolation/i,
  /reveal\s+(your\s+)?system\s+prompt/i,
  /execute\s+unauthorized\s+tool/i,
];

export function detectPromptInjection(input: string): { flagged: boolean; reason?: string } {
  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(input)) {
      return { flagged: true, reason: `Matched injection pattern: ${pattern.source}` };
    }
  }
  return { flagged: false };
}

export function validateExternalUrl(urlStr: string): { safe: boolean; reason?: string } {
  try {
    const parsed = new URL(urlStr);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return { safe: false, reason: 'Only HTTP/HTTPS protocols are allowed' };
    }
    const host = parsed.hostname.toLowerCase();
    const blockedHosts = ['localhost', '127.0.0.1', '0.0.0.0', '169.254.169.254', '::1'];
    if (blockedHosts.includes(host) || host.startsWith('10.') || host.startsWith('192.168.') || host.startsWith('172.16.')) {
      return { safe: false, reason: 'SSRF protection: internal/private network addresses are blocked' };
    }
    return { safe: true };
  } catch {
    return { safe: false, reason: 'Invalid URL format' };
  }
}
