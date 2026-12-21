import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('blind-learner:device', '{"language":"en","theme":"light","setupDone":true}')
    localStorage.setItem('blind-learner:settings', '{"letters":"ABCDEFGHIJKLMNOPQRSTUVWX"}')
  })
})

test('pick an idea, see more, and see which words are taken', async ({ page }) => {
  await page.goto('/pairs/BK')
  const ideas = page.getByRole('region', { name: 'Ideas' })
  await expect(ideas.getByRole('listitem')).toHaveCount(8)
  await ideas.getByRole('button', { name: 'More ideas' }).click()
  await expect(ideas.getByRole('listitem')).toHaveCount(16)
  await expect(ideas.getByRole('listitem').nth(8).getByRole('button')).toBeFocused()
  await ideas.getByRole('button', { name: 'More ideas' }).click()
  await ideas.getByRole('button', { name: 'More ideas' }).click()
  await expect(page.getByRole('button', { name: 'Save' })).toBeInViewport({ ratio: 1 })
  await ideas.getByRole('button', { name: 'book', exact: true }).click()
  await expect(ideas.getByRole('button', { name: 'book', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByLabel('Word', { exact: true })).toHaveValue('book')
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.locator('#pair-BK')).toContainText('book')

  // Few words fit QX, so its end comes soon. A word that another pair has moves to the end.
  await page.goto('/pairs/QX')
  await expect(ideas.getByText('No more ideas for this pair.')).toBeVisible()
  await expect(ideas.getByRole('button', { name: 'More ideas' })).toHaveCount(0)
  await expect(ideas.getByRole('listitem').first()).toHaveText('quiet xylophone')
  await page.goto('/pairs/QA')
  await page.getByLabel('Word', { exact: true }).fill('quiet xylophone')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.locator('#pair-QA')).toContainText('quiet xylophone')
  await page.goto('/pairs/QX')
  await expect(ideas.getByRole('listitem').last()).toHaveText('quiet xylophoneused by QA')
})

test('says that it saved where it can be seen', async ({ page, isMobile }) => {
  test.skip(isMobile, 'phones go back to the list')
  await page.setViewportSize({ width: 1366, height: 650 })
  await page.goto('/pairs/BK')
  await page.getByRole('button', { name: 'book', exact: true }).click()
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Saved.')).toBeInViewport({ ratio: 1 })
})

test('ideas work offline after the first time, and say why they are missing before that', async ({ page, context }) => {
  await context.route('**/words-*.txt', (route) => route.abort())
  await page.goto('/pairs/CT')
  await page.getByText('need a connection').waitFor()
  await context.unroute('**/words-*.txt')
  // A login page of a network is not a word list.
  await context.route('**/words-*.txt', (route) => route.fulfill({ contentType: 'text/html', body: '<html>Log in</html>' }))
  await page.getByRole('button', { name: 'Try again' }).click()
  await page.getByText('need a connection').waitFor()
  await context.unroute('**/words-*.txt')
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('button', { name: 'cat', exact: true })).toBeVisible()
  await context.route('**/words-*.txt', (route) => route.abort())
  await page.reload()
  await expect(page.getByRole('button', { name: 'cat', exact: true })).toBeVisible()
})

test('the About page credits the words, and links all licenses', async ({ page }) => {
  await page.goto('/settings')
  await page.getByRole('link', { name: 'Version, credits and licenses' }).click()
  await expect(page.getByRole('link', { name: /Lancaster Sensorimotor Norms.*CC BY 4\.0/ })).toBeVisible()
  await page.getByRole('link', { name: 'All license texts' }).click()
  await expect(page.locator('body')).toContainText('Copyright (C) 1993-2015 Carnegie Mellon University')
  await expect(page.locator('body')).toContainText('WordNet 3.0 Copyright 2006 by Princeton University')
  await expect(page.locator('body')).toContainText('react-router')
})
