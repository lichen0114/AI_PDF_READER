import { expect, test } from '@playwright/test';
import { PDFDocument, StandardFonts } from 'pdf-lib';

test('upload, navigate, select text and area, chat, cite, and clear context', async ({ page }) => {
  const browserErrors: string[] = [];
  page.on('pageerror', (error) => browserErrors.push(error.message));
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  for (let number = 1; number <= 3; number += 1) {
    const pdfPage = pdf.addPage([612, 792]);
    pdfPage.drawText(`Test document page ${number}`, { x: 72, y: 700, size: 24, font });
    pdfPage.drawText(`Grounded evidence for page ${number}. Select this sentence to ask the reader AI.`, { x: 72, y: 650, size: 12, font });
    pdfPage.drawRectangle({ x: 72, y: 450, width: 220, height: 120, borderWidth: 2 });
  }
  const bytes = await pdf.save();
  const requests: Array<{ pdfContext?: { kind?: string; pageNumber?: number; selectedText?: string; imageDataUrl?: string } }> = [];
  page.on('request', async (request) => {
    if (request.url().endsWith('/api/chat') && request.method() === 'POST') requests.push(request.postDataJSON());
  });

  await page.goto('/');
  await page.locator('input[type=file]').setInputFiles({ name: 'reader-test.pdf', mimeType: 'application/pdf', buffer: Buffer.from(bytes) });
  await page.waitForTimeout(500);
  if (await page.getByText('reader-test.pdf', { exact: true }).count() === 0) {
    const noticeLocator = page.locator('.notice-toast');
    const notice = await noticeLocator.count() ? await noticeLocator.textContent() : null;
    throw new Error(`PDF upload failed. Notice: ${notice ?? 'none'}. Browser errors: ${browserErrors.join(' | ') || 'none'}`);
  }
  await expect(page.getByText('reader-test.pdf', { exact: true })).toBeVisible();
  await expect(page.locator('[data-page-number="1"] canvas')).toBeVisible();

  await page.getByRole('button', { name: 'Go to page 3' }).click();
  await page.waitForTimeout(900);
  if (await page.getByLabel(/Page 3 of 3/).count() === 0) {
    const geometry = await page.locator('.pdf-viewport').evaluate((viewport) => ({
      scrollTop: viewport.scrollTop,
      clientHeight: viewport.clientHeight,
      pages: [...viewport.querySelectorAll<HTMLElement>('[data-page-number]')].map((item) => ({ page: item.dataset.pageNumber, offsetTop: item.offsetTop, height: item.offsetHeight, top: item.getBoundingClientRect().top })),
    }));
    throw new Error(`Page 3 did not become active: ${JSON.stringify(geometry)}`);
  }
  await page.getByRole('button', { name: 'Go to page 2' }).click();
  await expect(page.getByLabel(/Page 2 of 3/)).toBeVisible();

  await page.getByRole('button', { name: 'Select text' }).click();
  await page.locator('[data-page-number="2"] .textLayer span').filter({ hasText: 'Grounded' }).first().evaluate((span) => {
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(span);
    selection?.removeAllRanges();
    selection?.addRange(range);
    span.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
  });
  await expect(page.getByRole('toolbar', { name: /selected text/i })).toBeVisible();
  await page.getByRole('button', { name: 'Explain', exact: true }).click();
  await expect(page.getByText(/selected wording and its nearby context/i)).toBeVisible();
  expect(requests.at(-1)?.pdfContext?.kind).toBe('text');
  expect(requests.at(-1)?.pdfContext?.pageNumber).toBe(2);

  await page.getByRole('button', { name: 'Select area' }).click();
  await page.locator('.pdf-viewport').evaluate((viewport) => {
    const page = viewport.querySelector<HTMLElement>('[data-page-number="2"]');
    if (page) viewport.scrollTop = page.offsetTop - 80;
  });
  const pageBox = await page.locator('[data-page-number="2"]').boundingBox();
  if (!pageBox) throw new Error('PDF page is not visible');
  await page.mouse.move(pageBox.x + 60, pageBox.y + 100);
  await page.mouse.down();
  await page.mouse.move(pageBox.x + 260, pageBox.y + 240);
  await page.mouse.up();
  await expect(page.locator('.saved-region')).toBeVisible();
  expect((await page.locator('.context-card img').getAttribute('src'))?.startsWith('data:image/png')).toBe(true);

  await page.getByLabel('Ask a question about the PDF').fill('What is in this region?');
  await page.getByRole('button', { name: /send/i }).click();
  await expect(page.getByText(/combines visual and textual evidence/i)).toBeVisible();
  expect(requests.at(-1)?.pdfContext?.kind).toBe('region');
  expect(requests.at(-1)?.pdfContext?.imageDataUrl?.startsWith('data:image/png')).toBe(true);

  await page.getByRole('button', { name: 'p. 2' }).last().click();
  await expect(page.locator('[data-page-number="2"]')).toHaveClass(/page-flash/);
  await page.getByRole('button', { name: 'Clear', exact: true }).click();
  await expect(page.locator('.saved-region')).toHaveCount(0);

  await page.getByLabel('Ask a question about the PDF').fill('What is the key evidence on this page?');
  await page.getByRole('button', { name: /send/i }).click();
  await expect(page.getByText(/grounded only in the text from the page currently in view/i)).toBeVisible();
  expect(requests.at(-1)?.pdfContext?.kind).toBe('page');
  expect(requests.at(-1)?.pdfContext?.pageNumber).toBe(2);
});
