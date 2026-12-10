import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const CITIES = ['Hyderabad', 'Delhi', 'Mumbai', 'Bengaluru'];

async function chooseCity(page: Page, name: string) {
  await page.getByRole('button', { name: /Choose city/ }).first().click();
  await page.getByRole('option', { name }).click();
}

test.describe('Multi-city network', () => {
  for (const city of CITIES) {
    test(`${city}: loads map, KPIs, search and AI recommendations`, async ({ page }) => {
      await page.addInitScript(() => window.localStorage.setItem('medsupply_tour_completed_v1', '1'));
      await page.goto('/');
      await expect(page.getByText('Total Medicines Tracked')).toBeVisible();
      if (city !== 'Hyderabad') await chooseCity(page, city);
      await expect(page.getByText(`${city} Network Map`)).toBeVisible();
      await expect(page.getByText('Hyderabad Network Map')).toHaveCount(city === 'Hyderabad' ? 1 : 0);
      await expect(page.locator('.leaflet-container')).toBeVisible();

      await page.getByLabel('Search hospitals, areas, or medicines').first().fill('Dolo');
      await expect(page.getByText(/Dolo 650.*: \d+u/).first()).toBeVisible();

      await page
        .getByRole('navigation', { name: 'Main navigation' })
        .getByRole('button', { name: 'AI Recommendations', exact: true })
        .click();
      await expect(page.getByText(/Critical|Pending|Recommend/i).first()).toBeVisible();

      await page.waitForTimeout(800);
      const scan = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze();
      expect(scan.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')).toEqual([]);
    });
  }
});
