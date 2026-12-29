import { devices, expect, test } from '@playwright/test'
import { tracked } from './helpers'

test('/install: com o convite do navegador, só o botão, que instala direto', async ({ page }) => {
  await page.goto('/en/install/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(tracked(page, 'pwa.install')).toHaveCount(0)
  await page.evaluate(() => {
    const event = Object.assign(new Event('beforeinstallprompt'), {
      prompt: () => Promise.resolve(),
      userChoice: Promise.resolve({ outcome: 'accepted' }),
    })
    window.dispatchEvent(event)
  })
  await expect(page.getByRole('heading', { name: 'On Android' })).toHaveCount(0)
  await tracked(page, 'pwa.install').click()
  await expect(page.getByRole('heading', { name: 'App installed' })).toBeVisible()
})

for (const { name, device, title, other } of [
  { name: 'iPhone', device: 'iPhone 14', title: 'No iPhone ou iPad', other: 'No Android' },
  { name: 'Android', device: 'Pixel 7', title: 'No Android', other: 'No iPhone ou iPad' },
]) {
  test.describe(name, () => {
    test.use({ userAgent: devices[device].userAgent })
    test('/install: sem o convite, o passo a passo só deste aparelho, sem botão', async ({ page }) => {
      await page.goto('/install/')
      await expect(page.getByRole('heading', { name: title })).toBeVisible()
      await expect(page.getByRole('heading', { name: other })).toHaveCount(0)
      await expect(tracked(page, 'pwa.install')).toHaveCount(0)
    })
  })
}

test('/install: no computador sem o convite, o passo a passo dos navegadores', async ({ page, isMobile }) => {
  test.skip(isMobile, 'só no computador')
  await page.goto('/install/')
  await expect(page.getByRole('heading', { name: 'No computador' })).toBeVisible()
  await expect(page.getByText('Adicionar ao Dock')).toBeVisible()
})
