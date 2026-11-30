import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { readLanding, sample } from "./landing-fixture";

const archive = "https://httparchive.org/reports/chrome-ux-report?start=2026_10_01#cruxOl";
const label = "HTTP Archive · Chrome UX Report · October 2026";

type Histogram = { median: number; bins: [milliseconds: number, origins: number][] };
type Pinned = { label: string; url: string; desktop: Histogram; mobile: Histogram };

test("B1: the pinned benchmark is October 2026 CrUX onLoad in its published source bins", async (): Promise<void> => {
  const pinned = JSON.parse(
    await readFile(new URL("../src/data/benchmark.json", import.meta.url), "utf8"),
  ) as Pinned;
  expect(pinned.label).toBe(label);
  expect(pinned.url).toBe(archive);
  for (const [client, median, leading] of [
    [
      "desktop",
      1358,
      [
        [0, 101302],
        [200, 203449],
        [400, 220034],
        [600, 209372],
      ],
    ],
    [
      "mobile",
      1783,
      [
        [0, 231026],
        [200, 612171],
        [400, 726907],
        [600, 734499],
      ],
    ],
  ] as const) {
    expect(pinned[client].median).toBe(median);
    expect(pinned[client].bins).toHaveLength(43);
    expect(pinned[client].bins.slice(0, leading.length)).toEqual(leading);
    expect(pinned[client].bins.at(-1)?.[0]).toBe(120000);
  }
});

for (const [reading, percentage] of [
  [199.6, 80],
  [200, 50],
  [399.6, 50],
] as const) {
  test(`B2: ${reading} ms counts only bins whose bound is strictly beyond the unrounded reading`, async ({
    page,
  }): Promise<void> => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await readLanding(page, reading, { ...sample, desktop: { ...sample.desktop, median: 199 } });
    await page.clock.runFor(16);
    await expect(page.getByRole("main")).toHaveText(
      `This site loaded in ${Math.round(reading)} ms. That’s faster than at least ${percentage}% of sites.`,
      { useInnerText: true },
    );
    await expect(page.getByRole("link")).toHaveAttribute("href", sample.url);
  });
}

for (const [median, phrase] of [
  [400, "faster"],
  [401, "2× faster than the median site, and faster"],
] as const) {
  test(`B3: a ${median} ms median against 200 ms ${median > 400 ? "shows a 2×" : "omits the"} multiplier`, async ({
    page,
  }): Promise<void> => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await readLanding(page, 200, { ...sample, desktop: { ...sample.desktop, median } });
    await page.clock.runFor(16);
    await expect(page.getByRole("main")).toHaveText(
      `This site loaded in 200 ms. That’s ${phrase} than at least 50% of sites.`,
      { useInnerText: true },
    );
  });
}

for (const [width, reading, client, multiplier, percentage, audience] of [
  [1024, 172, "desktop", "7×", "95%", "sites."],
  [390, 300, "mobile", "5×", "92%", "mobile sites."],
] as const) {
  test(`B2, B3, B4: ${reading} ms on a ${client} viewport reads ${multiplier} faster than the median site and at least ${percentage}`, async ({
    page,
  }): Promise<void> => {
    await page.setViewportSize({ width, height: 700 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await readLanding(page, reading);
    await page.clock.runFor(16);
    await expect(page.getByRole("main")).toHaveText(
      `This site loaded in ${reading} ms. That’s ${multiplier} faster than the median site, and faster than at least ${percentage} of ${audience}`,
      { useInnerText: true },
    );
    const source = page.getByRole("link", { name: percentage });
    await expect(source).toHaveAttribute("href", archive);
    await expect(source).toHaveAttribute("title", `${label} · ${client}`);
  });
}
