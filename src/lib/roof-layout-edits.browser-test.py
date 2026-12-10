"""Live regression: python3 src/lib/roof-layout-edits.browser-test.py.

Uses the running preview and real assessment/plan services (no mock roof data).
"""
import asyncio
import re
from playwright.async_api import async_playwright


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        page = await browser.new_page()
        await page.goto(
            "http://localhost:8080/solar-savings-austin"
            "?address=1211%20E%20Oltorf%20St,%20Austin,%20TX%2078704&type=multi-family"
        )
        await page.locator("#address").press("Enter")
        add = page.get_by_role("button", name="Add roof section", exact=True)
        await add.wait_for(timeout=120000)
        await page.wait_for_timeout(12000)
        await add.scroll_into_view_if_needed()
        canvas = page.locator("canvas.mapboxgl-canvas").first
        box = await canvas.bounding_box()
        assert box
        await add.click()
        await page.mouse.click(box["x"] + box["width"] * .53, box["y"] + box["height"] * .53)
        await page.get_by_text("Added roof panels", exact=True).wait_for(timeout=120000)
        await page.get_by_role("button", name="Block out area", exact=True).click()
        box = await canvas.bounding_box()
        assert box
        await page.mouse.move(box["x"] + box["width"] * .49, box["y"] + box["height"] * .07)
        await page.mouse.down()
        await page.mouse.move(box["x"] + box["width"] * .66, box["y"] + box["height"] * .27, steps=12)
        await page.mouse.up()
        blocked = page.get_by_role("button", name="Clear blocked (1)", exact=True)
        await blocked.wait_for()
        await page.get_by_role("button", name=re.compile("Surface .* included")).first.click()
        available = page.get_by_role("button", name=re.compile("Surface .*Available to add")).first
        if await available.count():
            await available.click()
        surfaces = page.get_by_role("button", name=re.compile("^Surface "))
        expected_surfaces = await surfaces.all_text_contents()
        size = page.get_by_text(re.compile(r"^\d[\d,.]* kW DC$")).first
        expected_size = await size.inner_text()
        await page.get_by_role("button", name="Find out", exact=True).click()
        for answer in ["I own my home", "Grid power only", "Gas-powered car", "Work from home"]:
            await page.get_by_role("radio", name=answer, exact=True).click()
        await page.get_by_role("button", name="Solar panels", exact=True).click()
        await page.get_by_role("button", name="Get My Personalized Recommendations", exact=True).click()
        await page.get_by_text("Personalized plan ready", exact=True).wait_for(timeout=180000)
        assert await blocked.count() == 1, "Quiz erased the blocked area"
        assert await surfaces.all_text_contents() == expected_surfaces, "Quiz erased added roofs or surface choices"
        assert await size.inner_text() == expected_size, "Quiz changed the selected DC size"
        print("PASS: personalized plan preserves added roofs, blocked areas, surface choices and DC size")
        async with page.expect_response(lambda response: "/unified-assessment" in response.url) as response:
            await page.get_by_role("button", name="See my solar potential", exact=True).click()
        assert (await response.value).ok
        await blocked.wait_for(state="hidden")
        print("PASS: a fresh assessment clears earlier layout edits")
        await browser.close()


asyncio.run(main())