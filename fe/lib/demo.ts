// Demo bindings on testnet. The addresses are the team's demo keys, not addresses owned by these companies.
// The server looks the LEI up from the address, so the chain stays the source of truth for names and LEIs.
export const DEMO = {
  vendor: { name: "Osprey Shipping Limited", address: "GB3SODHFOHR6RA5GZA6H5WEFQFTYMWDB3SQOES7IYZCVZ7643LMWTN7E" },
  claimed: { name: "a second demo company", address: "GA4SUW3NDSHTNNLC4JT4M7AER3KXD7KIKHMC4M72YNZV3V43C4KEEL6O" },
  lapsed: { name: "Shakespeare Farms Limited", address: "GCKFXMVUAZK4WPSRDIHBXFTGNS6Q34TYY44TRDGNBLNVEOJCLRTXRRUD" },
  attacker: "GDXHVLW3CTZQPYJMV3VDRU3VUSIHW73EZEFDXBUUGNO3SHVNA73XJCV2",
} as const;
