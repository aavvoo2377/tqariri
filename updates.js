(() => {
  const repository = 'aavvoo2377/tqariri';
  const endpoint = `https://api.github.com/repos/${repository}/releases/latest`;
  const assetName = 'taqareeri-chrome.zip';
  const cacheKey = 'taqareeri-release-check';
  const checkInterval = 60 * 60 * 1000;
  const retryInterval = 5 * 60 * 1000;
  const versionPattern = /^(?:0|[1-9]\d{0,4})(?:\.(?:0|[1-9]\d{0,4})){0,3}$/;
  let memoryCache;
  let pending;

  function downloadUrl(version) {
    return `https://github.com/${repository}/releases/download/v${version}/${assetName}`;
  }

  function isNewer(version, installed) {
    if (!versionPattern.test(version) || !versionPattern.test(installed)) return false;
    const current = installed.split('.').map(Number);
    const latest = version.split('.').map(Number);
    for (let index = 0; index < 4; index += 1) {
      const difference = (latest[index] ?? 0) - (current[index] ?? 0);
      if (difference) return difference > 0;
    }
    return false;
  }

  async function readRelease() {
    const cached = memoryCache ?? (await chrome.storage.local.get(cacheKey).catch(() => ({})))[cacheKey];
    const now = Date.now();
    if (cached?.checkedAt <= now && now - cached.checkedAt < (cached.failed ? retryInterval : checkInterval)) {
      return cached.version;
    }
    const result = { checkedAt: now, version: null };
    try {
      const response = await fetch(endpoint, {
        credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(6000),
        headers: { Accept: 'application/vnd.github+json' },
      });
      if (response.status !== 404) {
        if (!response.ok) throw new Error('GitHub release check failed');
        const release = await response.json();
        const version = typeof release?.tag_name === 'string' ? release.tag_name.slice(1) : '';
        const asset = Array.isArray(release?.assets) && release.assets.find(item =>
          item.name === assetName && item.state === 'uploaded' && item.size > 0);
        if (release?.draft === false && release.prerelease === false && versionPattern.test(version)
            && release.tag_name === `v${version}` && asset?.browser_download_url === downloadUrl(version)) {
          result.version = version;
        }
      }
    } catch {
      result.failed = true;
      result.version = cached?.version ?? null;
    }
    memoryCache = result;
    await chrome.storage.local.set({ [cacheKey]: result }).catch(() => {});
    return result.version;
  }

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message?.type !== 'taqareeri:check-release' || sender.id !== chrome.runtime.id) return;
    pending ??= readRelease().finally(() => { pending = null; });
    pending.then(version => {
      const installed = chrome.runtime.getManifest().version;
      sendResponse(isNewer(version, installed) ? { version, url: downloadUrl(version) } : null);
    }).catch(() => {
      try { sendResponse(null); }
      catch { /* The requesting tab may have closed. */ }
    });
    return true;
  });
})();
