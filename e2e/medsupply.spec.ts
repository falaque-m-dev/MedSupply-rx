import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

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
      await page.emulateMedia({ colorScheme });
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

    const noteInput = page.getByLabel('Add a clinical or operational advisory note');
    await noteInput.fill('Dengue surge reported at Osmania General Hospital needing ORS');
    await page.getByRole('button', { name: /Apply AI Signal/i }).click();
    await expect(page.getByRole('button', { name: /Dengue|Surge/i }).first()).toBeVisible();

    await page.getByRole('button', { name: 'Redistribution' }).click();
    await expect(page.getByText('Redistribution & Action Queue')).toBeVisible();

    const approveBtn = page.getByRole('button', { name: 'Approve & Create Manifest' });

    await approveBtn.first().click();
    await expect(page.getByRole('alert')).toContainText('DATA_CONFIDENCE_GUARD');
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await page.getByRole('button', { name: 'Inventory' }).click();
    const incompleteRow = page.locator('div.p-4', { hasText: 'MED-CEF1G' }).first();
    await incompleteRow.getByRole('button', { name: 'Verify Batch Details' }).click();
    await incompleteRow.getByLabel('Batch number').fill('CEF-CHM-882');
    await incompleteRow.getByLabel('Batch expiry date').fill('2027-09-30');
    await incompleteRow.getByRole('button', { name: 'Save Record' }).click();

    await page.getByRole('button', { name: 'Redistribution' }).click();
    await approveBtn.first().click();
    const packetDialog = page.getByRole('dialog');
    await expect(packetDialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(packetDialog).toBeHidden();

    await page.getByRole('button', { name: 'Reports' }).click();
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

    const views = ['Dashboard', 'Inventory', 'Predictions', 'Redistribution', 'Procurement', 'Reports'];
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme });
      await expect(page.locator('html')).toHaveClass(colorScheme === 'dark' ? /dark/ : /^((?!dark).)*$/);
      for (const view of views) {
        await page.getByRole('button', { name: view, exact: true }).first().click();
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
        await page.emulateMedia({ colorScheme });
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
      await page.emulateMedia({ colorScheme });
      await expect(page.locator('html')).toHaveClass(colorScheme === 'dark' ? /dark/ : /^((?!dark).)*$/);
      await page.waitForTimeout(600);
      const scan = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
      const serious = scan.violations
        .filter((v) => v.impact === 'critical' || v.impact === 'serious')
        .map((v) => ({ colorScheme, id: v.id, nodes: v.nodes.map((n) => n.html.slice(0, 120)) }));
      expect(serious).toEqual([]);
    }
  });
});
