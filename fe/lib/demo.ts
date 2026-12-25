// Demo bindings on testnet. The addresses are the team's demo keys, not addresses owned by these companies.
// The server looks the LEI up from the address, so the chain stays the source of truth for names and LEIs.
export const DEMO = {
  vendor: { name: "Osprey Shipping Limited", lei: "648800H9FY4X3GLNAR55", address: "GB3SODHFOHR6RA5GZA6H5WEFQFTYMWDB3SQOES7IYZCVZ7643LMWTN7E" },
  claimed: { name: "PT Gedung Konstruksi Indonesia", address: "GA4SUW3NDSHTNNLC4JT4M7AER3KXD7KIKHMC4M72YNZV3V43C4KEEL6O" },
  // GLEIF renewal due 21 Dec 2026; bound while ISSUED. Spares if it renews: ETMABOUTIQUE LTD
  // GAZIWOBDDECO2XCA2CAAJ7FA2WEADNY52D4GWQ2PCU3W2XRGFNG5SKPY, SPACE RACE PROJECT LIMITED GAIKFDSQSERLIPCMQAJCR2FCRMOUMK7EQZOVFEPYBP3NKSOH227MY2XF.
  lapsed: { name: "Norba Services Ltd", address: "GCVQQEEVBMEXOUKWPGKHH5L3RK4UPWRNHHMX6G3CAJCHOYSURTUD4M4S" },
  // For the "finalize early" tile: each press puts a change on it, and the server cancels it a minute later.
  pending: { name: "PT Perdana Lintas Samudra", address: "GDOXUU7MXTHCLOFWSS4PZYEEQVJQHLPI2TX5V3WSVD5ZOWMQAOKH3U23" },
  // A contract account (sc/contracts/treasury): both of its officers signed the binding.
  treasury: { name: "PT Arfadia Digital Indonesia", address: "CCNAAIYEQWFTC5GYTRBZS6KBVV3DJQ7YBNN4QMJUPQKON4OIGK57DHQZ" },
  attacker: "GDXHVLW3CTZQPYJMV3VDRU3VUSIHW73EZEFDXBUUGNO3SHVNA73XJCV2",
} as const;
