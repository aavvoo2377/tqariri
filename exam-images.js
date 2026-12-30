// Only the public number of a blank form leaves the extension. No disk cache.
(() => {
  const base = 'https://raw.githubusercontent.com/aavvoo2377/tqariri/76f3db36e5f8838bf114b78e2d1bd2fe4a231841/';
  const hashes = [
    "5b5898fd53c5cff3dfc7287d1d7ed44b2a8ba8e49f2ecbfa6565b1e40d750c75",
    "8fec88e9b5de45b88d63c4daa674ab04ead3195ace960feb7f667457c6e40b1f",
    "170d2a8f93cbd73167d04904574b15fe9de4c3721431437a88ad2b1a30c500e4",
    "940197ad91632096943d4d4b06b32b84c97312fbd9f0345dd49bfb3b05244384",
    "9947120d110d3e33bce315ab342cbf5015ef9338f43b6a9d823ebac9ca2abacb",
    "41792c669c84bd18cad77d0dc681068c86b99e829cec00116728f5d026645bf5",
    "65f6bcabfa34c48b136c9ece0d9d93c73b96170ec2d1f42032f6984639773156",
    "4f52ba70dc0128ba1b13de04db24a8d8927b89ac9ffd331f48e553bc733dc61a",
    "17fa90ee63eebc372bf5f237b899b82a2c492567a929c465b23eb77ae4406929",
    "8b7f33c4407966de89eb0b88c0b19bd778651d3ccf378bfda865c1b45efdccca",
    "c615dc5c9c71c27feaff484d4ab4c3365d485eaf5587925fc904841c2279c194",
    "ee967cd95231c4ae57ca90612c3a692699826f8f336d53da273a15101993dc61",
    "2a089384da0442413b32e3ede184da6f95ffd8e530722d1cbb1dab832c52ca81",
    "a9bcc59825a0e0e7ad3c46d7a266e31044aa36e38180ee5fe4e8665cc00d84d7",
    "bd5bc8b8a1cfc13270ac8edfa01a05a2a954c43cb0a15b1c01d1de8e0aab67eb",
    "198a4ab5f77929dfe454ce7a1f16033ead872187e8de2a5cb6833ba08f639e85",
    "6927558bfd5fe984d5de52d8b0721e7f5adbab674db76292e1a3fb5e0d3c6fd0",
    "c8357c3def7a93bbb130830fcb27a9c32156b5926f06166994d96426b1fcb57e",
    "15c94394949c76670a8c7ebf2c7c6c3a78150b8df9c6a8242a690b04377d0263",
    "35adb26277b305a1d7ebc80896af98ed53443f89f948bd36eaf934f1c1879193",
    "cedee61abb8f54f14cbe69c049529a3bd3bb970bb9f4ebc58a5f4ead224159eb",
    "5216b223c050a20a3642916a9a69e81183bd91c28bcbec433ee9a9285d16fa0a",
    "34cad5f0f32666d53d863a400e73d537fae186001b8e69c74e4615dfbfc47536",
    "0038ca74ac09c5c8d27969b49ddcd2472ff25cda286af5abb8fa6b3ab99dd310",
    "07c681cdd6aa9d29a1501ac62f6648b98038ee6a3c55491f9342c4890bead10d",
    "324ed4030f9d9092c0b203fc9f55d42fa3ded2c280cb1a8f3cf3497e9a1f0487",
    "6f9b985440ba33f1f29e36a1f61098918358948123b728fe57998fec441456a2",
    "5ae80f8e4ce79949aa55ed13a483aced1572ad4c19a6b082717556bef4f6927c",
    "78b638751904e7f4873e00d3cd108cd248737d83ee257a937630589114d80af0",
    "60cfdcc64d0801f12c31995280f95d73d0f22e56afcc52d835fb9e8839d5cf66",
    "74182ea4988646f0cb9bb0e3c7fc191e9f55024df6195bdc093590bf629c682e",
    "8604f6c7411815457d8d5a8f66c00f323446cc4c8eebae25228a17623f5b91af",
    "fdc57de2dd3ae472c13400599341f82a6e09feaaf9d0c51a3074f28026b653a4",
    "ffae2654b3b03956d557061c06e794ac1dd5b7c68b0968414901651620f598c9",
    "d89ced59ff79e17639d5683e5a536b20c454a96fce97024ba56adb27ebe08224",
    "b37cd2db6797a91745b4517a5becbeb0a938a264f5773252cab282ff6da16152",
    "c3ee8166b687020f1cc58a032f68ddf7ce99da63d4ed99662cada064cd345c89",
    "071212a4d7caef394efcc90ab63d10e23b58c357dfb39428b132d072c5eb002d",
    "f5a0f00cf87e295cd7c0ef4cacabe3b95b104baf7be9a5844c65aaaf3a84cff7",
    "ef974960e81842228dbaf5d35a1b6877313a5e246308c3ed01a4f15d9a2bb362",
    "0c5e5ba1c0fd545b52281233eece72119f3313c766f98c5d0ddc40ad0827fa0f",
    "d67e120b6cea24e97633a0bd312a97b181734147fa7796063d52ba42296c8b6d",
    "41d023a2f76f78e747cfe5917d5605918c541a0a7769bd7c9cce63c57f7cf5ba",
    "e39d232e77362fa5b88612bad082fdc7305c8bf4aa4ca510c0de4e830fab7d04",
    "fd771495e627013de3f8e216ed793ce53365e509ae790e546854c6f880fb2743",
    "19a4f9b3754be1f2403d96a737272e8f2aca853a340c9dda6a5329bbc6f30d9a",
    "9e0fb8416256187decd9d5e1c2eb3d6e1c372f79e41e013e2956ce16a4782bb5",
    "9dcf36c2ff984a4086df7fee4e01d0da9457ef945ffdac87760ebe5066e10cae",
    "314ee8a7c46725f6ec5f9c1bd91002bf1852c27b2dce93a9b5f741942d2dab60",
    "b751067b4bb7c1da003328d2d89772a4a21870db78c0c350d9e77b00769e5e35",
    "5fb84cba714362c848426184f5824db84c43f94d332f60e31d74d579f05b8686",
    "ee357f9979ff512278f9ca287a3c61d6436a77f478a43e31b22568f54f818a0c",
    "9543f4cad486c1edd9c36cefe293500870785d486b01678e60498862fa8e8db8",
    "0a00f4e7badeab22bf427e97f6355c228f6f5ec7576cdcb63478cc78fb3453bb"
  ];

  async function download(number, signal, report) {
    const response = await fetch(base + number + '.png', {
      cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error', signal
    });
    if (!response.ok) throw Error('download');
    const reader = response.body.getReader();
    const chunks = [];
    let size = 0, lastReport = 0;
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 2 * 1024 * 1024) { await reader.cancel(); throw Error('integrity'); }
      chunks.push(value);
      if (size - lastReport >= 32768) { report(size); lastReport = size; }
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    if (Array.from(digest, b => b.toString(16).padStart(2, '0')).join('') !== hashes[number - 1]) {
      throw Error('integrity');
    }
    // Chrome extension ports serialize JSON. Keep the encoded copy only in transit.
    let binary = '';
    for (let i = 0; i < bytes.length; i += 16384) {
      binary += String.fromCharCode(...bytes.subarray(i, i + 16384));
    }
    return btoa(binary);
  }

  chrome.runtime.onConnect.addListener(port => {
    const match = /^taqareeri:exam-image:([1-9]\d?)$/.exec(port.name);
    if (!match) return;
    const n = Number(match[1]);
    if (port.sender?.id !== chrome.runtime.id || port.sender.frameId !== 0 ||
        !port.sender.url?.startsWith('https://schools.madrasati.sa/') || n > hashes.length) {
      port.disconnect();
      return;
    }
    const controller = new AbortController();
    port.onDisconnect.addListener(() => controller.abort());
    const timer = setTimeout(() => controller.abort(), 22000);
    download(n, controller.signal, loaded => port.postMessage({loaded}))
      .then(data => ({data}), e => ({error: e.message === 'integrity' ? 'integrity' : 'download'}))
      .then(result => { try { port.postMessage(result); } catch { /* view closed */ } })
      .finally(() => clearTimeout(timer));
  });
})();
