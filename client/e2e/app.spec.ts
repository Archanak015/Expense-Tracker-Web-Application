import { expect, test } from '@playwright/test';

test.describe('Expense Tracker End-to-End Flow', () => {
  test('registers user, adds income & expense, creates budget, and logs out', async ({ page }) => {
    const uniqueEmail = `e2e.${Date.now()}@example.com`;

    await page.goto('/register');
    await page.getByLabel(/full name/i).fill('E2E Tester');
    await page.getByLabel(/email address/i).fill(uniqueEmail);
    await page.getByLabel(/^password$/i).fill('Password123!');
    await page.getByLabel(/confirm password/i).fill('Password123!');
    await page.getByRole('button', { name: /create account/i }).click();

    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByText('Financial Overview')).toBeVisible();

    // Add Income
    await page.getByRole('link', { name: 'Income' }).click();
    await page.getByRole('button', { name: /add income/i }).click();
    await page.getByLabel('Title').fill('Software Salary');
    await page.getByLabel('Amount').fill('6000');
    await page.getByRole('button', { name: /^add income$/i }).last().click();
    await expect(page.getByText('Software Salary')).toBeVisible();

    // Add Expense
    await page.getByRole('link', { name: 'Expenses' }).click();
    await page.getByRole('button', { name: /add expense/i }).click();
    await page.getByLabel('Title').fill('Cloud Server');
    await page.getByLabel('Amount').fill('150');
    await page.getByRole('button', { name: /^add expense$/i }).last().click();
    await expect(page.getByText('Cloud Server')).toBeVisible();

    // Create Budget
    await page.getByRole('link', { name: 'Budgets' }).click();
    await page.getByRole('button', { name: /create budget/i }).click();
    await page.getByLabel('Spending Limit').fill('1000');
    await page.getByRole('button', { name: /^create budget$/i }).last().click();
    await expect(page.getByText('Monthly Budget')).toBeVisible();

    // Sign Out
    await page.getByRole('button', { name: /sign out/i }).click();
    await expect(page).toHaveURL(/\/login/);
  });
});
