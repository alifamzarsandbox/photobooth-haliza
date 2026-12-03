import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { preview } from 'vite';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const colors = {
  red: [216, 34, 55],
  green: [22, 177, 85],
  blue: [31, 69, 215],
  yellow: [241, 208, 36],
  cyan: [18, 190, 208],
  violet: [145, 40, 181],
};

// Replace only permission/acquisition. Video, canvas drawing and track stopping stay native.
function installCameraHarness() {
  const requests = [];
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const context = canvas.getContext('2d');
  let color = [216, 34, 55];
  // Paint continuously so a video attaching to the stream receives fresh native frames.
  setInterval(() => {
    context.fillStyle = `rgb(${color.join(',')})`;
    context.fillRect(0, 0, canvas.width, canvas.height);
  }, 20);

  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: {
      getUserMedia: (constraints) => new Promise((resolve, reject) => {
        requests.push({ resolve, reject, constraints });
      }),
      enumerateDevices: async () => [{ kind: 'videoinput' }, { kind: 'videoinput' }],
    },
  });

  let captures = 0;
  const drawImage = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function (source, ...args) {
    const result = drawImage.call(this, source, ...args);
    if (source instanceof HTMLVideoElement) captures += 1;
    return result;
  };

  window.testCamera = {
    get requestCount() { return requests.length; },
    get captures() { return captures; },
    setColor(rgb) { color = rgb; },
    resolve(index) {
      const request = requests[index];
      const first = canvas.captureStream(30);
      const second = canvas.captureStream(30);
      request.stream = new MediaStream([...first.getTracks(), ...second.getTracks()]);
      request.resolve(request.stream);
    },
    reject(index, name = 'NotAllowedError') {
      requests[index].reject(new DOMException('Controlled camera rejection', name));
    },
    snapshot() {
      const attached = document.getElementById('liveVideo').srcObject;
      return {
        attached: attached ? requests.findIndex(({ stream }) => stream === attached) : null,
        statuses: requests.map(({ stream }) => stream?.getTracks().map((track) => track.readyState) ?? null),
      };
    },
  };
}

async function request(page, index, outcome = 'resolve', errorName) {
  await page.waitForFunction((i) => window.testCamera.requestCount > i, index, { timeout: 1500 });
  await page.evaluate(([id, method, name]) => window.testCamera[method](id, name), [index, outcome, errorName]);
}

async function cameraReady(page, index) {
  await request(page, index);
  await page.waitForFunction((i) => {
    const video = document.getElementById('liveVideo');
    return video.videoWidth > 0 && video.readyState >= 2 &&
      !document.getElementById('flipCamBtn').disabled && window.testCamera.snapshot().attached === i;
  }, index);
  // Give CameraController's play() continuation a turn after metadata is available.
  await page.evaluate(() => document.getElementById('liveVideo').play());
}

async function assertCamera(page, attached, statuses) {
  // Process completed acquisition/rejection continuations and media events before inspecting the tracks.
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.deepEqual(await page.evaluate(() => window.testCamera.snapshot()), { attached, statuses });
}

async function denyCamera(page, index = 0) {
  await request(page, index, 'reject');
  await page.locator('#cameraFallback').waitFor();
}

async function choose(page, selector, color, touch) {
  const payload = await photoFile(page, color);
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser', { timeout: 3500 }),
    page.locator(selector)[touch ? 'tap' : 'click'](),
  ]);
  await chooser.setFiles(payload);
}

async function photoFile(page, color) {
  const png = await page.evaluate(([r, g, b]) => {
    const canvas = document.createElement('canvas');
    canvas.width = 90;
    canvas.height = 120;
    const context = canvas.getContext('2d');
    context.fillStyle = `rgb(${r}, ${g}, ${b})`;
    context.fillRect(0, 0, canvas.width, canvas.height);
    return canvas.toDataURL().split(',')[1];
  }, colors[color]);
  return { name: `${color}.png`, mimeType: 'image/png', buffer: Buffer.from(png, 'base64') };
}

async function addPhoto(page, color) {
  await page.locator('#galleryFileInput').setInputFiles(await photoFile(page, color));
}

async function studioProgress(page, expectedLabel, expectedSlots) {
  await page.locator('#screen-studio.active').waitFor({ timeout: 1500 });
  assert.equal(await page.locator('#stripProgressLabel').textContent(), expectedLabel);
  assert.deepEqual(await page.locator('.strip-thumb-slot').evaluateAll((slots) => (
    slots.map((slot) => slot.classList.contains('filled'))
  )), expectedSlots);
}

async function waitForProgress(page, expectedLabel) {
  await page.locator('#stripProgressLabel').getByText(expectedLabel, { exact: true }).waitFor({ timeout: 1500 });
}

async function readyPreview(page) {
  await page.locator('#screen-preview.active').waitFor({ timeout: 1500 });
  await page.waitForFunction(() => document.getElementById('previewCanvasImg').naturalWidth > 0, null, { timeout: 2200 });
}

async function jpegPixels(page, base64, points) {
  return page.evaluate(async ({ jpeg, centers }) => {
    const image = new Image();
    image.src = jpeg ? `data:image/jpeg;base64,${jpeg}` : document.getElementById('previewCanvasImg').src;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0);
    return {
      size: [image.width, image.height],
      pixels: centers.map(([x, y]) => Array.from(ctx.getImageData(x, y, 1, 1).data).slice(0, 3)),
    };
  }, { jpeg: base64, centers: points });
}

function assertColors(actual, expected) {
  assert.equal(actual.length, expected.length);
  actual.forEach((pixel, index) => {
    const name = expected[index];
    assert.ok(pixel.every((channel, n) => Math.abs(channel - colors[name][n]) <= 12),
      `slot ${index + 1}: expected ${name} (${colors[name]}), decoded ${pixel}`);
  });
}

async function verifyDownload(page, expected) {
  await readyPreview(page);
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('#savePhotoBtn').click(),
  ]);
  assert.match(file.suggestedFilename(), /\.jpg$/i);
  const bytes = await readFile(await file.path());
  assert.deepEqual([...bytes.subarray(0, 3)], [255, 216, 255]);
  const strip = expected.length === 3;
  const result = await jpegPixels(page, bytes.toString('base64'), strip ? [[380, 473], [380, 989], [380, 1505]] : [[540, 591]]);
  assert.deepEqual(result.size, strip ? [760, 2240] : [1080, 1350]);
  assertColors(result.pixels, expected);
  return bytes;
}

async function deferFirstPortraitEncoding(page) {
  await page.evaluate(() => {
    const encode = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function (callback, ...args) {
      if (this.width !== 1080 || window.releaseEncoding) return encode.call(this, callback, ...args);
      return encode.call(this, (blob) => {
        window.releaseEncoding = (fail) => callback(fail ? null : blob);
      }, ...args);
    };
  });
}

async function loadOriginalStrip(page) {
  await page.locator('#enterStripBtn').click();
  await addPhoto(page, 'red');
  await waitForProgress(page, 'Photo 2 of 3');
  await addPhoto(page, 'green');
  await waitForProgress(page, 'Photo 3 of 3');
  await addPhoto(page, 'blue');
  await readyPreview(page);
}

async function startClock(page) {
  const start = new Date('2026-12-03T06:30:00Z');
  await page.clock.install({ time: start });
  await page.clock.pauseAt(new Date(start.getTime() + 1000));
}

async function mouseShutter(page) {
  const bounds = await page.locator('#shutterBtn').boundingBox();
  assert.ok(bounds, 'Visible shutter');
  await page.mouse.click(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
}

async function countCaptures(page) {
  return page.evaluate(() => window.testCamera.captures);
}

async function cameraColor(page, name) {
  await page.evaluate(async (rgb) => {
    window.testCamera.setColor(rgb);
    const video = document.getElementById('liveVideo');
    // Native frame callbacks still run while the countdown's JS clock is paused.
    for (let i = 0; i < 3; i += 1) {
      await new Promise((resolve) => video.requestVideoFrameCallback(resolve));
    }
  }, colors[name]);
}

async function focusByTab(page, target) {
  for (let i = 0; i < 16; i += 1) {
    await page.keyboard.press('Tab');
    if (await page.evaluate(() => document.activeElement.id) === target) return;
  }
  assert.fail(`Tab did not reach ${target}`);
}

const tests = [
  ['1a. Gallery starts a clean strip after abandoning Retake 2', async (page) => {
    await loadOriginalStrip(page);
    await page.getByRole('button', { name: 'Retake 2', exact: true }).click();
    await page.locator('#studioBackBtn').click();
    await page.locator('#enterStripBtn').click();
    await studioProgress(page, 'Photo 1 of 3', [false, false, false]);
    await addPhoto(page, 'yellow');
    await waitForProgress(page, 'Photo 2 of 3');
    await studioProgress(page, 'Photo 2 of 3', [true, false, false]);
    await addPhoto(page, 'cyan');
    await waitForProgress(page, 'Photo 3 of 3');
    await addPhoto(page, 'violet');
    await verifyDownload(page, ['yellow', 'cyan', 'violet']);
  }],
  ['1b. Camera requires three new shots after abandoning Retake 2', async (page) => {
    await loadOriginalStrip(page);
    await page.getByRole('button', { name: 'Retake 2', exact: true }).click();
    await page.locator('#studioBackBtn').click();
    await page.locator('#enterStripBtn').click();
    await cameraReady(page, 2);
    await studioProgress(page, 'Photo 1 of 3', [false, false, false]);
    await startClock(page);
    await cameraColor(page, 'yellow');
    await mouseShutter(page);
    await page.clock.runFor(3501);
    assert.equal(await countCaptures(page), 1);
    await studioProgress(page, 'Photo 2 of 3', [true, false, false]);
    await cameraColor(page, 'cyan');
    await page.clock.runFor(3500);
    assert.equal(await countCaptures(page), 2);
    await studioProgress(page, 'Photo 3 of 3', [true, true, false]);
    await cameraColor(page, 'violet');
    await page.clock.runFor(3500);
    assert.equal(await countCaptures(page), 3);
    await page.clock.resume();
    await verifyDownload(page, ['yellow', 'cyan', 'violet']);
  }],
  ['1c. Retake 2 within one session keeps photos 1 and 3', async (page) => {
    await loadOriginalStrip(page);
    await page.getByRole('button', { name: 'Retake 2', exact: true }).click();
    await studioProgress(page, 'Retaking photo 2 of 3', [true, true, true]);
    await addPhoto(page, 'yellow');
    await verifyDownload(page, ['red', 'yellow', 'blue']);
  }],
  ['1d. A delayed gallery decode cannot populate another session', async (page) => {
    await page.evaluate(() => {
      const decode = window.createImageBitmap;
      window.createImageBitmap = async (file, options) => {
        if (file.name === 'red.png') await new Promise((resolve) => { window.releaseDecode = resolve; });
        const bitmap = await decode(file, options);
        if (file.name === 'red.png') window.oldDecodeCompleted = true;
        return bitmap;
      };
    });
    await page.locator('#enterStripBtn').click();
    await addPhoto(page, 'red');
    await page.waitForFunction(() => window.releaseDecode);
    await page.locator('#studioBackBtn').click();
    await page.locator('#enterStripBtn').click();
    await addPhoto(page, 'yellow');
    await waitForProgress(page, 'Photo 2 of 3');
    await page.evaluate(() => window.releaseDecode());
    await page.waitForFunction(() => window.oldDecodeCompleted);
    await studioProgress(page, 'Photo 2 of 3', [true, false, false]);
    await addPhoto(page, 'cyan');
    await waitForProgress(page, 'Photo 3 of 3');
    await addPhoto(page, 'violet');
    await verifyDownload(page, ['yellow', 'cyan', 'violet']);
  }],
  ...[false, true].map((failedEncoding) => [
    `1e. ${failedEncoding ? 'Failed' : 'Completed'} old preview encoding cannot affect a new preview`, async (page) => {
      await deferFirstPortraitEncoding(page);
      await page.locator('#enterBoothBtn').click();
      await addPhoto(page, 'red');
      await page.waitForFunction(() => window.releaseEncoding);
      await page.locator('#previewBackBtn').click();
      await page.locator('#studioBackBtn').click();
      await page.locator('#enterBoothBtn').click();
      await addPhoto(page, 'yellow');
      await readyPreview(page);
      const before = await jpegPixels(page, null, [[540, 591]]);
      assertColors(before.pixels, ['yellow']);
      await page.evaluate((fail) => window.releaseEncoding(fail), failedEncoding);
      assertColors((await jpegPixels(page, null, [[540, 591]])).pixels, ['yellow']);
      assert.equal(await page.locator('#appToast').evaluate((toast) => toast.classList.contains('visible')), false);
    },
  ]),
  ['1f. A queued frame choice renders after an older encoding fails', async (page) => {
    await deferFirstPortraitEncoding(page);
    await page.locator('#enterBoothBtn').click();
    await addPhoto(page, 'yellow');
    await page.waitForFunction(() => window.releaseEncoding);
    await page.locator('[data-preview-frame="marun-floral"]').click();
    await page.evaluate(() => window.releaseEncoding(true));
    await readyPreview(page);
    assert.equal(await page.locator('#appToast').evaluate((toast) => toast.classList.contains('visible')), false);
    const preview = await page.locator('#previewCanvasImg').evaluate(async (image) => {
      return [...new Uint8Array(await (await fetch(image.src)).arrayBuffer())];
    });
    assert.deepEqual(Buffer.from(preview), await verifyDownload(page, ['yellow']));
  }],
  ['2a. Camera that resolves after exit stops every track', async (page) => {
    await page.locator('#enterBoothBtn').click();
    await page.locator('#studioBackBtn').click();
    await request(page, 0);
    await assertCamera(page, null, [['ended', 'ended']]);
  }],
  ['2b. Reverse acquisition order preserves only the newest live camera', async (page) => {
    await page.locator('#enterBoothBtn').click();
    await page.locator('#studioBackBtn').click();
    await page.locator('#enterBoothBtn').click();
    await cameraReady(page, 1);
    await request(page, 0);
    await assertCamera(page, 1, [['ended', 'ended'], ['live', 'live']]);
    await page.locator('#studioBackBtn').click();
    await assertCamera(page, null, [['ended', 'ended'], ['ended', 'ended']]);
  }],
  ['2c. Old acquisition rejection cannot clear the valid newer camera', async (page) => {
    await page.locator('#enterBoothBtn').click();
    await page.locator('#studioBackBtn').click();
    await page.locator('#enterBoothBtn').click();
    await cameraReady(page, 1);
    await request(page, 0, 'reject');
    await assertCamera(page, 1, [null, ['live', 'live']]);
    assert.equal(await page.locator('#cameraFallback').isVisible(), false);
    await page.locator('#studioBackBtn').click();
    await assertCamera(page, null, [null, ['ended', 'ended']]);
  }],
  ['2d. Old camera switch cannot reset the current studio controls', async (page) => {
    await page.locator('#enterBoothBtn').click();
    await cameraReady(page, 0);
    await page.locator('#flipCamBtn').click();
    await page.locator('#studioBackBtn').click();
    await page.locator('#enterBoothBtn').click();
    await request(page, 1, 'reject');
    await assertCamera(page, null, [['ended', 'ended'], null, null]);
    assert.equal(await page.locator('#appToast').evaluate((toast) => toast.classList.contains('visible')), false);
    assert.equal(await page.locator('#flipCamBtn').isDisabled(), true);
    await cameraReady(page, 2);
    assert.equal(await page.locator('#flipCamBtn').isEnabled(), true);
  }],
  ...[false, true].map((mobile) => [
    `3a. ${mobile ? 'Touch' : 'Mouse'} opens exactly one camera fallback file chooser`, async (page) => {
      await page.locator('#enterBoothBtn').click();
      await denyCamera(page);
      if (!mobile) await focusByTab(page, 'fallbackUploadBtn');
      let chooserCount = 0;
      page.on('filechooser', () => { chooserCount += 1; });
      const payload = await photoFile(page, 'yellow');
      const chooser = page.waitForEvent('filechooser', { timeout: 1600 }).catch(() => null);
      await page.locator('#fallbackUploadBtn')[mobile ? 'tap' : 'click']();
      const picker = await chooser;
      assert.ok(picker, 'Fallback button opens a native file chooser');
      await picker.setFiles(payload);
      await verifyDownload(page, ['yellow']);
      assert.equal(chooserCount, 1);
    }, mobile,
  ]),
  ...[false, true].map((mobile) => [
    `3b. ${mobile ? 'Touch' : 'Mouse'} retries the camera from the fallback panel`, async (page) => {
      await page.locator('#enterBoothBtn').click();
      await denyCamera(page);
      await page.locator('#retryCameraBtn')[mobile ? 'tap' : 'click']();
      await cameraReady(page, 1);
      assert.equal(await page.locator('#cameraFallback').isVisible(), false);
      const aperture = await page.locator('#stagePhotoWindow').boundingBox();
      assert.ok(aperture);
      const x = aperture.x + aperture.width / 2;
      const y = aperture.y + aperture.height / 2;
      const before = await page.locator('#liveVideo').evaluate((video) => video.style.left);
      if (mobile) {
        const session = await page.context().newCDPSession(page);
        await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
        for (const offset of [12, 24, 36]) {
          await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + offset, y }] });
        }
        await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await session.detach();
      } else {
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + 36, y, { steps: 3 });
        await page.mouse.up();
      }
      assert.notEqual(await page.locator('#liveVideo').evaluate((video) => video.style.left), before);
      await choose(page, 'label[for="galleryFileInput"]', 'violet', mobile);
      await verifyDownload(page, ['violet']);
    }, mobile,
  ]),
  ...[false, true].map((mobile) => [
    `3c. ${mobile ? 'Touch' : 'Mouse'} reaches both narrow strip fallback buttons`, async (page) => {
      await page.locator('#enterStripBtn').click();
      await denyCamera(page);
      const bounds = await page.evaluate(() => {
        const stage = document.getElementById('studioStageArea').getBoundingClientRect();
        return [...document.querySelectorAll('#cameraFallback button')].map((button) => {
          const rect = button.getBoundingClientRect();
          const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
          return {
            button: button.id,
            fits: rect.top >= stage.top && rect.bottom <= stage.bottom &&
              rect.left >= stage.left && rect.right <= stage.right,
            receivesInput: button.contains(hit),
          };
        });
      });
      assert.deepEqual(bounds, [
        { button: 'fallbackUploadBtn', fits: true, receivesInput: true },
        { button: 'retryCameraBtn', fits: true, receivesInput: true },
      ]);
      let chooserCount = 0;
      page.on('filechooser', () => { chooserCount += 1; });
      await choose(page, '#fallbackUploadBtn', 'yellow', mobile);
      await waitForProgress(page, 'Photo 2 of 3');
      await studioProgress(page, 'Photo 2 of 3', [true, false, false]);
      assert.equal(chooserCount, 1);
      await page.locator('#retryCameraBtn')[mobile ? 'tap' : 'click']();
      await cameraReady(page, 1);
      assert.equal(await page.locator('#cameraFallback').isVisible(), false);
    }, mobile, { width: 360, height: 640 },
  ]),
  ['4. Re-selecting the active strip mode preserves slots and thumbnails', async (page) => {
    await page.locator('#enterStripBtn').click();
    await addPhoto(page, 'red');
    await waitForProgress(page, 'Photo 2 of 3');
    const thumbnails = () => page.locator('#stripTray img').evaluateAll((images) => images.map((image) => image.src));
    const first = await thumbnails();
    await page.locator('#modeStripBtn').click();
    await studioProgress(page, 'Photo 2 of 3', [true, false, false]);
    assert.deepEqual(await thumbnails(), first);
    await addPhoto(page, 'green');
    await waitForProgress(page, 'Photo 3 of 3');
    const second = await thumbnails();
    await page.locator('#modeStripBtn').click();
    await studioProgress(page, 'Photo 3 of 3', [true, true, false]);
    assert.deepEqual(await thumbnails(), second);
    await addPhoto(page, 'blue');
    await verifyDownload(page, ['red', 'green', 'blue']);
    await page.locator('#previewBackBtn').click();
    await page.locator('#modeSingleBtn').click();
    assert.equal(await page.locator('#modeSingleBtn').getAttribute('aria-pressed'), 'true');
    await page.locator('#modeStripBtn').click();
    await studioProgress(page, 'Photo 1 of 3', [false, false, false]);
  }],
  ['4b. A sparse strip keeps its selected gallery photo and captures the empty slots', async (page) => {
    await page.locator('#enterStripBtn').click();
    await cameraReady(page, 0);
    const third = page.getByRole('button', { name: 'Photo 3', exact: true });
    await third.click();
    await addPhoto(page, 'green');
    await third.locator('img').waitFor();
    await startClock(page);
    await cameraColor(page, 'yellow');
    await mouseShutter(page);
    await page.clock.runFor(3501);
    assert.equal(await countCaptures(page), 1);
    await studioProgress(page, 'Photo 2 of 3', [true, false, true]);
    await cameraColor(page, 'cyan');
    await page.clock.runFor(3500);
    assert.equal(await countCaptures(page), 2);
    await page.clock.resume();
    await verifyDownload(page, ['yellow', 'cyan', 'green']);
  }],
  ['5a. Restart after Cancel gets its own full three-second countdown', async (page) => {
    await page.locator('#enterBoothBtn').click();
    await cameraReady(page, 0);
    await startClock(page);
    await mouseShutter(page);
    await page.clock.runFor(1200);
    await mouseShutter(page);
    await mouseShutter(page);
    await page.clock.runFor(1801);
    assert.equal(await countCaptures(page), 0, 'Original timer passed without taking a photo');
    assert.equal(await page.locator('#countdownOverlay').isVisible(), true);
    assert.equal(await page.locator('#shutterCaption').textContent(), 'Cancel');
    await page.clock.runFor(1198);
    assert.equal(await countCaptures(page), 0, 'Restart has one millisecond remaining');
    await page.clock.runFor(1);
    assert.equal(await countCaptures(page), 1);
    await page.clock.runFor(181);
    await page.clock.resume();
    await readyPreview(page);
    assert.equal(await countCaptures(page), 1);
  }],
  ['5b. Cancel without restart takes no photo', async (page) => {
    await page.locator('#enterBoothBtn').click();
    await cameraReady(page, 0);
    await startClock(page);
    await mouseShutter(page);
    await page.clock.runFor(1200);
    await mouseShutter(page);
    await page.clock.runFor(3800);
    assert.equal(await countCaptures(page), 0);
    assert.equal(await page.locator('#screen-studio').isVisible(), true);
    assert.equal(await page.locator('#countdownOverlay').isVisible(), false);
  }],
  ['5c. Cancelling an automatic strip during the gap cannot add a stale shot', async (page) => {
    await page.locator('#enterStripBtn').click();
    await cameraReady(page, 0);
    await startClock(page);
    await mouseShutter(page);
    await page.clock.runFor(3100);
    assert.equal(await countCaptures(page), 1);
    await mouseShutter(page);
    const second = await page.locator('#stripTray button[aria-label="Photo 2"]').boundingBox();
    await page.mouse.click(second.x + second.width / 2, second.y + second.height / 2);
    await mouseShutter(page);
    await page.clock.runFor(3000);
    assert.equal(await countCaptures(page), 2);
    await page.clock.runFor(400);
    assert.equal(await countCaptures(page), 2, 'Cancelled sequence did not add a photo at its old deadline');
    assert.equal(await page.locator('#shutterCaption').textContent(), 'Cancel', 'Old finally left the restart active');
    await page.clock.runFor(3100);
    assert.equal(await countCaptures(page), 3);
    await page.clock.runFor(500);
    await page.clock.resume();
    await readyPreview(page);
  }],
  ['6. Native Space and Enter activate controls while studio background keeps Space', async (page) => {
    await page.locator('#enterBoothBtn').click();
    await cameraReady(page, 0);
    await focusByTab(page, 'modeStripBtn');
    await page.keyboard.press('Space');
    assert.equal(await page.locator('#modeStripBtn').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#countdownOverlay').isVisible(), false);
    await page.keyboard.press('Shift+Tab');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'modeSingleBtn');
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('#modeSingleBtn').getAttribute('aria-pressed'), 'true');
    await focusByTab(page, 'shutterBtn');
    await startClock(page);
    await page.keyboard.press('Space');
    assert.equal(await page.locator('#shutterCaption').textContent(), 'Cancel');
    await page.clock.runFor(3000);
    assert.equal(await countCaptures(page), 1);
    await page.clock.runFor(181);
    await page.clock.resume();
    await readyPreview(page);
    await page.locator('#previewBackBtn').click();
    await cameraReady(page, 1);
    await page.locator('.studio-topbar').click({ position: { x: 2, y: 2 } });
    assert.equal(await page.evaluate(() => document.activeElement.tagName), 'BODY');
    await page.keyboard.press('Space');
    assert.equal(await page.locator('#countdownOverlay').isVisible(), true);
  }],
];

async function run() {
  const externalUrl = process.argv[2];
  const match = process.env.PHOTOBOOTH_REGRESSION_MATCH || '';
  const selectedTests = tests.filter(([name]) => name.includes(match));
  assert.ok(selectedTests.length, `No runtime checks matched "${match}"`);
  const server = externalUrl ? null : await preview({
    base: '/photobooth-haliza/',
    preview: { host: '127.0.0.1', port: 0 },
  });
  const url = externalUrl || new URL('/photobooth-haliza/', server.resolvedUrls.local[0]).href;
  let browser;
  let failures = 0;
  console.log(`Running ${selectedTests.length} runtime checks at ${url}`);

  try {
    browser = await chromium.launch({
      executablePath: process.env.CHROME_PATH || (existsSync(chromePath) ? chromePath : undefined),
      headless: true,
      args: ['--autoplay-policy=no-user-gesture-required'],
    });
    for (const [name, verify, mobile, viewport] of selectedTests) {
      const context = await browser.newContext({
        viewport: viewport || (mobile ? { width: 390, height: 844 } : { width: 1280, height: 900 }),
        hasTouch: Boolean(mobile),
        isMobile: Boolean(mobile),
        serviceWorkers: 'block',
      });
      try {
        await context.addInitScript(installCameraHarness);
        const page = await context.newPage();
        const pageErrors = [];
        page.on('pageerror', (error) => pageErrors.push(error.message));
        page.setDefaultTimeout(4500);
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 15000 });
        await verify(page);
        assert.deepEqual(pageErrors, []);
        console.log(`PASS ${name}`);
      } catch (error) {
        failures += 1;
        console.error(`FAIL ${name}\n${error.message}`);
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser?.close();
    await server?.close();
  }

  console.log(`${selectedTests.length - failures}/${selectedTests.length} runtime checks passed`);
  if (failures) process.exitCode = 1;
}

await run();
