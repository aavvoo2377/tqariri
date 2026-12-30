importScripts('exam-images.js', 'weekly-calendar.js', 'updates.js', 'noor-placement-bridge.js');
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message?.type !== 'taqareeri:print-noor' || sender.frameId !== 0 ||
      !/^https:\/\/noor\.moe\.gov\.sa\/noor\//i.test(sender.url ?? '')) return;
  const id = 'print-' + crypto.randomUUID();
  void (async () => {
    await chrome.storage.session.set({ [id]: { title: message.title, html: message.html, css: message.css } });
    try {
      await chrome.tabs.create({ url: chrome.runtime.getURL('print-preview.html#' + id) });
    } catch (error) {
      await chrome.storage.session.remove(id);
      throw error;
    }
    setTimeout(() => { void chrome.storage.session.remove(id).catch(() => {}); }, 30000);
  })().then(() => respond(true), () => respond(false));
  return true;
});
