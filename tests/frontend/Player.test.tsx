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

  it('captures clean frame via backend on "Сделать скриншот кадра" in HTML5 and iframe modes without getDisplayMedia or fullscreen', async () => {
    const user = userEvent.setup();
    const onCaptureCleanFrame = vi.fn();

    const { container, rerender } = render(
      <FrameSelector
        {...baseProps}
        onCaptureCleanFrame={onCaptureCleanFrame}
      />
    );

    await user.click(screen.getByRole('button', { name: /HTML5-плеер/i }));
    const video = container.querySelector('#vt-html5-video') as HTMLVideoElement;
    vi.spyOn(video, 'currentTime', 'get').mockReturnValue(33.2);
    const pauseSpy = vi.spyOn(video, 'pause').mockImplementation(() => {});

    await user.click(screen.getByRole('button', { name: /Сделать скриншот кадра/i }));
    expect(pauseSpy).toHaveBeenCalled();
    expect(onCaptureCleanFrame).toHaveBeenCalledWith(33.2);

    // In iframe-only mode, "Сделать скриншот кадра" uses backend capture with manual timecode
    rerender(
      <FrameSelector
        {...baseProps}
        videoUrl={undefined}
        youtubeVideoId="dQw4w9WgXcQ"
        urlTimestampSeconds={125}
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

  it('preserves urlTimestampSeconds in HTML5 player and ignores early 0:00 timeUpdate before seek completes', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <FrameSelector
        {...baseProps}
        urlTimestampSeconds={75}
      />
    );

    await user.click(screen.getByRole('button', { name: /HTML5-плеер/i }));
    const video = container.querySelector('#vt-html5-video') as HTMLVideoElement;
    expect(video).toBeInTheDocument();

    let currentTimeVal = 0;
    Object.defineProperty(video, 'readyState', { value: 3, configurable: true });
    Object.defineProperty(video, 'duration', { value: 300, configurable: true });
    Object.defineProperty(video, 'currentTime', {
      get: () => currentTimeVal,
      set: (val: number) => {
        currentTimeVal = val;
      },
      configurable: true,
    });

    // Early timeUpdate at 0 before seek completes should not wipe the target timestamp
    fireEvent.timeUpdate(video);
    const timeInput = container.querySelector('#input-capture-timecode') as HTMLInputElement;
    expect(timeInput.value).toBe('1:15');
    expect(currentTimeVal).toBe(75);
  });

  it('shows copyable diagnostic fallback logs when HTML5 player crashes and falls back to YouTube', async () => {
    const user = userEvent.setup();
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container } = render(
      <FrameSelector
        {...baseProps}
        urlTimestampSeconds={42}
      />
    );

    await user.click(screen.getByRole('button', { name: /HTML5-плеер/i }));
    const video = container.querySelector('#vt-html5-video') as HTMLVideoElement;
    Object.defineProperty(video, 'error', {
      value: { code: 4, message: 'Format error' },
      configurable: true,
    });

    fireEvent.error(video);

    // Falls back to YouTube iframe and displays diagnostic log box with copy button
    expect(container.querySelector('#vt-yt-iframe')).toBeInTheDocument();
    const logBox = container.querySelector('#html5-fallback-log-box');
    expect(logBox).toBeInTheDocument();
    expect(logBox?.textContent).toContain('MEDIA_ERR_SRC_NOT_SUPPORTED (4)');
    expect(logBox?.textContent).toContain('42s');
    expect(container.querySelector('#btn-copy-player-log')).toBeInTheDocument();
    expect(warnSpy).toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  it('resets player and invokes onResetPlayer when clicking "Сбросить плеер" in Section 1', async () => {
    const user = userEvent.setup();
    const onResetPlayer = vi.fn();
    const { container } = render(
      <FrameSelector
        {...baseProps}
        urlTimestampSeconds={30}
        onResetPlayer={onResetPlayer}
      />
    );

    const resetBtn = container.querySelector('#btn-reset-player') as HTMLButtonElement;
    expect(resetBtn).toBeInTheDocument();
    await user.click(resetBtn);
    expect(onResetPlayer).toHaveBeenCalledTimes(1);
  });
});
