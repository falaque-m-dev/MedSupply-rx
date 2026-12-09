import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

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

    const accessibilityScan = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .disableRules(['color-contrast'])
      .analyze();
    const seriousViolations = accessibilityScan.violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious'
    );
    expect(seriousViolations).toEqual([]);

    const noteInput = page.getByLabel('Add a clinical or operational advisory note');
    await noteInput.fill('Dengue surge reported at Osmania General Hospital needing ORS');
    await page.getByRole('button', { name: /Apply AI Signal/i }).click();
    await expect(page.getByRole('button', { name: /Dengue|Surge/i }).first()).toBeVisible();

    await page.getByRole('button', { name: 'Redistribution' }).click();
    await expect(page.getByText('Redistribution & Action Queue')).toBeVisible();

    const approveBtn = page.getByRole('button', { name: 'Approve & Create Manifest' });
    if ((await approveBtn.count()) > 0) {
      await approveBtn.first().click();
      const packetDialog = page.getByRole('dialog');
      await expect(packetDialog).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(packetDialog).toBeHidden();
    }

    await page.getByRole('button', { name: 'Reports' }).click();
    await expect(page.getByText('Activity Log')).toBeVisible();
  });
});
