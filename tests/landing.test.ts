import { expect, test } from "@playwright/test";
import { readLanding, sample } from "./landing-fixture";

const archive = "https://httparchive.org/reports/chrome-ux-report?start=2026_10_01#cruxOl";
const label = "HTTP Archive · Chrome UX Report · October 2026";

test("L1, L7, L11: a wide viewport shows one readable comparison line below the time", async ({
  page,
}): Promise<void> => {
  await page.setViewportSize({ width: 601, height: 620 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await readLanding(page, 500);
  await page.clock.runFor(16);
  const main = page.getByRole("main");
  await expect(main).toHaveText(
    "This site loaded in 500 ms. That’s 2× faster than the median site, and faster than at least 78% of sites.",
    { useInnerText: true },
  );
  const source = main.getByRole("link", { name: "78%" });
  await expect(source).toHaveAttribute("href", archive);
  await expect(source).toHaveAttribute("title", `${label} · desktop`);
  await expect(main).toHaveCSS("font-size", "12.02px");
  const time = main.getByText("500 ms", { exact: true });
  expect(
    await main
      .locator("#comparison")
      .evaluate((line): number => line.getBoundingClientRect().height),
  ).toBeLessThan(25);
  expect((await source.boundingBox())?.y ?? 0).toBeGreaterThan(
    (await time.boundingBox())?.y ?? Infinity,
  );
  expect(await main.evaluate((line): boolean => line.scrollWidth === line.clientWidth)).toBe(true);
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(51, 65, 85)");
  await expect(page.locator("body")).toHaveCSS("color", "rgb(255, 244, 216)");
  expect(
    await page.evaluate((): boolean => document.documentElement.scrollWidth === innerWidth),
  ).toBe(true);
});

test("L11, L13, L15, L18: heavier lines sit close to the time and bold multiplier", async ({
  page,
}): Promise<void> => {
  await page.setViewportSize({ width: 1024, height: 680 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await readLanding(page, 80);
  await page.clock.runFor(16);
  const main = page.getByRole("main");
  await expect(main).toHaveText(
    "This site loaded in 80 ms. That’s 16× faster than the median site, and faster than at least 95% of sites.",
    { useInnerText: true },
  );
  await expect(main).toHaveCSS("font-size", "16px");
  const time = main.getByText("80 ms", { exact: true });
  const share = main.getByRole("link", { name: "95%" });
  const multiplier = main.locator("strong").filter({ hasText: /^16×$/ });
  await expect(multiplier).toHaveCSS("font-weight", "700");
  for (const item of [time, multiplier]) {
    await expect(item).toHaveCSS("text-decoration-line", "none");
    const line = await item.evaluate((mark): string[] => {
      const style = getComputedStyle(mark, "::after");
      return [style.borderBottomStyle, style.borderBottomWidth, style.bottom];
    });
    expect(line).toEqual(["solid", "2px", "0px"]);
  }
  await expect(share).toHaveCSS("text-decoration-line", "none");
  await expect(share).toHaveCSS("font-weight", "700");
  await expect(share).toHaveAttribute("href", archive);
  expect(
    await share.evaluate((link): string => getComputedStyle(link, "::after").borderBottomStyle),
  ).toBe("none");
  const timeBox = await time.boundingBox();
  const shareBox = await share.boundingBox();
  const gap = (shareBox?.y ?? 0) - (timeBox?.y ?? 0) - (timeBox?.height ?? 0);
  expect(gap).toBeGreaterThan(0);
  expect(gap).toBeLessThan(16);
  expect(
    await main
      .locator("#comparison")
      .evaluate((line): number => line.getBoundingClientRect().height),
  ).toBeLessThan(34);
  expect(await main.evaluate((line): boolean => line.scrollWidth === line.clientWidth)).toBe(true);
});

test("L14: the time mark and the comparison stay still as the digit count shrinks", async ({
  page,
}): Promise<void> => {
  await readLanding(page, 80);
  const digits = page.getByTestId("milliseconds");
  const time = page.getByText(/^\d+ ms$/);
  const share = page.getByRole("link", { name: "95%" });
  await page.clock.runFor(1);
  await expect(digits).toHaveText("1358");
  const initialTime = await time.boundingBox();
  const initialShare = await share.boundingBox();
  expect(initialTime).not.toBeNull();
  expect(initialShare).not.toBeNull();
  await page.clock.runFor(96);
  await expect(digits).toHaveText(/^\d{3}$/);
  expect(await time.boundingBox()).toEqual(initialTime);
  expect(await share.boundingBox()).toEqual(initialShare);
  await page.clock.runFor(23);
  await expect(digits).toHaveText("80");
  expect(await time.boundingBox()).toEqual(initialTime);
  expect(await share.boundingBox()).toEqual(initialShare);
});

test("L15 and L19: the multiplier is centered over a two-digit line that can grow", async ({
  context,
}): Promise<void> => {
  const positions: number[] = [];
  for (const [median, multiplier] of [
    [1000, "9×"],
    [2000, "19×"],
    [11000, "109×"],
  ] as const) {
    const page = await context.newPage();
    await page.emulateMedia({ reducedMotion: "reduce" });
    await readLanding(page, 100, { ...sample, desktop: { ...sample.desktop, median } });
    await page.clock.runFor(16);
    const value = page.getByText(multiplier, { exact: true });
    await expect(value).toBeVisible();
    const mark = page.locator("strong").filter({ hasText: new RegExp(`^${multiplier}$`) });
    const slot = await mark.boundingBox();
    const visible = await value.boundingBox();
    expect(
      visible && slot ? visible.x + visible.width / 2 - slot.x - slot.width / 2 : Infinity,
    ).toBeCloseTo(0, 1);
    const line = await mark.evaluate((item): number =>
      parseFloat(getComputedStyle(item, "::after").width),
    );
    expect(line).toBeCloseTo(slot?.width ?? 0, 1);
    const share = await page.getByRole("link", { name: "80%" }).boundingBox();
    expect(share).not.toBeNull();
    positions.push(share?.x ?? 0);
    await page.close();
  }
  const [one = 0, two = 0, three = 0] = positions;
  expect(one).toBe(two);
  expect(three).toBeGreaterThan(two);
});

test("L10: equal countdown intervals drop faster early and still settle at 120 ms", async ({
  page,
}): Promise<void> => {
  await readLanding(page, 300);
  const digits = page.getByTestId("milliseconds");
  await page.clock.runFor(1);
  await expect(digits).toHaveText("1358");
  await page.clock.runFor(32);
  const early = Number(await digits.textContent());
  await page.clock.runFor(32);
  const middle = Number(await digits.textContent());
  await page.clock.runFor(32);
  const late = Number(await digits.textContent());
  expect(1358 - early).toBeGreaterThan(2 * (middle - late));
  expect(middle).toBeGreaterThan(late);
  expect(late).toBeGreaterThan(300);
  await page.clock.runFor(23);
  await expect(digits).toHaveText("300");
});

test("L6: the displayed time rounds the start of the load event, not its end", async ({
  page,
}): Promise<void> => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await readLanding(page, 123.4);
  await page.clock.runFor(16);
  await expect(page.getByText("This site loaded in 123 ms.")).toBeVisible();
});

for (const [device, median] of [
  ["desktop", 1358],
  ["mobile", 1783],
] as const) {
  test(`L9 and B5: the ${device} countdown starts at the CrUX median and settles by 120 ms`, async ({
    page,
  }): Promise<void> => {
    if (device === "mobile") {
      await page.setViewportSize({ width: 600, height: 700 });
    }
    await readLanding(page, 1234);
    const digits = page.getByTestId("milliseconds");
    await page.clock.runFor(1);
    await expect(digits).toHaveText(String(median));
    await page.clock.runFor(47);
    const midpoint = Number(await digits.textContent());
    expect(midpoint).toBeLessThan(median);
    expect(midpoint).toBeGreaterThan(1234);
    await expect(digits.locator("span")).toHaveCount(4);
    await page.clock.runFor(72);
    await expect(digits).toHaveText("1234");
  });
}

test("L9 and B5: reduced motion skips the countdown", async ({ page }): Promise<void> => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await readLanding(page, 123.4);
  await page.clock.runFor(1);
  await expect(page.getByTestId("milliseconds")).toHaveText("123");
});

test("L9 and B5: a reading above the desktop median skips the countdown", async ({
  page,
}): Promise<void> => {
  await readLanding(page, 1400);
  await page.clock.runFor(1);
  await expect(page.getByTestId("milliseconds")).toHaveText("1400");
});

test("L5: missing timing displays a fallback without a comparison", async ({
  page,
}): Promise<void> => {
  await readLanding(page, null);
  await page.clock.runFor(16);
  await expect(page.getByText("Load time is unavailable.")).toBeVisible();
  await expect(page.getByText(/faster than/)).not.toBeVisible();
});

test("L9: a missing mobile benchmark displays only the measured time", async ({
  page,
}): Promise<void> => {
  await page.setViewportSize({ width: 600, height: 700 });
  await readLanding(page, 123.4, sample);
  await page.clock.runFor(1);
  await expect(page.getByText("This site loaded in 123 ms.")).toBeVisible();
  await expect(page.getByText(/faster than/)).not.toBeVisible();
  await expect(page.getByRole("link")).not.toBeVisible();
});
