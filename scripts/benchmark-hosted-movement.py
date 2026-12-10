"""Measure six steering changes at the Magnet renderer on the Railway review host.

Requires Python Playwright, a Chromium binary, and a reachable preview. Use
CHROMIUM_BIN to select a local browser. Add --poll to block both push transports.
"""
import argparse
import asyncio
import os
import uuid

from playwright.async_api import async_playwright

ORIGIN = "https://flagship-scale-40-review-review.up.railway.app"
OBSERVE = """
window.samples = [];
window.socketFrames = window.socketInputs = window.httpInputs = 0;
const NativeSocket = WebSocket;
window.WebSocket = class extends NativeSocket {
  constructor(...args) {
    super(...args);
    this.addEventListener('message', () => window.socketFrames++);
  }
  send(data) {
    if (JSON.parse(data).action === 'input') window.socketInputs++;
    super.send(data);
  }
};
const nativeFetch = fetch;
window.fetch = (url, options) => {
  if (options?.body && JSON.parse(options.body).action === 'mini-input') window.httpInputs++;
  return nativeFetch(url, options);
};
"""
BLOCK_PUSH = """
window.WebSocket = class { constructor() { throw Error('Blocked for fallback test'); } };
const fetchWithCounters = fetch;
window.fetch = (url, options) =>
  options?.body && JSON.parse(options.body).action === 'arena-feed'
    ? Promise.resolve(new Response(null, {status:503})) : fetchWithCounters(url, options);
"""


async def instrument_renderer(route):
    response = await route.fetch()
    source = await response.text()
    marker = "camera=paintPark("
    assert source.count(marker) == 1, "Update the probe for the current renderer"
    sample = "window.samples.push([Date.now(),players.map(p=>[p.id,p.x])]);"
    await route.fulfill(response=response, body=source.replace(marker, sample + marker))


async def lobby(page, **body):
    return await page.evaluate("""async body => {
      const r = await fetch('/api/multiplayer', {method:'POST',
        headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)});
      if (!r.ok) throw Error('Lobby HTTP ' + r.status);
      return r.json();
    }""", body)


async def enter(page, code, token, teacher=False):
    key = "midway-mayhem:" + ("host" if teacher else "student")
    await page.evaluate("([k,v]) => sessionStorage.setItem(k,JSON.stringify(v))",
                        [key, {"code": code, "token": token}])
    path = "/multiplayer/mayhem/" + ("?host" if teacher else "")
    await page.goto(ORIGIN + path, wait_until="domcontentloaded")
    await page.wait_for_function("window.samples.length > 2", timeout=35000)


async def onset(page, player, start, direction):
    return await page.evaluate("""([player,start,direction]) => {
      let previous;
      for (const [t,poses] of window.samples) {
        const x = poses.find(([id]) => id === player)?.[1];
        if (t >= start && (x-previous)*direction > .5) return t-start;
        previous = x;
      }
      return null;
    }""", [player, start, direction])


async def benchmark(block_push, test_proxy):
    async with async_playwright() as playwright:
        proxy = os.getenv("HTTPS_PROXY")
        browser = await playwright.chromium.launch(
            executable_path=os.getenv("CHROMIUM_BIN"),
            proxy={"server": proxy} if proxy else None,
            args=["--disable-background-timer-throttling", "--disable-renderer-backgrounding"])
        try:
            pages = []
            for _ in range(3):
                context = await browser.new_context(ignore_https_errors=test_proxy)
                await context.add_init_script(OBSERVE + (BLOCK_PUSH if block_push else ""))
                await context.route("**/magnet-mayhem/client.js*", instrument_renderer)
                pages.append(await context.new_page())
            teacher, student, peer = pages
            await asyncio.gather(*(page.goto(ORIGIN + "/health") for page in pages))
            room = await lobby(teacher, action="create", bank="demo", teams=2, rounds=1,
                               game="midway-mayhem", reviewGame="magnet-mayhem")
            code = room["state"]["code"]
            seats = await asyncio.gather(*(lobby(page, action="join", code=code,
                characterId="fox", name=f"Runner{i}", joinId=str(uuid.uuid4()))
                for i, page in enumerate([student, peer])))
            await lobby(teacher, action="start", code=code, token=room["token"])
            await asyncio.gather(enter(teacher, code, room["token"], True),
                                 enter(student, code, seats[0]["token"]),
                                 enter(peer, code, seats[1]["token"]))
            player = seats[0]["state"]["player"]["miniPlayerId"]
            await asyncio.sleep(1)
            print("Input to renderer in milliseconds (player, peer, teacher)")
            for key, direction in [("ArrowRight", 1), ("ArrowLeft", -1)] * 3:
                start = await student.evaluate("Date.now()")
                await student.keyboard.down(key)
                await asyncio.sleep(.65)
                await student.keyboard.up(key)
                await asyncio.sleep(.45)
                print(await asyncio.gather(*(onset(p, player, start, direction)
                                             for p in [student, peer, teacher])))
            print("Socket frames, socket inputs, HTTP inputs",
                  await student.evaluate("[socketFrames,socketInputs,httpInputs]"))
        finally:
            await browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--poll", action="store_true")
    parser.add_argument("--test-proxy", action="store_true",
                        help="Allow a test proxy certificate in isolated preview browser contexts")
    args = parser.parse_args()
    asyncio.run(benchmark(args.poll, args.test_proxy))
