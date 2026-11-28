import { isIP } from "node:net";

const RASTER_DATA_URL_REGEX =
  /^data:image\/(webp|jpeg|jpg|png);base64,[A-Za-z0-9+/=]+$/i;

function isPrivateOrReservedIpv4Octets(o1: number, o2: number, o3: number): boolean {
  if (o1 === 0) return true; // 0.0.0.0/8
  if (o1 === 10) return true; // 10.0.0.0/8
  if (o1 === 100 && o2 >= 64 && o2 <= 127) return true; // 100.64.0.0/10 CGNAT
  if (o1 === 127) return true; // 127.0.0.0/8 loopback
  if (o1 === 169 && o2 === 254) return true; // 169.254.0.0/16 link-local / cloud IMDS
  if (o1 === 172 && o2 >= 16 && o2 <= 31) return true; // 172.16.0.0/12
  if (o1 === 192 && o2 === 0 && o3 === 0) return true; // 192.0.0.0/24
  if (o1 === 192 && o2 === 0 && o3 === 2) return true; // 192.0.2.0/24 TEST-NET-1
  if (o1 === 192 && o2 === 168) return true; // 192.168.0.0/16
  if (o1 === 198 && (o2 === 18 || o2 === 19)) return true; // 198.18.0.0/15 benchmarking
  if (o1 === 198 && o2 === 51 && o3 === 100) return true; // 198.51.100.0/24 TEST-NET-2
  if (o1 === 203 && o2 === 0 && o3 === 113) return true; // 203.0.113.0/24 TEST-NET-3
  if (o1 >= 224) return true; // 224.0.0.0/4 multicast + 240.0.0.0/4 reserved/broadcast
  return false;
}

function isPrivateIpv4String(ip: string): boolean {
  const parts = ip.split(".");
  if (parts.length !== 4) return true;
  const nums = parts.map((p) => Number(p));
  if (nums.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  return isPrivateOrReservedIpv4Octets(nums[0]!, nums[1]!, nums[2]!);
}

function expandIpv6ToWords(ip: string): number[] | null {
  let addr = ip.toLowerCase();
  const zoneIdx = addr.indexOf("%");
  if (zoneIdx !== -1) addr = addr.slice(0, zoneIdx);

  /* Convert embedded dotted IPv4 tail (e.g. ::ffff:127.0.0.1) to 2 16-bit hex words */
  const lastColon = addr.lastIndexOf(":");
  const tail = addr.slice(lastColon + 1);
  if (tail.includes(".")) {
    const parts = tail.split(".");
    if (parts.length !== 4) return null;
    const octets = parts.map((p) => Number(p));
    if (octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return null;
    const w1 = ((octets[0]! << 8) | octets[1]!).toString(16);
    const w2 = ((octets[2]! << 8) | octets[3]!).toString(16);
    addr = `${addr.slice(0, lastColon + 1)}${w1}:${w2}`;
  }

  const halves = addr.split("::");
  if (halves.length > 2) return null;

  const parseGroups = (seg: string): number[] | null => {
    if (!seg) return [];
    const groups = seg.split(":");
    const words: number[] = [];
    for (const g of groups) {
      if (!/^[0-9a-f]{1,4}$/.test(g)) return null;
      words.push(parseInt(g, 16));
    }
    return words;
  };

  if (halves.length === 1) {
    const words = parseGroups(halves[0]!);
    return words && words.length === 8 ? words : null;
  }

  const left = parseGroups(halves[0]!);
  const right = parseGroups(halves[1]!);
  if (!left || !right) return null;
  const missing = 8 - (left.length + right.length);
  if (missing < 1) return null;
  return [...left, ...new Array<number>(missing).fill(0), ...right];
}

function isPrivateOrReservedIpv6(ip: string): boolean {
  const words = expandIpv6ToWords(ip);
  if (!words) return true;

  const isAllZero = words.every((w) => w === 0);
  if (isAllZero) return true; // ::/128 unspecified

  const isLoopback = words.slice(0, 7).every((w) => w === 0) && words[7] === 1;
  if (isLoopback) return true; // ::1/128 loopback

  /* IPv4-mapped ::ffff:0:0/96 or IPv4-compatible ::w6:w7/96 */
  const isV4Mapped =
    words.slice(0, 5).every((w) => w === 0) && words[5] === 0xffff;
  const isV4Compat = words.slice(0, 6).every((w) => w === 0);
  if (isV4Mapped || isV4Compat) {
    const w6 = words[6]!;
    return isPrivateOrReservedIpv4Octets(
      (w6 >> 8) & 0xff,
      w6 & 0xff,
      (words[7]! >> 8) & 0xff
    );
  }

  /* NAT64 64:ff9b::/96 */
  if (words[0] === 0x0064 && words[1] === 0xff9b && words.slice(2, 6).every((w) => w === 0)) {
    const w6 = words[6]!;
    return isPrivateOrReservedIpv4Octets(
      (w6 >> 8) & 0xff,
      w6 & 0xff,
      (words[7]! >> 8) & 0xff
    );
  }

  const first = words[0]!;
  if ((first & 0xffc0) === 0xfe80) return true; // fe80::/10 link-local
  if ((first & 0xffc0) === 0xfec0) return true; // fec0::/10 site-local
  if ((first & 0xfe00) === 0xfc00) return true; // fc00::/7 ULA
  if ((first & 0xff00) === 0xff00) return true; // ff00::/8 multicast
  return false;
}

function hasValidRasterMagicBytes(mimeSubtype: string, base64Body: string): boolean {
  const cleanB64 = base64Body.slice(0, 24);
  const buf = Buffer.from(cleanB64, "base64");
  const subtype = mimeSubtype.toLowerCase();

  if (subtype === "png") {
    return (
      buf.length >= 4 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47
    );
  }
  if (subtype === "jpeg" || subtype === "jpg") {
    return (
      buf.length >= 3 &&
      buf[0] === 0xff &&
      buf[1] === 0xd8 &&
      buf[2] === 0xff
    );
  }
  if (subtype === "webp") {
    const hasRiff =
      buf.length >= 4 &&
      buf[0] === 0x52 &&
      buf[1] === 0x49 &&
      buf[2] === 0x46 &&
      buf[3] === 0x46;
    if (!hasRiff) return false;
    if (buf.length >= 12) {
      return (
        buf[8] === 0x57 &&
        buf[9] === 0x45 &&
        buf[10] === 0x42 &&
        buf[11] === 0x50
      );
    }
    return true;
  }
  return false;
}

/**
 * Validates external URLs and inline image uploads against XSS (`javascript:`,
 * `data:image/svg+xml`, disguised payloads) and SSRF targets (loopback, RFC1918,
 * IPv6 mapped/link-local/ULA, localhost subdomains, and internal single-label hosts).
 */
export class SafeUrlValidator {
  public static isSafeHttpUrl(
    raw: string,
    options: { allowHttp?: boolean; maxLength?: number } = {}
  ): boolean {
    const trimmed = raw.trim();
    const maxLen = options.maxLength ?? 2048;
    if (!trimmed || trimmed.length > maxLen) return false;

    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      return false;
    }

    if (parsed.username || parsed.password) {
      return false;
    }

    const protocol = parsed.protocol.toLowerCase();
    const allowedProtocols = options.allowHttp ? ["https:", "http:"] : ["https:"];
    if (!allowedProtocols.includes(protocol)) {
      return false;
    }

    const rawHostname = parsed.hostname.toLowerCase().replace(/\.+$/, "");
    if (!rawHostname) return false;

    const bareHost =
      rawHostname.startsWith("[") && rawHostname.endsWith("]")
        ? rawHostname.slice(1, -1)
        : rawHostname;

    const ipVersion = isIP(bareHost);
    if (ipVersion === 4) {
      return !isPrivateIpv4String(bareHost);
    }
    if (ipVersion === 6) {
      return !isPrivateOrReservedIpv6(bareHost);
    }

    if (
      bareHost === "localhost" ||
      bareHost.endsWith(".localhost") ||
      bareHost.endsWith(".local") ||
      bareHost.endsWith(".internal")
    ) {
      return false;
    }

    /* Reject single-label hostnames (e.g. Docker internal service names) */
    if (!bareHost.includes(".")) {
      return false;
    }

    return true;
  }

  public static isSafeImageSource(
    raw: string,
    options: { allowHttp?: boolean; maxDataUrlChars?: number } = {}
  ): boolean {
    const trimmed = raw.trim();
    if (!trimmed) return false;

    /* Internal static or API photo paths */
    if (/^\/(api\/photos|assets)\/[A-Za-z0-9._,%/-]+$/.test(trimmed)) {
      if (trimmed.includes("..")) return false;
      try {
        const decoded = decodeURIComponent(trimmed);
        return !decoded.includes("..") && !decoded.includes("\\");
      } catch {
        return false;
      }
    }

    /* Inline base64 raster images only — validates magic bytes & forbids SVG */
    if (trimmed.toLowerCase().startsWith("data:")) {
      const maxChars = options.maxDataUrlChars ?? 3_500_000;
      if (trimmed.length > maxChars) return false;
      const match = trimmed.match(RASTER_DATA_URL_REGEX);
      if (!match) return false;
      const commaIdx = trimmed.indexOf(",");
      if (commaIdx === -1) return false;
      return hasValidRasterMagicBytes(match[1]!, trimmed.slice(commaIdx + 1));
    }

    const defaultAllowHttp = process.env.NODE_ENV !== "production";
    return SafeUrlValidator.isSafeHttpUrl(trimmed, {
      allowHttp: options.allowHttp ?? defaultAllowHttp,
      maxLength: 2048,
    });
  }
}
