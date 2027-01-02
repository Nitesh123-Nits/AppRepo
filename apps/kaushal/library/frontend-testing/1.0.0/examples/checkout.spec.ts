import { expect, test } from "@playwright/test";

test("keeps the cart and lets the customer retry when payment is unavailable", async ({ page }) => {
  let attempts = 0;
  await page.route("**/v1/payments", async (route) => {
    attempts += 1;
    if (attempts === 1) await route.fulfill({ status: 503, contentType: "application/problem+json", body: '{"code":"PROVIDER_DOWN"}' });
    else await route.fulfill({ status: 201, json: { id: "pay_1", status: "captured" } });
  });

  await page.goto("/checkout?cart=demo");
  await expect(page.getByRole("heading", { name: "Checkout" })).toBeVisible();
  await page.getByLabel("Email").fill("asha@example.com");
  await page.getByRole("button", { name: "Pay ₹1,499" }).click();

  const alert = page.getByRole("alert");
  await expect(alert).toContainText("You have not been charged");
  await expect(page.getByRole("list", { name: "Cart" }).getByRole("listitem")).toHaveCount(2);

  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { name: "Thank you" })).toBeVisible();
  expect(attempts).toBe(2);
});
