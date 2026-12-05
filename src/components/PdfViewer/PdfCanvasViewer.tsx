import {useCallback, useEffect, useRef, useState} from 'react';
import type {FormEvent, ReactNode, TouchEvent} from 'react';
import useBaseUrl from '@docusaurus/useBaseUrl';
import type {
  OnProgressParameters,
  PDFDocumentProxy,
  RenderTask,
} from 'pdfjs-dist/types/src/display/api';
import type {TextLayer} from 'pdfjs-dist/types/src/display/text_layer';

import styles from './styles.module.css';

type PdfCanvasViewerProps = {
  pdfUrl: string;
  storageKey: string;
  title: string;
  defaultPage?: number;
};

type ZoomMode = 'fit-width' | 'custom';

type RawOutlineItem = {
  title: string;
  dest: string | unknown[] | null;
  items: RawOutlineItem[];
};

type OutlineNode = {
  title: string;
  page: number | null;
  items: OutlineNode[];
};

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

async function resolveDestPage(
  doc: PDFDocumentProxy,
  dest: string | unknown[] | null,
): Promise<number | null> {
  if (!dest) {
    return null;
  }
  const resolved = typeof dest === 'string' ? await doc.getDestination(dest) : dest;
  if (!Array.isArray(resolved) || resolved.length === 0) {
    return null;
  }
  const ref = resolved[0];
  if (typeof ref === 'number') {
    return ref + 1;
  }
  if (ref && typeof ref === 'object') {
    const pageIndex = await doc.getPageIndex(ref as Parameters<PDFDocumentProxy['getPageIndex']>[0]);
    return pageIndex + 1;
  }
  return null;
}

async function buildOutlineTree(
  doc: PDFDocumentProxy,
  items: RawOutlineItem[],
): Promise<OutlineNode[]> {
  const nodes: OutlineNode[] = [];
  for (const item of items) {
    let page: number | null = null;
    try {
      page = await resolveDestPage(doc, item.dest);
    } catch {
      page = null;
    }
    const children =
      item.items && item.items.length > 0 ? await buildOutlineTree(doc, item.items) : [];
    nodes.push({
      title: item.title || '未命名章节',
      page,
      items: children,
    });
  }
  return nodes;
}

function OutlineList({
  nodes,
  currentPage,
  onSelectPage,
  depth = 0,
}: {
  nodes: OutlineNode[];
  currentPage: number;
  onSelectPage: (page: number) => void;
  depth?: number;
}): ReactNode {
  return (
    <ul className={styles.outlineList}>
      {nodes.map((node, idx) => {
        const isActive = node.page !== null && node.page === currentPage;
        return (
          <li key={`${depth}-${idx}-${node.title}`}>
            <button
              type="button"
              className={`${styles.outlineItem} ${
                isActive ? styles.outlineItemActive : ''
              }`}
              style={{paddingLeft: `${0.75 + depth * 0.85}rem`}}
              disabled={node.page === null}
              onClick={() => {
                if (node.page !== null) {
                  onSelectPage(node.page);
                }
              }}
              title={node.title}>
              <span className={styles.outlineTitle}>{node.title}</span>
              {node.page !== null && (
                <span className={styles.outlinePage}>{node.page}</span>
              )}
            </button>
            {node.items.length > 0 && (
              <OutlineList
                nodes={node.items}
                currentPage={currentPage}
                onSelectPage={onSelectPage}
                depth={depth + 1}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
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
  const textLayerRef = useRef<HTMLDivElement | null>(null);
  const pdfjsRef = useRef<typeof import('pdfjs-dist') | null>(null);
  const pdfDocRef = useRef<PDFDocumentProxy | null>(null);
  const renderTaskRef = useRef<RenderTask | null>(null);
  const textTaskRef = useRef<TextLayer | null>(null);
  const touchStartRef = useRef<{x: number; y: number} | null>(null);

  const [numPages, setNumPages] = useState(0);
  const [outlines, setOutlines] = useState<OutlineNode[]>([]);
  const [showOutline, setShowOutline] = useState(false);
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

  // Track stage container width so fit-width stays accurate on resize, outline toggle, and fullscreen.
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
  }, [isFullscreen, showOutline]);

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

  // Load PDF document and outline tree via pdfjs-dist on the client only.
  useEffect(() => {
    let cancelled = false;
    let loadingTask: ReturnType<typeof import('pdfjs-dist')['getDocument']> | null =
      null;

    async function loadDocument() {
      setLoading(true);
      setErrorMsg(null);
      setOutlines([]);
      setProgress({loaded: 0, total: 0});

      try {
        const pdfjs = await import('pdfjs-dist');
        if (cancelled) {
          return;
        }
        pdfjsRef.current = pdfjs;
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

        // Parse document outline in background without blocking first page render.
        void doc
          .getOutline()
          .then(async (rawOutline) => {
            if (cancelled || !rawOutline || rawOutline.length === 0) {
              return;
            }
            const tree = await buildOutlineTree(doc, rawOutline as RawOutlineItem[]);
            if (!cancelled) {
              setOutlines(tree);
            }
          })
          .catch(() => {
            // Outline is optional; ignore parse failures.
          });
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
      if (textTaskRef.current) {
        textTaskRef.current.cancel();
        textTaskRef.current = null;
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

  // Render active page canvas + selectable TextLayer, then preload next page.
  useEffect(() => {
    const doc = pdfDocRef.current;
    const canvas = canvasRef.current;
    const textLayerEl = textLayerRef.current;
    const pdfjs = pdfjsRef.current;
    if (!doc || !canvas || !textLayerEl || !pdfjs || loading || numPages === 0) {
      return;
    }
    if (zoomMode === 'fit-width' && stageWidth <= 0) {
      return;
    }

    let cancelled = false;

    async function renderPage() {
      if (!doc || !canvas || !textLayerEl || !pdfjs) {
        return;
      }
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
        renderTaskRef.current = null;
      }
      if (textTaskRef.current) {
        textTaskRef.current.cancel();
        textTaskRef.current = null;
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
        const widthPx = Math.floor(viewport.width);
        const heightPx = Math.floor(viewport.height);

        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${widthPx}px`;
        canvas.style.height = `${heightPx}px`;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          return;
        }

        const task = page.render({
          canvas,
          canvasContext: ctx,
          viewport,
          transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined,
        });
        renderTaskRef.current = task;
        await task.promise;

        if (cancelled) {
          return;
        }

        // Render selectable text overlay aligned with canvas viewport.
        textLayerEl.innerHTML = '';
        textLayerEl.style.width = `${widthPx}px`;
        textLayerEl.style.height = `${heightPx}px`;
        textLayerEl.style.setProperty('--total-scale-factor', String(targetScale));

        const textLayer = new pdfjs.TextLayer({
          textContentSource: page.streamTextContent(),
          container: textLayerEl,
          viewport,
        });
        textTaskRef.current = textLayer;
        await textLayer.render();

        if (!cancelled) {
          savePage(storageKey, currentPage);
          if (stageRef.current) {
            stageRef.current.scrollTop = 0;
          }
          // Preload next page quietly so page flipping feels instant.
          if (currentPage < numPages) {
            void doc.getPage(currentPage + 1).catch(() => {});
          }
        }
      } catch (err) {
        const isCancelled =
          err instanceof Error &&
          (err.name === 'RenderingCancelledException' || err.name === 'AbortException');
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
      if (textTaskRef.current) {
        textTaskRef.current.cancel();
        textTaskRef.current = null;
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

  // Keyboard shortcuts: Left/Right arrows to flip pages in fullscreen, Escape to exit.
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

  const handleTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    if (event.touches.length !== 1) {
      touchStartRef.current = null;
      return;
    }
    const touch = event.touches[0];
    touchStartRef.current = {x: touch.clientX, y: touch.clientY};
  };

  const handleTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    if (!touchStartRef.current || event.changedTouches.length !== 1) {
      return;
    }
    const selection = window.getSelection()?.toString();
    if (selection && selection.length > 0) {
      touchStartRef.current = null;
      return;
    }
    const touch = event.changedTouches[0];
    const dx = touch.clientX - touchStartRef.current.x;
    const dy = touch.clientY - touchStartRef.current.y;
    touchStartRef.current = null;

    if (Math.abs(dx) >= 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      if (dx < 0) {
        goToPage(currentPage + 1);
      } else {
        goToPage(currentPage - 1);
      }
    }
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
          {outlines.length > 0 && (
            <button
              type="button"
              className={`${styles.toolButton} ${
                showOutline ? styles.toolButtonActive : ''
              }`}
              onClick={() => setShowOutline((prev) => !prev)}
              title="展开或收起书签目录">
              目录 ({outlines.length})
            </button>
          )}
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

      <div className={styles.workspace}>
        {showOutline && outlines.length > 0 && (
          <aside className={styles.outlineDrawer} aria-label="PDF 书签目录">
            <div className={styles.outlineHeader}>
              <span>书签目录</span>
              <button
                type="button"
                className={styles.outlineClose}
                onClick={() => setShowOutline(false)}
                aria-label="关闭目录">
                ✕
              </button>
            </div>
            <div className={styles.outlineScroll}>
              <OutlineList
                nodes={outlines}
                currentPage={currentPage}
                onSelectPage={(page) => {
                  goToPage(page);
                  if (window.innerWidth <= 768) {
                    setShowOutline(false);
                  }
                }}
              />
            </div>
          </aside>
        )}

        <div
          ref={stageRef}
          className={styles.canvasStage}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}>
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
              <div ref={textLayerRef} className={styles.textLayer} />
              {rendering && <div className={styles.renderingBadge}>渲染中...</div>}
            </div>
          )}
        </div>
      </div>

      {!loading && !errorMsg && numPages > 0 && (
        <div className={styles.footerBar}>
          <span>
            第 {currentPage} / {numPages} 页（支持划词复制与进度记忆）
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
