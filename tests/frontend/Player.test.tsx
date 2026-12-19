import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FrameSelector } from '../../src/components/FrameSelector';

describe('Video Player & Frame Capture Comprehensive Suite (FrameSelector)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const baseProps = {
    frames: [],
    selectedFrameUrls: [],
    videoUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    youtubeVideoId: 'dQw4w9WgXcQ',
    isUploading: false,
    isCapturing: false,
    isGeneratingDesc: false,
    onToggleSelectFrame: vi.fn(),
    onRemoveFrame: vi.fn(),
    onUploadFiles: vi.fn(),
    onCaptureCleanFrame: vi.fn(),
    onCaptureCanvasFrame: vi.fn().mockResolvedValue(undefined),
    onCaptureError: vi.fn(),
    onGenerateDescription: vi.fn(),
  };

  it('opens YouTube Player by default when youtubeVideoId is provided', () => {
    const { container } = render(<FrameSelector {...baseProps} />);
    expect(container.querySelector('#vt-yt-iframe')).toBeInTheDocument();
    expect(container.querySelector('#vt-html5-video')).not.toBeInTheDocument();
  });

  it('shows loading overlay initially and clears it on loadeddata / canplay / playing', async () => {
    const user = userEvent.setup();
    const { container } = render(<FrameSelector {...baseProps} />);
    await user.click(screen.getByRole('button', { name: /HTML5-плеер/i }));
    expect(container.querySelector('#html5-loading-overlay')).toBeInTheDocument();

    const video = container.querySelector('#vt-html5-video') as HTMLVideoElement;
    fireEvent.loadedData(video);
    expect(container.querySelector('#html5-loading-overlay')).not.toBeInTheDocument();

    fireEvent.loadStart(video);
    expect(container.querySelector('#html5-loading-overlay')).toBeInTheDocument();

    fireEvent.canPlay(video);
    expect(container.querySelector('#html5-loading-overlay')).not.toBeInTheDocument();
  });

  it('allows skipping HTML5 loading immediately via "Открыть встроенный плеер сейчас"', async () => {
    const user = userEvent.setup();
    const { container } = render(<FrameSelector {...baseProps} />);
    await user.click(screen.getByRole('button', { name: /HTML5-плеер/i }));
    expect(container.querySelector('#html5-loading-overlay')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Открыть встроенный плеер сейчас/i }));
    expect(container.querySelector('#vt-yt-iframe')).toBeInTheDocument();
    expect(container.querySelector('#vt-html5-video')).not.toBeInTheDocument();
  });

  it('auto-falls back to YouTube iframe after 3.5s if HTML5 video stream stalls', () => {
    vi.useFakeTimers();
    const { container } = render(<FrameSelector {...baseProps} />);
    fireEvent.click(screen.getByRole('button', { name: /HTML5-плеер/i }));
    expect(container.querySelector('#html5-loading-overlay')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(3500);
    });

    expect(container.querySelector('#vt-yt-iframe')).toBeInTheDocument();
    expect(
      screen.getByText(/HTML5-поток не ответил за 3\.5 сек/i)
    ).toBeInTheDocument();
  });

  it('falls back to YouTube iframe on video error and switches back with cache-buster', async () => {
    const user = userEvent.setup();
    const { container } = render(<FrameSelector {...baseProps} />);
    await user.click(screen.getByRole('button', { name: /HTML5-плеер/i }));
    const video = container.querySelector('#vt-html5-video') as HTMLVideoElement;

    fireEvent.error(video);
    expect(container.querySelector('#vt-yt-iframe')).toBeInTheDocument();
    expect(screen.getByText(/HTML5-поток недоступен/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /HTML5-плеер/i }));
    const retriedVideo = container.querySelector('#vt-html5-video') as HTMLVideoElement;
    expect(retriedVideo).toBeInTheDocument();
    expect(retriedVideo.getAttribute('src')).toContain('&r=2');
  });

  it('syncs urlTimestampSeconds on loadedmetadata, renders scrubber, and seeks with buttons and scrubber', async () => {
    const user = userEvent.setup();
    const { container } = render(<FrameSelector {...baseProps} urlTimestampSeconds={75} />);
    await user.click(screen.getByRole('button', { name: /HTML5-плеер/i }));
    const video = container.querySelector('#vt-html5-video') as HTMLVideoElement;

    let current = 0;
    Object.defineProperty(video, 'duration', { value: 180, configurable: true });
    Object.defineProperty(video, 'currentTime', {
      get: () => current,
      set: (v: number) => {
        current = v;
      },
      configurable: true,
    });

    fireEvent.loadedMetadata(video);
    expect(current).toBe(75);
    expect(screen.getByText(/Пауза: 1:15 \/ 3:00/i)).toBeInTheDocument();

    const scrubber = container.querySelector('#vt-html5-scrubber') as HTMLInputElement;
    expect(scrubber).toBeInTheDocument();
    fireEvent.change(scrubber, { target: { value: '90' } });
    expect(current).toBe(90);

    await user.click(screen.getByRole('button', { name: /\+5с/i }));
    expect(current).toBe(95);

    await user.click(screen.getByRole('button', { name: /-5с/i }));
    expect(current).toBe(90);

    await user.click(screen.getByRole('button', { name: /\+1с/i }));
    expect(current).toBe(91);

    await user.click(screen.getByRole('button', { name: /-1с/i }));
    expect(current).toBe(90);
  });

  it('toggles play/pause on HTML5 video and triggers fullscreen', async () => {
    const user = userEvent.setup();
    const { container } = render(<FrameSelector {...baseProps} />);
    await user.click(screen.getByRole('button', { name: /HTML5-плеер/i }));
    const video = container.querySelector('#vt-html5-video') as HTMLVideoElement;

    const playSpy = vi.spyOn(video, 'play').mockResolvedValue(undefined);
    const pauseSpy = vi.spyOn(video, 'pause').mockImplementation(() => {});
    const fsSpy = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(video, 'requestFullscreen', { value: fsSpy, configurable: true });
    Object.defineProperty(video, 'paused', { value: true, configurable: true });

    await user.click(screen.getByRole('button', { name: /Плей \/ Пауза/i }));
    expect(playSpy).toHaveBeenCalled();

    Object.defineProperty(video, 'paused', { value: false, configurable: true });
    await user.click(screen.getByRole('button', { name: /Пауза/i }));
    expect(pauseSpy).toHaveBeenCalled();

    await user.click(container.querySelector('#btn-video-fullscreen') as HTMLButtonElement);
    expect(fsSpy).toHaveBeenCalled();
  });

  it('sends direct postMessage commands when YT.Player is not yet attached in iframe mode', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <FrameSelector
        {...baseProps}
        videoUrl={undefined}
        youtubeVideoId="dQw4w9WgXcQ"
        urlTimestampSeconds={20}
      />
    );

    const iframe = container.querySelector('#vt-yt-iframe') as HTMLIFrameElement;
    const postMsgSpy = vi.fn();
    Object.defineProperty(iframe, 'contentWindow', {
      value: { postMessage: postMsgSpy },
      configurable: true,
    });

    await user.click(screen.getByRole('button', { name: /\+5с/i }));
    expect(postMsgSpy).toHaveBeenCalledWith(
      JSON.stringify({ event: 'command', func: 'seekTo', args: [25, true] }),
      '*'
    );

    await user.click(screen.getByRole('button', { name: /Плей \/ Пауза/i }));
    expect(postMsgSpy).toHaveBeenCalledWith(
      JSON.stringify({ event: 'command', func: 'playVideo', args: [] }),
      '*'
    );
  });

  it('captures clean frame via Canvas on "Сделать скриншот кадра" when HTML5 video is ready, and via server in iframe mode', async () => {
    const user = userEvent.setup();
    const drawImageMock = vi.fn();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage: drawImageMock,
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(
      'data:image/jpeg;base64,Y2xlYW4='
    );

    const onCaptureCanvasFrame = vi.fn().mockResolvedValue(undefined);
    const onCaptureCleanFrame = vi.fn();

    const { container, rerender } = render(
      <FrameSelector
        {...baseProps}
        onCaptureCanvasFrame={onCaptureCanvasFrame}
        onCaptureCleanFrame={onCaptureCleanFrame}
      />
    );

    await user.click(screen.getByRole('button', { name: /HTML5-плеер/i }));
    const video = container.querySelector('#vt-html5-video') as HTMLVideoElement;
    vi.spyOn(video, 'readyState', 'get').mockReturnValue(4);
    vi.spyOn(video, 'videoWidth', 'get').mockReturnValue(1280);
    vi.spyOn(video, 'videoHeight', 'get').mockReturnValue(720);
    vi.spyOn(video, 'currentTime', 'get').mockReturnValue(33.2);
    vi.spyOn(video, 'pause').mockImplementation(() => {});

    await user.click(screen.getByRole('button', { name: /Сделать скриншот кадра/i }));
    await waitFor(() => {
      expect(onCaptureCanvasFrame).toHaveBeenCalledWith(
        'data:image/jpeg;base64,Y2xlYW4=',
        33.2
      );
    });

    // In iframe-only mode, "Сделать скриншот кадра" uses server capture with manual timecode
    rerender(
      <FrameSelector
        {...baseProps}
        videoUrl={undefined}
        youtubeVideoId="dQw4w9WgXcQ"
        urlTimestampSeconds={125}
        onCaptureCanvasFrame={onCaptureCanvasFrame}
        onCaptureCleanFrame={onCaptureCleanFrame}
      />
    );
    const timeInput = container.querySelector('#input-capture-timecode') as HTMLInputElement;
    expect(timeInput.value).toBe('2:05');
    await user.clear(timeInput);
    await user.type(timeInput, '1:02:03');
    await user.click(screen.getByRole('button', { name: /Сделать скриншот кадра/i }));
    expect(onCaptureCleanFrame).toHaveBeenCalledWith(3723);
  });

  it('resets fallback state and mounts fresh YouTube player when videoUrl changes', async () => {
    const user = userEvent.setup();
    const { container, rerender } = render(<FrameSelector {...baseProps} />);

    expect(container.querySelector('#vt-yt-iframe')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /HTML5-плеер/i }));
    expect(container.querySelector('#vt-html5-video')).toBeInTheDocument();

    rerender(
      <FrameSelector
        {...baseProps}
        videoUrl="https://www.youtube.com/watch?v=9bZkp7q19f0"
        youtubeVideoId="9bZkp7q19f0"
      />
    );

    expect(container.querySelector('#vt-yt-iframe')).toBeInTheDocument();
    expect(container.querySelector('#vt-html5-video')).not.toBeInTheDocument();
  });

  it('opens fullscreen before capturing screenshot and exits fullscreen afterwards', async () => {
    const user = userEvent.setup();
    const order: string[] = [];

    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage: vi.fn(() => order.push('capture')),
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(
      'data:image/jpeg;base64,ZnVsbHNjcmVlbg=='
    );

    const onCaptureCanvasFrame = vi.fn().mockResolvedValue(undefined);
    const { container } = render(
      <FrameSelector {...baseProps} onCaptureCanvasFrame={onCaptureCanvasFrame} />
    );

    await user.click(screen.getByRole('button', { name: /HTML5-плеер/i }));
    const videoEl = container.querySelector('#vt-html5-video') as HTMLVideoElement;
    const playerBox = videoEl.parentElement as HTMLElement;
    Object.defineProperty(videoEl, 'readyState', { value: 4, configurable: true });
    Object.defineProperty(videoEl, 'videoWidth', { value: 1280, configurable: true });
    Object.defineProperty(videoEl, 'videoHeight', { value: 720, configurable: true });
    Object.defineProperty(videoEl, 'currentTime', { value: 10, configurable: true });

    let fsEl: Element | null = null;
    Object.defineProperty(document, 'fullscreenElement', {
      get: () => fsEl,
      configurable: true,
    });
    playerBox.requestFullscreen = vi.fn(async () => {
      fsEl = playerBox;
      order.push('enterFullscreen');
    });
    document.exitFullscreen = vi.fn(async () => {
      fsEl = null;
      order.push('exitFullscreen');
    });

    await user.click(screen.getByRole('button', { name: /Скриншот на Canvas/i }));

    await waitFor(() => {
      expect(order).toEqual(['enterFullscreen', 'capture', 'exitFullscreen']);
      expect(onCaptureCanvasFrame).toHaveBeenCalledWith(
        'data:image/jpeg;base64,ZnVsbHNjcmVlbg==',
        10
      );
    });
  });
});
