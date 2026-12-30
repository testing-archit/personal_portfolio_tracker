/** Whether an address belongs to a browser maker's push service. Anything else is never called. */
export function pushHost(endpoint: string) {
  try {
    const { protocol, hostname } = new URL(endpoint);
    return protocol === "https:" && /(^|\.)(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/.test(hostname);
  } catch {
    return false;
  }
}
