// Does the company itself name this payout address? Read-only: it needs no key and changes nothing on-chain.
//
//   npm run verify -- evidence <LEI> <domain> [address]   (address: the one bound on-chain, unless given)
//
// An EV certificate authority must verify the company's registration number and the authority of the person who
// signed for it. So a site with an EV certificate for the company in the GLEIF record speaks for that company, and
// the address in its stellar.toml (SEP-1, ACCOUNTS) is one the company published.
import { get } from "node:https";
import type { TLSSocket } from "node:tls";

type Company = { name: string; number: string; country: string };
export type Site = { ev: boolean; name?: string; number?: string; country?: string; status: number; toml: string };

const EV_POLICY = Buffer.from("060567810c0101", "hex"); // DER of 2.23.140.1.1, the CA/Browser Forum EV policy
const same = (a = "", b = "") => {
  const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  return plain(a) !== "" && plain(a) === plain(b);
};

export function company(gleif: Buffer): Company {
  const j = JSON.parse(gleif.toString("utf8"));
  const e = (j.data ?? j).attributes.entity;
  return { name: e.legalName.name, number: e.registeredAs ?? "", country: (e.jurisdiction ?? "").slice(0, 2) };
}

/** The addresses in ACCOUNTS. Comment lines are dropped, so a commented-out address does not count. */
const accounts = (toml: string): string[] =>
  toml.replace(/^\s*#.*$/gm, "").match(/^\s*ACCOUNTS\s*=\s*\[([^\]]*)\]/m)?.[1].match(/\b[GC][A-Z2-7]{55}\b/g) ?? [];

export const checks = (c: Company, s: Site, address?: string): [string, boolean][] => [
  ["the certificate is Extended Validation", s.ev],
  [`its registration number is the one in GLEIF (${s.number ?? "none"} / ${c.number || "none"})`, same(s.number, c.number)],
  [`its country of registration is the one in GLEIF (${s.country ?? "none"} / ${c.country || "none"})`, same(s.country, c.country)],
  [`its company name is the one in GLEIF (${s.name ?? "none"} / ${c.name})`, same(s.name, c.name)],
  [`its stellar.toml lists ${address ?? "the payout address (none bound, none given)"}`, s.status === 200 && !!address && accounts(s.toml).includes(address)],
];

/** The certificate and the file come from the same connection. Redirects are not followed: another host is another certificate. */
export const readSite = (domain: string) =>
  new Promise<Site>((done, fail) => {
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(domain)) throw new Error(`not a domain: ${domain}`);
    const req = get({ host: domain, path: "/.well-known/stellar.toml", agent: false, signal: AbortSignal.timeout(20_000) }, (res) => {
      const cert = (res.socket as TLSSocket).getPeerCertificate();
      const subject = cert.subject as unknown as Record<string, string | undefined>;
      let toml = "";
      res.setEncoding("utf8");
      res.on("data", (d) => {
        toml += d;
        if (toml.length > 100_000) req.destroy(new Error("stellar.toml is over 100 KB")); // the SEP-1 limit
      });
      res.on("error", fail);
      res.on("end", () =>
        done({ ev: cert.raw.includes(EV_POLICY), name: subject.O, number: subject.serialNumber, country: subject.jurisdictionC, status: res.statusCode ?? 0, toml }),
      );
    });
    req.on("error", fail);
  });
