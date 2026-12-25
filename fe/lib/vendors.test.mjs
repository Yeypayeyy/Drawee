import assert from "node:assert/strict";
import { test } from "node:test";
import { DEMO } from "./demo.ts";
import { checkVendor, parseVendors } from "./vendors.ts";

const { vendor: osprey, attacker } = DEMO;
const other = DEMO.treasury.address;

test("reads a vendor list from a CSV or a spreadsheet", () => {
  const row = { vendor: "Osprey Shipping, Limited", lei: osprey.lei, address: osprey.address };
  const line = `"Osprey Shipping, Limited",${osprey.lei},${osprey.address}`;
  assert.deepEqual(parseVendors(`\uFEFFVendor,LEI,Address\r\n${line}\r\n\r\n,,\r\n`), [row], "header, BOM and blank lines");
  assert.deepEqual(parseVendors(`${osprey.address.toLowerCase()};"Osprey Shipping, Limited";net 30;${osprey.lei}`), [row], "other order, semicolons");
  assert.deepEqual(parseVendors(`Osprey Shipping, Limited\t${osprey.lei}\t${osprey.address}`), [row], "tabs");
  assert.deepEqual(parseVendors(`1,GB29NWBK60161331926819,"Osprey Shipping, Limited",${osprey.lei},${osprey.address}`), [row], "a row number and an IBAN first");
  assert.deepEqual(parseVendors("No codes Ltd"), [{ vendor: "No codes Ltd", lei: "", address: "" }], "a line without codes is kept");
  assert.equal(parseVendors(`A,${osprey.lei.slice(1)},${osprey.address}X`)[0].address.length, 57, "a typo is kept, to be reported");
  assert.deepEqual(parseVendors(""), []);
});

test("only a line whose LEI, address and name all fit is a match", async () => {
  const view = { lei: osprey.lei, payout: osprey.address, status: "Verified", legalName: "OSPREY SHIPPING LIMITED", pendingPayout: null };
  const label = async (row, change = {}) => {
    const v = { ...view, ...change };
    const row0 = { vendor: "Osprey Shipping Ltd.", lei: v.lei, address: v.payout, ...row };
    return (await checkVendor(row0, async (l) => (l === v.lei ? v : null), async (a) => (a === v.payout ? v : null))).label;
  };
  assert.equal(await label({}), "Match");
  assert.equal(await label({ address: attacker }), "Different address");
  assert.equal(await label({ address: attacker }, { pendingPayout: attacker }), "Different address", "a waiting move is not done yet");
  assert.equal(await label({ vendor: "Acme" }), "Different name", "the LEI and address of another company");
  assert.equal(await label({ vendor: "" }), "No name in your list");
  assert.equal(await label({ vendor: "PT" }), "No name in your list", "a legal form alone is not a name");
  assert.equal(await label({ lei: "529900T8BM49AURSDO55" }), "Different company");
  assert.equal(await label({ lei: "529900T8BM49AURSDO55", address: other }), "Not registered");
  assert.equal(await label({ lei: "", address: other }), "Not registered");
  assert.equal(await label({ lei: "" }), "No LEI in your list");
  assert.equal(await label({ address: "" }), "No address in your list");
  assert.equal(await label({}, { status: "Lapsed" }), "Not renewed");
  assert.equal(await label({}, { status: "Frozen" }), "Frozen");
  assert.equal(await label({ lei: "648800H9FY4X3GLNAR56" }), "Invalid LEI");
  assert.equal(await label({ address: osprey.address.slice(0, -1) + "A" }), "Invalid address");
  assert.equal(await label({ lei: "", address: "" }), "Nothing to check");
});
