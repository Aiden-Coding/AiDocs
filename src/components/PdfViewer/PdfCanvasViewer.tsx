import {useCallback, useEffect, useRef, useState} from 'react';
import type {FormEvent, ReactNode} from 'react';
import useBaseUrl from '@docusaurus/useBaseUrl';
import type {
  OnProgressParameters,
  PDFDocumentProxy,
  RenderTask,
} from 'pdfjs-dist/types/src/display/api';

import styles from './styles.module.css';

type PdfCanvasViewerProps = {
  pdfUrl: string;
  storageKey: string;
  title: string;
  defaultPage?: number;
};

type ZoomMode = 'fit-width' | 'custom';

const MIN_SCALE = 0.5;
const MAX_SCALE = 3.0;
const SCALE_STEP = 0.2;

function formatBytes(bytes: number): string {
  if (bytes <= 0) {
    return '0 B';
  }
  const units = ['B', 'KB', 'MB', 'GB'];
  const exp = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** exp;
  return `${value.toFixed(exp >= 2 ? 1 : 0)} ${units[exp]}`;
}

function readSavedPage(storageKey: string, fallbackPage: number): number {
  try {
    const raw = window.localStorage.getItem(storageKey);
    const parsed = raw ? Number.parseInt(raw, 10) : NaN;
    return Number.isFinite(parsed) && parsed >= 1 ? parsed : fallbackPage;
  } catch {
    return fallbackPage;
  }
}

function savePage(storageKey: string, page: number): void {
  try {
    window.localStorage.setItem(storageKey, String(page));
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
}

export default function PdfCanvasViewer({
  pdfUrl,
  storageKey,
  title,
  defaultPage = 1,
}: PdfCanvasViewerProps): ReactNode {
  const workerUrl = useBaseUrl('/pdfjs/pdf.worker.min.mjs');
  const cMapUrl = useBaseUrl('/pdfjs/cmaps/');

  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pdfDocRef = useRef<PDFDocumentProxy | null>(null);
  const renderTaskRef = useRef<RenderTask | null>(null);

  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(() =>
    readSavedPage(storageKey, defaultPage),
  );
  const [pageInput, setPageInput] = useState(() =>
    String(readSavedPage(storageKey, defaultPage)),
  );
  const [zoomMode, setZoomMode] = useState<ZoomMode>('fit-width');
  const [customScale, setCustomScale] = useState(1.2);
  const [effectiveScale, setEffectiveScale] = useState(1.0);
  const [stageWidth, setStageWidth] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isInverted, setIsInverted] = useState(false);

  const [loading, setLoading] = useState(true);
  const [rendering, setRendering] = useState(false);
  const [progress, setProgress] = useState<{loaded: number; total: number}>({
    loaded: 0,
    total: 0,
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  // Track stage container width so fit-width stays accurate on resize and fullscreen toggle.
  useEffect(() => {
    const el = stageRef.current;
    if (!el) {
      return;
    }

    const updateWidth = () => {
      setStageWidth(el.clientWidth);
    };
    updateWidth();

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', updateWidth);
      return () => window.removeEventListener('resize', updateWidth);
    }

    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, [isFullscreen]);

  // Lock body scroll while fullscreen overlay is active.
  useEffect(() => {
    if (!isFullscreen) {
      return;
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isFullscreen]);

  // Load PDF document via pdfjs-dist on the client only.
  useEffect(() => {
    let cancelled = false;
    let loadingTask: ReturnType<typeof import('pdfjs-dist')['getDocument']> | null =
      null;

    async function loadDocument() {
      setLoading(true);
      setErrorMsg(null);
      setProgress({loaded: 0, total: 0});

      try {
        const pdfjs = await import('pdfjs-dist');
        if (cancelled) {
          return;
        }

        pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

        loadingTask = pdfjs.getDocument({
          url: pdfUrl,
          cMapUrl,
          cMapPacked: true,
        });

        loadingTask.onProgress = (data: OnProgressParameters) => {
          if (!cancelled) {
            setProgress({loaded: data.loaded, total: data.total || 0});
          }
        };

        const doc = await loadingTask.promise;
        if (cancelled) {
          await doc.cleanup();
          return;
        }

        pdfDocRef.current = doc;
        setNumPages(doc.numPages);
        setCurrentPage((prev) => {
          const clamped = Math.min(Math.max(1, prev), doc.numPages);
          setPageInput(String(clamped));
          return clamped;
        });
        setLoading(false);
      } catch (err) {
        if (cancelled) {
          return;
        }
        const message =
          err instanceof Error ? err.message : 'PDF 加载失败，请尝试下载后查看。';
        setErrorMsg(message);
        setLoading(false);
      }
    }

    void loadDocument();

    return () => {
      cancelled = true;
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
        renderTaskRef.current = null;
      }
      if (loadingTask) {
        void loadingTask.destroy();
      }
      if (pdfDocRef.current) {
        void pdfDocRef.current.cleanup();
        pdfDocRef.current = null;
      }
    };
  }, [pdfUrl, workerUrl, cMapUrl, reloadNonce]);

  // Render the active page onto the canvas.
  useEffect(() => {
    const doc = pdfDocRef.current;
    const canvas = canvasRef.current;
    if (!doc || !canvas || loading || numPages === 0) {
      return;
    }
    if (zoomMode === 'fit-width' && stageWidth <= 0) {
      return;
    }

    let cancelled = false;

    async function renderPage() {
      if (!doc || !canvas) {
        return;
      }
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
        renderTaskRef.current = null;
      }

      setRendering(true);
      try {
        const page = await doc.getPage(currentPage);
        if (cancelled) {
          return;
        }

        const baseViewport = page.getViewport({scale: 1});
        const horizontalPadding = window.innerWidth <= 576 ? 16 : 32;
        const availableWidth = Math.max(240, stageWidth - horizontalPadding);
        const targetScale =
          zoomMode === 'fit-width'
            ? Math.min(MAX_SCALE, Math.max(MIN_SCALE, availableWidth / baseViewport.width))
            : customScale;

        setEffectiveScale(targetScale);

        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
        const viewport = page.getViewport({scale: targetScale});
        const outputScale = dpr;

        canvas.width = Math.floor(viewport.width * outputScale);
        canvas.height = Math.floor(viewport.height * outputScale);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          return;
        }

        const task = page.render({
          canvas,
          canvasContext: ctx,
          viewport,
          transform:
            outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : undefined,
        });
        renderTaskRef.current = task;
        await task.promise;

        if (!cancelled) {
          savePage(storageKey, currentPage);
          if (stageRef.current) {
            stageRef.current.scrollTop = 0;
          }
        }
      } catch (err) {
        const isCancelled =
          err instanceof Error && err.name === 'RenderingCancelledException';
        if (!cancelled && !isCancelled) {
          setErrorMsg(
            err instanceof Error ? err.message : '当前页面渲染失败，请尝试翻页或下载。',
          );
        }
      } finally {
        if (!cancelled) {
          setRendering(false);
        }
      }
    }

    void renderPage();

    return () => {
      cancelled = true;
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
        renderTaskRef.current = null;
      }
    };
  }, [currentPage, numPages, loading, zoomMode, customScale, stageWidth, storageKey]);

  const goToPage = useCallback(
    (target: number) => {
      if (numPages <= 0) {
        return;
      }
      const clamped = Math.min(Math.max(1, target), numPages);
      setCurrentPage(clamped);
      setPageInput(String(clamped));
    },
    [numPages],
  );

  // Keyboard shortcuts: Left/Right arrows to flip pages, Escape to exit fullscreen.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false);
        return;
      }
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      if (!isFullscreen) {
        return;
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        goToPage(currentPage - 1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        goToPage(currentPage + 1);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFullscreen, currentPage, goToPage]);

  const handlePageSubmit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = Number.parseInt(pageInput, 10);
    if (Number.isFinite(parsed)) {
      goToPage(parsed);
    } else {
      setPageInput(String(currentPage));
    }
  };

  const adjustZoom = (delta: number) => {
    const base = zoomMode === 'fit-width' ? effectiveScale : customScale;
    const next = Math.min(MAX_SCALE, Math.max(MIN_SCALE, +(base + delta).toFixed(2)));
    setZoomMode('custom');
    setCustomScale(next);
  };

  const percent =
    progress.total > 0
      ? Math.min(100, Math.round((progress.loaded / progress.total) * 100))
      : null;

  return (
    <div
      className={`${styles.viewerShell} ${
        isFullscreen ? styles.fullscreen : ''
      }`}>
      <div className={styles.toolbar} role="toolbar" aria-label={`${title} 阅读控制栏`}>
        <div className={styles.toolbarGroup}>
          <button
            type="button"
            className={styles.toolButton}
            onClick={() => goToPage(currentPage - 1)}
            disabled={loading || currentPage <= 1}
            title="上一页">
            上一页
          </button>

          <form className={styles.pageForm} onSubmit={handlePageSubmit}>
            <input
              type="text"
              inputMode="numeric"
              aria-label="当前页码"
              className={styles.pageInput}
              value={pageInput}
              onChange={(e) => setPageInput(e.target.value)}
              onBlur={() => {
                const parsed = Number.parseInt(pageInput, 10);
                if (Number.isFinite(parsed)) {
                  goToPage(parsed);
                } else {
                  setPageInput(String(currentPage));
                }
              }}
              disabled={loading || numPages === 0}
            />
            <span className={styles.pageTotal}>
              / {numPages > 0 ? numPages : '--'}
            </span>
          </form>

          <button
            type="button"
            className={styles.toolButton}
            onClick={() => goToPage(currentPage + 1)}
            disabled={loading || numPages === 0 || currentPage >= numPages}
            title="下一页">
            下一页
          </button>
        </div>

        <div className={styles.toolbarGroup}>
          <button
            type="button"
            className={styles.toolButton}
            onClick={() => adjustZoom(-SCALE_STEP)}
            disabled={loading}
            title="缩小">
            −
          </button>
          <button
            type="button"
            className={`${styles.toolButton} ${
              zoomMode === 'fit-width' ? styles.toolButtonActive : ''
            }`}
            onClick={() => setZoomMode('fit-width')}
            disabled={loading}
            title="适合当前容器宽度">
            {zoomMode === 'fit-width'
              ? `适合宽度 (${Math.round(effectiveScale * 100)}%)`
              : `${Math.round(customScale * 100)}%`}
          </button>
          <button
            type="button"
            className={styles.toolButton}
            onClick={() => adjustZoom(SCALE_STEP)}
            disabled={loading}
            title="放大">
            +
          </button>
        </div>

        <div className={styles.toolbarGroup}>
          <button
            type="button"
            className={`${styles.toolButton} ${
              isInverted ? styles.toolButtonActive : ''
            }`}
            onClick={() => setIsInverted((prev) => !prev)}
            title="切换深色护眼反色">
            {isInverted ? '还原色彩' : '护眼反色'}
          </button>
          <button
            type="button"
            className={`${styles.toolButton} ${styles.primaryToolButton}`}
            onClick={() => setIsFullscreen((prev) => !prev)}
            title={isFullscreen ? '退出全屏 (Esc)' : '全屏沉浸阅读'}>
            {isFullscreen ? '退出全屏' : '全屏阅读'}
          </button>
        </div>
      </div>

      <div ref={stageRef} className={styles.canvasStage}>
        {loading && (
          <div className={styles.statusPanel}>
            <div className={styles.statusTitle}>正在加载 PDF：{title}</div>
            <div className={styles.progressTrack} aria-hidden="true">
              <div
                className={styles.progressFill}
                style={{width: `${percent ?? 15}%`}}
              />
            </div>
            <div className={styles.statusMeta}>
              {progress.total > 0
                ? `已加载 ${formatBytes(progress.loaded)} / ${formatBytes(
                    progress.total,
                  )} (${percent}%)`
                : `已加载 ${formatBytes(progress.loaded)}...`}
            </div>
          </div>
        )}

        {errorMsg && !loading && (
          <div className={styles.statusPanel}>
            <div className={styles.errorTitle}>PDF 在线渲染失败</div>
            <div className={styles.statusMeta}>{errorMsg}</div>
            <div className={styles.errorActions}>
              <button
                type="button"
                className="button button--primary button--sm"
                onClick={() => setReloadNonce((n) => n + 1)}>
                重新加载
              </button>
              <a
                className="button button--secondary button--sm"
                href={pdfUrl}
                target="_blank"
                rel="noopener noreferrer">
                新标签页打开
              </a>
            </div>
          </div>
        )}

        {!loading && !errorMsg && (
          <div className={styles.canvasWrapper}>
            <canvas
              ref={canvasRef}
              className={`${styles.canvas} ${
                isInverted ? styles.canvasInverted : ''
              }`}
            />
            {rendering && <div className={styles.renderingBadge}>渲染中...</div>}
          </div>
        )}
      </div>

      {!loading && !errorMsg && numPages > 0 && (
        <div className={styles.footerBar}>
          <span>
            第 {currentPage} / {numPages} 页（已自动记住阅读进度）
          </span>
          <div className={styles.footerQuickNav}>
            <button
              type="button"
              className={styles.toolButton}
              onClick={() => goToPage(currentPage - 1)}
              disabled={currentPage <= 1}>
              ← 上一页
            </button>
            <button
              type="button"
              className={styles.toolButton}
              onClick={() => goToPage(currentPage + 1)}
              disabled={currentPage >= numPages}>
              下一页 →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
