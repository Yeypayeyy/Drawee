// Presses every demo button on the live site, as a laptop and as a phone: `npm run test:buttons`. Run it before a release.
// Sends real testnet transactions and spends 0.2 of the demo account's USDC, so CI does not run it.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { DEMO } from "../lib/demo.ts";
import { LAPTOP, PHONE, launch } from "./browser.mjs";

const SITE = process.env.SITE ?? "https://drawee-weld.vercel.app";
const ATTACKS = {
  "Swap it": /Owner did not sign[\s\S]*tx /,
  "Claim it": /LEI frozen[\s\S]*tx /,
  "Skip the wait": /Error #9 DelayNotOver/,
  "Pay it": /Error #6 Lapsed/,
};
const TITLES = ["Swap the payout address", "Claim the LEI a second time", "Skip the waiting period", "Pay a company that did not renew"];

let browser;
before(async () => (browser = await launch()));
after(() => browser?.close());

test("a demo account that cannot pay does not hide the attack", async () => {
  const page = await browser.newPage(LAPTOP);
  await page.route("**/api/demo", (r) => r.fulfill({ status: 429, json: { error: "Not run: too many demo requests" } }));
  await page.goto(`${SITE}/app`);
  await page.click("text=Use this LEI");
  await page.click("form button[type=submit]");
  await page.click("text=Pay from the demo account");
  await page.getByText("Not run: too many demo requests").waitFor();
  assert.ok(await page.getByRole("button", { name: "Swap the address" }).isVisible());
  await page.close();
});

for (const [device, options] of Object.entries({ laptop: LAPTOP, phone: PHONE })) {
  test(`${device}: the scam email, from first check to the refused swap`, async () => {
    const page = await browser.newPage(options);
    await page.goto(`${SITE}/app`);
    await page.click("text=Use this address");
    assert.equal(await page.inputValue("#addr"), DEMO.attacker);
    await page.waitForTimeout(500);
    assert.equal(await page.getAttribute("#addr", "data-check"), null, "nothing may be looked up before Check is pressed");
    await page.click("form button[type=submit]");
    await page.waitForSelector("#addr[data-check=Unknown]");
    assert.equal(await page.locator("button", { hasText: /^Pay / }).count(), 0, "a scam address must not be payable");
    await page.click("text=Use the LEI from your contract");
    await page.click("form button[type=submit]");
    await page.waitForSelector("#addr[data-check=Verified]");
    await page.click("text=Pay from the demo account");
    const tx = await page.locator("a", { hasText: /^tx / }).getAttribute("href", { timeout: 60_000 });
    console.log(device, "paid:", tx);
    await page.click("text=Swap the address");
    const said = page.locator("main [role=status]", { hasText: "Refused: owner did not sign" });
    await said.waitFor({ timeout: 60_000 });
    console.log(device, "swap:", await said.locator("a", { hasText: /^tx / }).getAttribute("href"));
    await page.close();
  });

  test(`${device}: every attack is stopped`, async () => {
    const page = await browser.newPage(options);
    await page.goto(SITE);
    for (const [i, [button, answer]] of Object.entries(ATTACKS).entries()) {
      const title = page.locator("#break h3 button", { hasText: TITLES[i] });
      if ((await title.getAttribute("aria-expanded")) !== "true") await title.click();
      await page.locator("#break button.btn", { hasText: button }).click();
      // The record shows on the bench on a laptop and inside the attack on a phone.
      const said = page.locator("#break [aria-live=polite]:visible .print");
      await said.waitFor({ timeout: 60_000 });
      const text = await said.innerText();
      assert.match(text, answer);
      console.log(device, button, "->", text.replace(/\s+/g, " "));
    }
    await page.close();
  });
}
