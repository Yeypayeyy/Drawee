// Nothing may be cut off on a phone. Start the app first (`npm run build && npm start`), then `npm run test:phone`.
// The page clips what is too wide instead of scrolling, so the page width alone does not show it: measure each text.
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { DEMO } from "../lib/demo.ts";
import { PHONE, SITE, launch } from "./browser.mjs";

let browser;
before(async () => (browser = await launch()));
after(() => browser?.close());

/** Visible text and controls that end outside the screen, or text wider than its own box. Decoration (aria-hidden) may. */
const cutOff = () =>
  [...document.querySelectorAll("main :is(h1,h2,h3,p,a,button,input,label,dt,dd)")]
    .filter((el) => !el.closest("[aria-hidden=true],[inert]"))
    .filter((el) => {
      const r = el.getBoundingClientRect();
      const outside = r.width > 1 && r.height > 1 && (r.left < -1 || r.right > innerWidth + 1);
      const card = el.closest("[aria-live=polite]")?.getBoundingClientRect(); // The coloured answer.
      const leaves = card && r.right > card.right + 1;
      const spills = el.matches("p,h1,h2,h3,dd") && el.scrollWidth > el.clientWidth + 1;
      return outside || leaves || spills;
    })
    .map((el) => `<${el.tagName.toLowerCase()}> ${(el.textContent || el.id).trim().slice(0, 60)}`);

const CHECKS = {
  "a vendor's address": [DEMO.vendor.address, "Verified"],
  "an LEI": ["648800H9FY4X3GLNAR55", "Verified"],
  "an address nobody registered": [DEMO.attacker, "Unknown"],
  "an LEI nobody registered": ["529900T8BM49AURSDO55", "Unknown"],
  "a lapsed company": [DEMO.lapsed.address, "Lapsed"],
  "a treasury contract": [DEMO.treasury.address, "Verified"],
};

for (const width of [320, 360, 390])
  describe(`${width}px`, { concurrency: 4 }, () => {
    const phone = { ...PHONE, viewport: { width, height: 740 } };

    test("landing", async () => {
      const page = await browser.newPage(phone);
      await page.goto(SITE);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "the page scrolls sideways");
      await page.close();
    });

    test("/app: before any check", async () => {
      const page = await browser.newPage(phone);
      await page.goto(`${SITE}/app`);
      assert.deepEqual(await page.evaluate(cutOff), []);
      await page.close();
    });

    test("/app: a company found by its name", async () => {
      const page = await browser.newPage(phone);
      await page.goto(`${SITE}/app`);
      await page.fill("#addr", "Osprey Shipping");
      await page.click("form button[type=submit]");
      const osprey = page.getByRole("button", { name: /OSPREY SHIPPING LIMITED.*01440983.*has an address in Drawee/ });
      await osprey.waitFor();
      assert.deepEqual(await page.evaluate(cutOff), []);
      await osprey.click();
      await page.waitForSelector("#addr[data-check=Verified]");
      assert.equal(await page.inputValue("#addr"), "648800H9FY4X3GLNAR55");
      await page.close();
    });

    test("/app: the scam address is compared with the vendor's, and a company you can pay is listed first", async () => {
      const page = await browser.newPage(phone);
      await page.goto(`${SITE}/app`);
      await page.click("text=Use this address");
      await page.getByText("It is not the address of Osprey Shipping Limited").waitFor();
      assert.deepEqual(await page.evaluate(cutOff), []);
      await page.fill("#addr", "osprey");
      await page.click("form button[type=submit]");
      const first = page.locator("main [role=status] li button").first();
      await first.waitFor();
      assert.match(await first.innerText(), /OSPREY SHIPPING LIMITED[\s\S]*has an address in Drawee/);
      await page.close();
    });

    test("/app: a name without an LEI is not called fake", async () => {
      const page = await browser.newPage(phone);
      await page.goto(`${SITE}/app`);
      await page.fill("#addr", "Zzqqxx Trading");
      await page.click("form button[type=submit]");
      await page.getByText("many real companies have no LEI").waitFor();
      for (const q of await page.locator("#faq summary").all()) await q.click();
      assert.deepEqual(await page.evaluate(cutOff), []);
      await page.close();
    });

    test("/app: the sample vendor list", async () => {
      const page = await browser.newPage(phone);
      await page.goto(`${SITE}/app`);
      await page.click("text=Check a list");
      await page.click("text=Check the list");
      await page.getByText("2 of 5 match the registry.").waitFor();
      const text = await page.locator("main ul").innerText();
      for (const label of ["Different address", "Match", "Not renewed", "Not registered"]) assert.ok(text.includes(label), label);
      assert.deepEqual(await page.evaluate(cutOff), []);
      await page.close();
    });

    // Reads the live contract, like the app does, so this needs Stellar testnet.
    for (const [what, [query, status]] of Object.entries(CHECKS))
      test(`/app: ${what}`, async () => {
        const page = await browser.newPage(phone);
        await page.goto(`${SITE}/app`);
        await page.fill("#addr", query);
        if (query.length === 20) assert.ok(await page.$eval("#addr", (el) => el.scrollWidth <= el.clientWidth), "the field must show the whole LEI");
        await page.waitForTimeout(500);
        assert.equal(await page.getAttribute("#addr", "data-check"), null, "nothing may be looked up before Check is pressed");
        await page.click("form button[type=submit]");
        await page.waitForSelector(`#addr[data-check=${status}]`);
        assert.deepEqual(await page.evaluate(cutOff), []);
        await page.close();
      });
  });
