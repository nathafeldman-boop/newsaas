import { lookup as dnsLookup } from "node:dns";
import { request } from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";

// Lecture d'un lien donné par un utilisateur. Le serveur ne doit jamais
// pouvoir être envoyé vers son propre réseau : https sur le port 443
// seulement, et l'adresse IP est contrôlée au moment même de la connexion
// (un nom de domaine qui change d'adresse entre-temps ne passe pas).

const blocked = new BlockList();
for (const [net, bits] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 3]] as const) blocked.addSubnet(net, bits, "ipv4");

export function isPublicIp(ip: string): boolean {
  const family = isIP(ip);
  if (family === 4) return !blocked.check(ip, "ipv4");
  // IPv6 : unicast global (2000::/3) seulement, hors tunnels qui embarquent une IPv4.
  if (family === 6) return /^[23][0-9a-f]{3}:/i.test(ip) && !/^(2002|2001:0{0,3}:|2001:db8)/i.test(ip);
  return false;
}

export function safeUrl(raw: string): URL | null {
  const text = raw.trim();
  if (text.length > 2000) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    if (url.protocol === "http:") url.protocol = "https:";
    if (url.protocol !== "https:" || url.port || url.username || url.password) return null;
    const host = url.hostname.toLowerCase();
    if (isIP(host.replace(/^\[|\]$/g, "")) || !/\.[a-z]{2,}$/.test(host) || /\.(local|internal|localhost)$/.test(host)) return null;
    return url;
  } catch {
    return null;
  }
}

const publicLookup: LookupFunction = (hostname, options, callback) => {
  dnsLookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err, "", 0);
    if (addresses.length === 0 || !addresses.every((a) => isPublicIp(a.address))) return callback(Object.assign(new Error("adresse refusée"), { code: "EBLOCKED" }), "", 0);
    if (options.all) return (callback as unknown as (e: null, a: typeof addresses) => void)(null, addresses);
    callback(null, addresses[0].address, addresses[0].family);
  });
};

const MAX_BYTES = 2_000_000;

function getOnce(url: URL, timeoutMs: number): Promise<{ status: number; location: string | null; body: string }> {
  return new Promise((resolve, reject) => {
    const req = request(
      url,
      { lookup: publicLookup, headers: { "User-Agent": "Mozilla/5.0 (compatible; Stageio/1.0; +https://www.stageio.fr)", Accept: "text/html", "Accept-Encoding": "identity", "Accept-Language": "fr" } },
      (res) => {
        const status = res.statusCode ?? 0;
        if (status >= 300 && status < 400) {
          res.destroy();
          return resolve({ status, location: res.headers.location ?? null, body: "" });
        }
        const chunks: Buffer[] = [];
        let size = 0;
        const done = () => resolve({ status, location: null, body: Buffer.concat(chunks).toString("utf8") });
        res.on("data", (chunk: Buffer) => {
          size += chunk.length;
          chunks.push(chunk);
          if (size > MAX_BYTES) {
            done();
            res.destroy();
          }
        });
        res.on("end", done);
        res.on("error", reject);
      },
    );
    const timer = setTimeout(() => req.destroy(new Error("délai dépassé")), timeoutMs);
    req.on("close", () => clearTimeout(timer));
    req.on("error", reject);
    req.end();
  });
}

/** HTML d'une page publique, ou null (site qui bloque, page absente, adresse refusée). */
export async function fetchPublicHtml(raw: string): Promise<string | null> {
  let url = safeUrl(raw);
  const deadline = Date.now() + 8000;
  for (let hop = 0; url && hop < 4 && Date.now() < deadline; hop++) {
    const res = await getOnce(url, deadline - Date.now()).catch(() => null);
    if (!res) return null;
    if (!res.location) return res.status === 200 ? res.body : null;
    try {
      url = safeUrl(new URL(res.location, url).href);
    } catch {
      return null;
    }
  }
  return null;
}
