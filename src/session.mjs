// The server may already be listening when the browser fails to start.
export async function session(site, launch, work) {
  try {
    const browser = await launch()
    try {
      return await work(browser)
    } finally {
      await browser.stop()
    }
  } finally {
    await site?.stop()
  }
}
