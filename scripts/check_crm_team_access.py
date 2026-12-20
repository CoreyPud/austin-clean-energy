import asyncio
import sys
from pathlib import Path
from playwright.async_api import async_playwright, expect
from lovable_playwright_defaults import signed_in_context

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await signed_in_context(browser, viewport={"width":1280,"height":1800})
        page = await context.new_page()
        page.on('pageerror', lambda e: print('PAGEERROR:', e))
        try:
            await page.goto('http://localhost:8080/solar-crm', wait_until='domcontentloaded')
            if '--denied' in sys.argv:
                await expect(page.get_by_role('heading', name="This account isn't on the CRM team", exact=True)).to_be_visible()
                await expect(page.get_by_role('table', name='Contact spreadsheet', exact=True)).to_have_count(0)
                print('PASS: unapproved signed-in account cannot open CRM')
            else:
                await expect(page.get_by_role('table', name='Contact spreadsheet', exact=True)).to_be_visible()
                await page.get_by_label('New contact name', exact=True).fill('CRM access verification')
                async with page.expect_response(lambda r: '/rest/v1/crm_contacts' in r.url and r.request.method == 'POST') as added:
                    await page.get_by_role('button', name='Add contact', exact=True).click()
                response = await added.value
                assert response.status == 201
                await expect(page.get_by_label('Name for CRM access verification', exact=True)).to_be_visible()
                # Obtain the exact id from the row created by this check, never a positional row.
                cell = page.get_by_label('Name for CRM access verification', exact=True)
                row = cell.locator('xpath=ancestor::tr')
                created_id = (await row.get_attribute('data-testid')).removeprefix('crm-')
                await page.get_by_label('Status for CRM access verification', exact=True).select_option('Contacted')
                await expect(page.get_by_label('Status for CRM access verification', exact=True)).to_have_value('Contacted')
                await row.get_by_text('No notes yet', exact=True).click()
                await page.get_by_label('New note for CRM access verification', exact=True).fill('Team access test note')
                await row.get_by_role('button', name='Add note', exact=True).click()
                await expect(row.get_by_text('1 note', exact=True)).to_be_visible()
                await page.reload(wait_until='domcontentloaded')
                await expect(page.get_by_label('Status for CRM access verification', exact=True)).to_have_value('Contacted')
                row = page.get_by_test_id('crm-' + created_id)
                await row.get_by_text('1 note', exact=True).click()
                await expect(row.get_by_text('Team access test note', exact=True)).to_be_visible()
                page.once('dialog', lambda d: d.accept())
                await row.get_by_role('button', name='Delete contact', exact=True).click()
                await expect(row).to_have_count(0)
                print('PASS: approved account adds, edits, notes, reloads and deletes test contact')
            unsigned = await browser.new_context(viewport={"width":1280,"height":1800})
            guest = await unsigned.new_page()
            await guest.goto('http://localhost:8080/solar-crm', wait_until='domcontentloaded')
            await expect(guest.get_by_role('heading', name='Sign in to see your contacts', exact=True)).to_be_visible()
            await expect(guest.get_by_role('table', name='Contact spreadsheet', exact=True)).to_have_count(0)
            print('PASS: signed-out visitors see no contact table')
        except Exception:
            print(await page.locator('body').aria_snapshot())
            await page.screenshot(path=str(Path('/tmp/browser/crm-team/failure.png')))
            raise
        finally:
            await browser.close()

asyncio.run(main())
