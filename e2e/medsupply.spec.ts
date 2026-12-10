import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const VIEW_TAB: Record<string, [string, string?]> = {
  Today: ['Today'],
  Inventory: ['Stock', 'Inventory'],
  Predictions: ['Stock', 'Predictions'],
  Redistribution: ['AI Recommendations', 'Redistribution'],
  Procurement: ['AI Recommendations', 'Procurement'],
  Reports: ['Reports'],
  Network: ['Network'],
};

async function openView(page: Page, view: string) {
  const [tab, sub] = VIEW_TAB[view];
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('button', { name: tab, exact: true })
    .click();
  if (sub) await page.getByRole('button', { name: sub, exact: true }).click();
}

async function setScheme(page: Page, scheme: 'light' | 'dark') {
  await page.evaluate((s) => document.documentElement.classList.toggle('dark', s === 'dark'), scheme);
}

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

test.describe('MedSupply End-to-End Clinical Operations & Accessibility', () => {
  test('dashboard loads, handles crisis simulation, advisory injection, proposal approval, and passes axe audit', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('medsupply_tour_completed_v1', '1');
    });

    await page.goto('/');
    await expect(page.getByText('Total Medicines Tracked')).toBeVisible();
    await expect(page.getByText('Hyderabad Network Map')).toBeVisible();

    for (const colorScheme of ['light', 'dark'] as const) {
      await setScheme(page, colorScheme);
      await expect(page.locator('html')).toHaveClass(colorScheme === 'dark' ? /dark/ : /^((?!dark).)*$/);
      await page.waitForTimeout(600);
      const accessibilityScan = await new AxeBuilder({ page })
        .withTags(WCAG_TAGS)
        .analyze();
      const seriousViolations = accessibilityScan.violations
        .filter((v) => v.impact === 'critical' || v.impact === 'serious')
        .map((v) => ({ colorScheme, id: v.id, nodes: v.nodes.map((n) => n.html.slice(0, 120)) }));
      expect(seriousViolations).toEqual([]);
    }

    await openView(page, 'Network');
    const noteInput = page.getByLabel('Add a clinical or operational advisory note');
    await noteInput.fill('Dengue surge reported at Osmania General Hospital needing ORS');
    await page.getByRole('button', { name: /Apply AI Signal/i }).click();
    await expect(page.getByRole('button', { name: /Dengue|Surge/i }).first()).toBeVisible();

    await openView(page, 'Redistribution');
    await expect(page.getByText('Redistribution & Action Queue')).toBeVisible();

    const approveBtn = page.getByRole('button', { name: 'Approve & Create Manifest' });

    await approveBtn.first().click();
    await expect(page.getByRole('alert')).toContainText('DATA_CONFIDENCE_GUARD');
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await openView(page, 'Inventory');
    const incompleteRow = page.locator('div.p-4', { hasText: 'MED-CEF1G' }).first();
    await incompleteRow.getByRole('button', { name: 'Verify Batch Details' }).click();
    await incompleteRow.getByLabel('Batch number').fill('CEF-CHM-882');
    await incompleteRow.getByLabel('Batch expiry date').fill('2027-09-30');
    await incompleteRow.getByRole('button', { name: 'Save Record' }).click();

    await openView(page, 'Redistribution');
    await approveBtn.first().click();
    const packetDialog = page.getByRole('dialog');
    await expect(packetDialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(packetDialog).toBeHidden();

    await openView(page, 'Reports');
    await expect(page.getByText('Activity Log')).toBeVisible();
  });

  test('every workspace passes axe (WCAG 2.2 A/AA, incl. colour contrast) in light and dark themes', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('medsupply_tour_completed_v1', '1');
    });
    await page.goto('/');
    await expect(page.getByText('Hyderabad Network Map')).toBeVisible();

    const views = ['Today', 'Inventory', 'Predictions', 'Redistribution', 'Procurement', 'Reports', 'Network'];
    for (const colorScheme of ['light', 'dark'] as const) {
      await setScheme(page, colorScheme);
      await expect(page.locator('html')).toHaveClass(colorScheme === 'dark' ? /dark/ : /^((?!dark).)*$/);
      for (const view of views) {
        await openView(page, view);
        await page.waitForTimeout(600);
        const scan = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
        const serious = scan.violations
          .filter((v) => v.impact === 'critical' || v.impact === 'serious')
          .map((v) => ({ colorScheme, view, id: v.id, nodes: v.nodes.map((n) => n.html.slice(0, 120)) }));
        expect(serious).toEqual([]);
      }
    }
  });

  test('every language and accessibility mode passes axe on the Dashboard (light and dark)', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('medsupply_tour_completed_v1', '1');
    });
    await page.goto('/');
    await expect(page.getByText('Hyderabad Network Map')).toBeVisible();

    const scenarios = [
      { name: 'en', lang: 'en', contrast: 'off', text: 'off' },
      { name: 'hi', lang: 'hi', contrast: 'off', text: 'off' },
      { name: 'te', lang: 'te', contrast: 'off', text: 'off' },
      { name: 'ur (rtl)', lang: 'ur', contrast: 'off', text: 'off' },
      { name: 'high contrast', lang: 'en', contrast: 'high', text: 'off' },
      { name: 'large text', lang: 'en', contrast: 'off', text: 'large' },
    ];

    for (const scenario of scenarios) {
      await page.evaluate((s) => {
        window.localStorage.setItem('medsupply_lang', s.lang);
        window.localStorage.setItem('medsupply_contrast', s.contrast);
        window.localStorage.setItem('medsupply_text', s.text);
      }, scenario);
      await page.reload();
      await expect(page.locator('html')).toHaveAttribute('lang', scenario.lang);
      await expect(page.locator('html')).toHaveAttribute('dir', scenario.lang === 'ur' ? 'rtl' : 'ltr');

      for (const colorScheme of ['light', 'dark'] as const) {
        await setScheme(page, colorScheme);
        await expect(page.locator('html')).toHaveClass(colorScheme === 'dark' ? /dark/ : /^((?!dark).)*$/);
        await page.waitForTimeout(600);
        const scan = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
        const serious = scan.violations
          .filter((v) => v.impact === 'critical' || v.impact === 'serious')
          .map((v) => ({
            scenario: scenario.name,
            colorScheme,
            id: v.id,
            nodes: v.nodes.map((n) => n.html.slice(0, 120)),
          }));
        expect(serious).toEqual([]);
      }
    }
  });

  test('the guided tour dialog passes axe (WCAG 2.2 A/AA) in light and dark themes', async ({ page }) => {
    await page.goto('/');
    const tour = page.getByRole('dialog');
    await expect(tour).toBeVisible();
    for (const colorScheme of ['light', 'dark'] as const) {
      await setScheme(page, colorScheme);
      await expect(page.locator('html')).toHaveClass(colorScheme === 'dark' ? /dark/ : /^((?!dark).)*$/);
      await page.waitForTimeout(600);
      const scan = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
      const serious = scan.violations
        .filter((v) => v.impact === 'critical' || v.impact === 'serious')
        .map((v) => ({ colorScheme, id: v.id, nodes: v.nodes.map((n) => n.html.slice(0, 120)) }));
      expect(serious).toEqual([]);
    }
  });

  test('phone layout has no horizontal scroll and passes axe on every tab', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(() => {
      window.localStorage.setItem('medsupply_tour_completed_v1', '1');
    });
    await page.goto('/');
    await expect(page.getByText('Hyderabad Network Map')).toBeVisible();
    for (const view of ['Today', 'Inventory', 'Redistribution', 'Reports', 'Network']) {
      await openView(page, view);
      await page.waitForTimeout(500);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      );
      expect(overflow, view).toBeLessThanOrEqual(0);
      const scan = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
      const serious = scan.violations
        .filter((v) => v.impact === 'critical' || v.impact === 'serious')
        .map((v) => ({ view, id: v.id, nodes: v.nodes.map((n) => n.html.slice(0, 120)) }));
      expect(serious).toEqual([]);
    }
  });
});
