import { test, expect } from '@playwright/test';

const VALID_USER = {
  email: 'henderson.briggs@geeknet.net',
  password: '23derd*334',
  fullName: 'Henderson Briggs',
  company: 'GEEKNET',
  phone: '+1 (936) 451-3590',
  balance: '$3,585.69',
};

const INACTIVE_USER = {
  email: 'boyd.small@endipine.biz',
  password: '_4rhododfj',
};

async function loginAs(page, email, password) {
  await page.goto('/');
  await expect(page.getByTestId('login-form')).toBeVisible();
  await page.getByTestId('email-input').fill(email);
  await page.getByTestId('password-input').fill(password);
  await page.getByTestId('login-submit').click();
}

async function expectNoHorizontalOverflow(page) {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
}

test.describe('SMART Pump E2E', () => {
  test('1. Invalid credentials show login-error alert and stay on login screen', async ({ page }) => {
    await loginAs(page, VALID_USER.email, 'wrong-password-123');

    const errorAlert = page.getByTestId('login-error');
    await expect(errorAlert).toBeVisible();
    await expect(errorAlert).toHaveAttribute('role', 'alert');
    await expect(page.getByTestId('login-form')).toBeVisible();
    await expect(page.getByTestId('user-details')).toHaveCount(0);
  });

  test('2. Inactive user is blocked with 403 and inactive account error message', async ({ page }) => {
    const loginResponsePromise = page.waitForResponse(
      (res) => res.url().includes('/api/auth/login') && res.request().method() === 'POST'
    );

    await loginAs(page, INACTIVE_USER.email, INACTIVE_USER.password);

    const loginResponse = await loginResponsePromise;
    expect(loginResponse.status()).toBe(403);

    const errorAlert = page.getByTestId('login-error');
    await expect(errorAlert).toBeVisible();
    await expect(errorAlert).toContainText(/inactive/i);
    await expect(page.getByTestId('login-form')).toBeVisible();
    await expect(page.getByTestId('user-details')).toHaveCount(0);
  });

  test('3. Valid login transitions to profile and displays Henderson Briggs details', async ({ page }) => {
    await loginAs(page, VALID_USER.email, VALID_USER.password);

    const details = page.getByTestId('user-details');
    await expect(details).toBeVisible();
    await expect(page.getByRole('heading', { name: VALID_USER.fullName })).toBeVisible();
    await expect(details).toContainText(VALID_USER.fullName);
    await expect(details).toContainText(VALID_USER.company);
    await expect(details).toContainText(VALID_USER.email);
    await expect(details).toContainText(VALID_USER.phone);
  });

  test('4. Authorized balance check fetches from API, reveals balance, and collapses on second click', async ({ page }) => {
    await loginAs(page, VALID_USER.email, VALID_USER.password);
    await expect(page.getByTestId('user-details')).toBeVisible();

    const balanceButton = page.getByTestId('balance-button');
    const balancePanel = page.getByTestId('balance-panel');
    const balanceAmount = page.getByTestId('balance-amount');

    await expect(balancePanel).toHaveAttribute('aria-hidden', 'true');

    const balanceResponsePromise = page.waitForResponse(
      (res) => res.url().includes('/api/users/me/balance') && res.request().method() === 'GET'
    );

    await balanceButton.click();

    const balanceResponse = await balanceResponsePromise;
    expect(balanceResponse.status()).toBe(200);

    await expect(balancePanel).toHaveAttribute('aria-hidden', 'false');
    await expect(balancePanel).toHaveClass(/ac-collapse--open/);
    await expect(balanceAmount).toHaveText(VALID_USER.balance);

    // Click again to collapse
    await balanceButton.click();
    await expect(balancePanel).toHaveAttribute('aria-hidden', 'true');
    await expect(balancePanel).not.toHaveClass(/ac-collapse--open/);
  });

  test('5. Edit profile persists changes to lowdb and survives page reload', async ({ page }) => {
    await loginAs(page, VALID_USER.email, VALID_USER.password);
    await expect(page.getByTestId('user-details')).toBeVisible();

    const editButton = page.getByTestId('edit-button');
    const editPanel = page.getByTestId('edit-panel');
    const details = page.getByTestId('user-details');

    await editButton.click();
    await expect(editPanel).toHaveAttribute('aria-hidden', 'false');
    await expect(editPanel).toHaveClass(/ac-collapse--open/);

    const updatedCompany = 'AQUA FLOW SYSTEMS';
    const updatedPhone = '+1 (555) 234-5678';

    await editPanel.locator('input[name="company"]').fill(updatedCompany);
    await editPanel.locator('input[name="phone"]').fill(updatedPhone);

    const updateResponsePromise = page.waitForResponse(
      (res) => res.url().includes('/api/users/me') && res.request().method() === 'PATCH'
    );

    await page.getByTestId('edit-save').click();

    const updateResponse = await updateResponsePromise;
    expect(updateResponse.status()).toBe(200);

    await expect(details).toContainText(updatedCompany);
    await expect(details).toContainText(updatedPhone);
    await expect(editPanel).toHaveAttribute('aria-hidden', 'true');

    // Verify persistence across full page reload
    await page.reload();
    await expect(details).toBeVisible();
    await expect(details).toContainText(updatedCompany);
    await expect(details).toContainText(updatedPhone);
  });

  test('6. Logout signs out, returns to login screen, and reload remains on login screen', async ({ page }) => {
    await loginAs(page, VALID_USER.email, VALID_USER.password);
    await expect(page.getByTestId('user-details')).toBeVisible();

    const logoutResponsePromise = page.waitForResponse(
      (res) => res.url().includes('/api/auth/logout') && res.request().method() === 'POST'
    );

    await page.getByTestId('logout-button').click();
    const logoutResponse = await logoutResponsePromise;
    expect(logoutResponse.status()).toBe(200);

    await expect(page.getByTestId('login-form')).toBeVisible();
    await expect(page.getByTestId('user-details')).toHaveCount(0);

    await page.reload();
    await expect(page.getByTestId('login-form')).toBeVisible();
    await expect(page.getByTestId('user-details')).toHaveCount(0);
  });

  test('7. Responsive layout has zero horizontal overflow on mobile and desktop across Login and Profile', async ({ page }) => {
    const viewports = [
      { name: 'mobile', width: 390, height: 844 },
      { name: 'desktop', width: 1280, height: 800 },
    ];

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/');
      await expect(page.getByTestId('login-form')).toBeVisible();
      await expectNoHorizontalOverflow(page);
    }

    // Log in and verify Profile screen on both viewports
    await loginAs(page, VALID_USER.email, VALID_USER.password);
    await expect(page.getByTestId('user-details')).toBeVisible();

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await expect(page.getByTestId('user-details')).toBeVisible();
      await expectNoHorizontalOverflow(page);
    }
  });
});
