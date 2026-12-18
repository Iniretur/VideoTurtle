export interface CanvasCaptureResult {
  dataUrl: string;
  width: number;
  height: number;
}

interface CropTargetStatic {
  fromElement?: (element: Element) => Promise<unknown>;
}

interface CroppableTrack extends MediaStreamTrack {
  cropTo?: (target: unknown) => Promise<void>;
}

function waitForFrame(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => resolve());
    } else {
      setTimeout(resolve, 32);
    }
  });
}

/**
 * Captures the exact current frame of a same-origin HTML5 <video> element directly onto
 * an HTML <canvas> without any player UI overlays or screen-share prompts.
 */
export function captureHtmlVideoToCanvasDataUrl(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement
): CanvasCaptureResult {
  const vw = video.videoWidth || 1280;
  const vh = video.videoHeight || 720;
  if (!vw || !vh) {
    throw new Error('Видеопоток ещё не загружен для захвата кадра.');
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Не удалось получить 2D-контекст HTML Canvas.');
  }

  canvas.width = vw;
  canvas.height = vh;
  ctx.drawImage(video, 0, 0, vw, vh);

  const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
  if (!dataUrl || !dataUrl.startsWith('data:image/')) {
    throw new Error('Не удалось экспортировать кадр из Canvas.');
  }

  return { dataUrl, width: vw, height: vh };
}

/**
 * Captures a target player element (e.g. YouTube IFrame container) onto an HTML <canvas>
 * using the browser Screen Capture API (getDisplayMedia + Region Capture CropTarget when supported,
 * with bounding-box fallback), and exports it as a JPEG data URL.
 */
export async function captureElementToCanvasDataUrl(
  targetElement: HTMLElement,
  canvas: HTMLCanvasElement
): Promise<CanvasCaptureResult> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.mediaDevices ||
    typeof navigator.mediaDevices.getDisplayMedia !== 'function'
  ) {
    throw new Error(
      'Браузер не поддерживает захват вкладки (getDisplayMedia). Откройте приложение в Chrome, Edge или Firefox на http://localhost:3000.'
    );
  }

  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getDisplayMedia({
      video: { displaySurface: 'browser' } as MediaTrackConstraints,
      audio: false,
      preferCurrentTab: true,
    } as DisplayMediaStreamOptions);
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (/denied|notallowed|cancel|dismiss/i.test(msg)) {
      throw new Error('Захват вкладки отменён пользователем.');
    }
    throw new Error(`Не удалось запустить захват вкладки: ${msg || 'ошибка браузера'}`);
  }

  try {
    const track = stream.getVideoTracks()[0] as CroppableTrack | undefined;
    let usedRegionCrop = false;

    const cropTargetApi = (window as unknown as { CropTarget?: CropTargetStatic }).CropTarget;
    if (track && typeof track.cropTo === 'function' && cropTargetApi?.fromElement) {
      try {
        const cropTarget = await cropTargetApi.fromElement(targetElement);
        await track.cropTo(cropTarget);
        usedRegionCrop = true;
        await new Promise((r) => setTimeout(r, 120));
      } catch {
        usedRegionCrop = false;
      }
    }

    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.srcObject = stream;

    await new Promise<void>((resolve, reject) => {
      const onLoaded = () => {
        video.removeEventListener('loadedmetadata', onLoaded);
        resolve();
      };
      const onErr = () => {
        video.removeEventListener('error', onErr);
        reject(new Error('Не удалось загрузить видеопоток для переноса на Canvas.'));
      };
      video.addEventListener('loadedmetadata', onLoaded);
      video.addEventListener('error', onErr);
    });

    await video.play().catch(() => undefined);
    await waitForFrame();
    await waitForFrame();

    const vw = video.videoWidth || 1280;
    const vh = video.videoHeight || 720;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Не удалось получить 2D-контекст HTML Canvas.');
    }

    if (usedRegionCrop) {
      canvas.width = vw;
      canvas.height = vh;
      ctx.drawImage(video, 0, 0, vw, vh);
    } else {
      const rect = targetElement.getBoundingClientRect();
      const winW = Math.max(1, window.innerWidth || rect.width || 1280);
      const winH = Math.max(1, window.innerHeight || rect.height || 720);

      const sx = Math.max(0, Math.round((rect.left / winW) * vw));
      const sy = Math.max(0, Math.round((rect.top / winH) * vh));
      const sw = Math.max(1, Math.min(vw - sx, Math.round((rect.width / winW) * vw)));
      const sh = Math.max(1, Math.min(vh - sy, Math.round((rect.height / winH) * vh)));

      canvas.width = sw;
      canvas.height = sh;
      ctx.drawImage(video, sx, sy, sw, sh, 0, 0, sw, sh);
    }

    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    if (!dataUrl || !dataUrl.startsWith('data:image/')) {
      throw new Error('Не удалось экспортировать изображение из Canvas.');
    }

    return {
      dataUrl,
      width: canvas.width,
      height: canvas.height,
    };
  } finally {
    stream.getTracks().forEach((t) => t.stop());
  }
}
