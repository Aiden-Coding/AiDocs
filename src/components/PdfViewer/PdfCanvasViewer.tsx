import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import type {FormEvent, ReactNode, TouchEvent} from 'react';
import useBaseUrl from '@docusaurus/useBaseUrl';
import type {PDFDocumentProxy} from 'pdfjs-dist/types/src/display/api';

import {fetchPdfWithProgress} from './pdfCache';
import PdfPageView from './PdfPageView';
import styles from './styles.module.css';

type PdfCanvasViewerProps = {
  pdfUrl: string;
  storageKey: string;
  title: string;
  defaultPage?: number;
};

type ZoomMode = 'fit-width' | 'custom';
type ViewMode = 'single' | 'continuous' | 'dual';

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

type SearchHit = {
  page: number;
  snippet: string;
};

const MIN_SCALE = 0.4;
const MAX_SCALE = 3.0;
const SCALE_STEP = 0.2;
const SEARCH_BATCH_SIZE = 12;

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

function extractSnippet(text: string, query: string): string {
  const lowerText = text.toLowerCase();
  const idx = lowerText.indexOf(query.toLowerCase());
  if (idx < 0) {
    return '';
  }
  const start = Math.max(0, idx - 16);
  const end = Math.min(text.length, idx + query.length + 28);
  const prefix = start > 0 ? '…' : '';
  const suffix = end < text.length ? '…' : '';
  return `${prefix}${text.slice(start, end)}${suffix}`;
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
  const pdfjsRef = useRef<typeof import('pdfjs-dist') | null>(null);
  const pdfDocRef = useRef<PDFDocumentProxy | null>(null);
  const textCacheRef = useRef<Map<number, string>>(new Map());
  const searchCancelRef = useRef(false);
  const touchStartRef = useRef<{x: number; y: number} | null>(null);

  const [numPages, setNumPages] = useState(0);
  const [baseSize, setBaseSize] = useState<{width: number; height: number}>({
    width: 595,
    height: 842,
  });
  const [outlines, setOutlines] = useState<OutlineNode[]>([]);
  const [showOutline, setShowOutline] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchHit[]>([]);
  const [searchProgress, setSearchProgress] = useState<{
    scanning: boolean;
    scanned: number;
  }>({scanning: false, scanned: 0});

  const [currentPage, setCurrentPage] = useState(() =>
    readSavedPage(storageKey, defaultPage),
  );
  const [pageInput, setPageInput] = useState(() =>
    String(readSavedPage(storageKey, defaultPage)),
  );
  const [viewMode, setViewMode] = useState<ViewMode>('single');
  const [zoomMode, setZoomMode] = useState<ZoomMode>('fit-width');
  const [customScale, setCustomScale] = useState(1.2);
  const [stageWidth, setStageWidth] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isInverted, setIsInverted] = useState(false);
  const [fromCache, setFromCache] = useState(false);

  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState<{loaded: number; total: number}>({
    loaded: 0,
    total: 0,
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  // Track stage container width so fit-width stays accurate across layout changes.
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
  }, [isFullscreen, showOutline, showSearch, viewMode]);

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

  // Load PDF document (with IndexedDB cache) and outline tree on client.
  useEffect(() => {
    let cancelled = false;
    const abortController = new AbortController();
    let loadingTask: ReturnType<typeof import('pdfjs-dist')['getDocument']> | null =
      null;

    async function loadDocument() {
      setLoading(true);
      setErrorMsg(null);
      setOutlines([]);
      setFromCache(false);
      textCacheRef.current.clear();
      setProgress({loaded: 0, total: 0});

      try {
        const pdfjs = await import('pdfjs-dist');
        if (cancelled) {
          return;
        }
        pdfjsRef.current = pdfjs;
        pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

        let loadedBytes: Uint8Array | null = null;
        try {
          const startedAt = performance.now();
          loadedBytes = await fetchPdfWithProgress(
            pdfUrl,
            (loaded, total) => {
              if (!cancelled) {
                setProgress({loaded, total});
              }
            },
            abortController.signal,
          );
          if (!cancelled && performance.now() - startedAt < 400 && loadedBytes.byteLength > 1024 * 1024) {
            setFromCache(true);
          }
        } catch {
          loadedBytes = null;
        }

        if (cancelled) {
          return;
        }

        loadingTask = pdfjs.getDocument(
          loadedBytes
            ? {data: loadedBytes, cMapUrl, cMapPacked: true}
            : {url: pdfUrl, cMapUrl, cMapPacked: true},
        );

        if (!loadedBytes) {
          loadingTask.onProgress = (data: {loaded: number; total?: number}) => {
            if (!cancelled) {
              setProgress({loaded: data.loaded, total: data.total || 0});
            }
          };
        }

        const doc = await loadingTask.promise;
        if (cancelled) {
          await doc.cleanup();
          return;
        }

        const firstPage = await doc.getPage(1);
        const firstViewport = firstPage.getViewport({scale: 1});
        if (!cancelled) {
          setBaseSize({width: firstViewport.width, height: firstViewport.height});
        }

        pdfDocRef.current = doc;
        setNumPages(doc.numPages);
        setCurrentPage((prev) => {
          const clamped = Math.min(Math.max(1, prev), doc.numPages);
          setPageInput(String(clamped));
          return clamped;
        });
        setLoading(false);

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
          .catch(() => {});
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
      abortController.abort();
      searchCancelRef.current = true;
      if (loadingTask) {
        void loadingTask.destroy();
      }
      if (pdfDocRef.current) {
        void pdfDocRef.current.cleanup();
        pdfDocRef.current = null;
      }
    };
  }, [pdfUrl, workerUrl, cMapUrl, reloadNonce]);

  const effectiveScale = useMemo(() => {
    if (zoomMode === 'custom') {
      return customScale;
    }
    const padding = typeof window !== 'undefined' && window.innerWidth <= 576 ? 16 : 32;
    const rawWidth = Math.max(240, stageWidth - padding);
    const targetWidth = viewMode === 'dual' ? Math.max(200, (rawWidth - 16) / 2) : rawWidth;
    return Math.min(MAX_SCALE, Math.max(MIN_SCALE, targetWidth / baseSize.width));
  }, [zoomMode, customScale, stageWidth, viewMode, baseSize.width]);

  const scrollToPageInContinuous = useCallback((page: number) => {
    const stage = stageRef.current;
    if (!stage) {
      return;
    }
    const targetEl = stage.querySelector<HTMLElement>(`[data-page-number="${page}"]`);
    if (targetEl) {
      targetEl.scrollIntoView({block: 'start'});
    }
  }, []);

  const goToPage = useCallback(
    (target: number) => {
      if (numPages <= 0) {
        return;
      }
      const clamped = Math.min(Math.max(1, target), numPages);
      setCurrentPage(clamped);
      setPageInput(String(clamped));
      savePage(storageKey, clamped);

      if (viewMode === 'continuous') {
        scrollToPageInContinuous(clamped);
      } else if (stageRef.current) {
        stageRef.current.scrollTop = 0;
      }
    },
    [numPages, storageKey, viewMode, scrollToPageInContinuous],
  );

  // Preload next page quietly in single/dual modes.
  useEffect(() => {
    const doc = pdfDocRef.current;
    if (!doc || loading || viewMode === 'continuous') {
      return;
    }
    const nextPage = currentPage + (viewMode === 'dual' ? 2 : 1);
    if (nextPage <= numPages) {
      void doc.getPage(nextPage).catch(() => {});
    }
  }, [currentPage, numPages, loading, viewMode]);

  // Persist current page whenever it updates via continuous scrolling.
  const handleVisiblePage = useCallback(
    (page: number) => {
      setCurrentPage(page);
      setPageInput(String(page));
      savePage(storageKey, page);
    },
    [storageKey],
  );

  // Keyboard shortcuts in fullscreen mode.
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
      if (!isFullscreen || viewMode === 'continuous') {
        return;
      }
      const step = viewMode === 'dual' ? 2 : 1;
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        goToPage(currentPage - step);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        goToPage(currentPage + step);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFullscreen, viewMode, currentPage, goToPage]);

  const runSearch = useCallback(
    async (queryRaw: string) => {
      const doc = pdfDocRef.current;
      const query = queryRaw.trim();
      if (!doc || !query) {
        setSearchResults([]);
        setSearchProgress({scanning: false, scanned: 0});
        return;
      }

      searchCancelRef.current = true;
      await new Promise((r) => setTimeout(r, 0));
      searchCancelRef.current = false;

      const hits: SearchHit[] = [];
      const lowerQuery = query.toLowerCase();
      setSearchProgress({scanning: true, scanned: 0});

      for (let start = 1; start <= doc.numPages; start += SEARCH_BATCH_SIZE) {
        if (searchCancelRef.current) {
          return;
        }
        const end = Math.min(doc.numPages, start + SEARCH_BATCH_SIZE - 1);
        for (let p = start; p <= end; p++) {
          if (searchCancelRef.current) {
            return;
          }
          let text = textCacheRef.current.get(p);
          if (text === undefined) {
            const page = await doc.getPage(p);
            const content = await page.getTextContent();
            text = content.items
              .map((item) => ('str' in item ? item.str : ''))
              .join('')
              .replace(/\s+/g, ' ');
            textCacheRef.current.set(p, text);
          }
          if (text.toLowerCase().includes(lowerQuery)) {
            hits.push({page: p, snippet: extractSnippet(text, query)});
          }
        }
        setSearchResults([...hits]);
        setSearchProgress({scanning: end < doc.numPages, scanned: end});
        await new Promise((r) => setTimeout(r, 0));
      }
    },
    [],
  );

  const handleSearchSubmit = (event: FormEvent) => {
    event.preventDefault();
    void runSearch(searchQuery);
  };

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
    if (viewMode === 'continuous' || event.touches.length !== 1) {
      touchStartRef.current = null;
      return;
    }
    const touch = event.touches[0];
    touchStartRef.current = {x: touch.clientX, y: touch.clientY};
  };

  const handleTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    if (
      viewMode === 'continuous' ||
      !touchStartRef.current ||
      event.changedTouches.length !== 1
    ) {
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
      const step = viewMode === 'dual' ? 2 : 1;
      goToPage(dx < 0 ? currentPage + step : currentPage - step);
    }
  };

  const percent =
    progress.total > 0
      ? Math.min(100, Math.round((progress.loaded / progress.total) * 100))
      : null;

  const pageStep = viewMode === 'dual' ? 2 : 1;
  const continuousPages = useMemo(
    () => Array.from({length: numPages}, (_, i) => i + 1),
    [numPages],
  );

  const doc = pdfDocRef.current;
  const pdfjs = pdfjsRef.current;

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
            className={`${styles.toolButton} ${
              showSearch ? styles.toolButtonActive : ''
            }`}
            disabled={loading || numPages === 0}
            onClick={() => setShowSearch((prev) => !prev)}
            title="全书关键词搜索">
            搜索
          </button>
          <button
            type="button"
            className={styles.toolButton}
            onClick={() => goToPage(currentPage - pageStep)}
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
            onClick={() => goToPage(currentPage + pageStep)}
            disabled={loading || numPages === 0 || currentPage >= numPages}
            title="下一页">
            下一页
          </button>
        </div>

        <div className={styles.toolbarGroup}>
          {(['single', 'continuous', 'dual'] as const).map((mode) => {
            const labels: Record<ViewMode, string> = {
              single: '单页',
              continuous: '连续',
              dual: '双页',
            };
            return (
              <button
                key={mode}
                type="button"
                className={`${styles.toolButton} ${
                  viewMode === mode ? styles.toolButtonActive : ''
                }`}
                disabled={loading}
                onClick={() => setViewMode(mode)}>
                {labels[mode]}
              </button>
            );
          })}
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

      {showSearch && !loading && numPages > 0 && (
        <div className={styles.searchBar}>
          <form className={styles.searchForm} onSubmit={handleSearchSubmit}>
            <input
              type="search"
              className={styles.searchInput}
              placeholder="输入成语或关键词全书检索（如：南辕北辙）..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <button type="submit" className={styles.toolButton}>
              检索
            </button>
            <span className={styles.searchMeta}>
              {searchProgress.scanning
                ? `检索中 (${searchProgress.scanned}/${numPages} 页)...`
                : searchResults.length > 0
                  ? `共匹配 ${searchResults.length} 页`
                  : searchProgress.scanned > 0
                    ? '未找到匹配内容'
                    : ''}
            </span>
          </form>
          {searchResults.length > 0 && (
            <div className={styles.searchResults}>
              {searchResults.slice(0, 50).map((hit) => (
                <button
                  key={hit.page}
                  type="button"
                  className={`${styles.searchResultItem} ${
                    hit.page === currentPage ? styles.outlineItemActive : ''
                  }`}
                  onClick={() => goToPage(hit.page)}>
                  <span className={styles.searchResultPage}>第 {hit.page} 页</span>
                  <span className={styles.searchResultSnippet}>{hit.snippet}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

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
          className={`${styles.canvasStage} ${
            viewMode === 'continuous' ? styles.canvasStageContinuous : ''
          }`}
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

          {!loading && !errorMsg && doc && pdfjs && (
            <>
              {viewMode === 'single' && (
                <PdfPageView
                  doc={doc}
                  pdfjs={pdfjs}
                  pageNumber={currentPage}
                  scale={effectiveScale}
                  baseWidth={baseSize.width}
                  baseHeight={baseSize.height}
                  isInverted={isInverted}
                  onRenderError={setErrorMsg}
                />
              )}

              {viewMode === 'dual' && (
                <div className={styles.dualSpread}>
                  <PdfPageView
                    doc={doc}
                    pdfjs={pdfjs}
                    pageNumber={currentPage}
                    scale={effectiveScale}
                    baseWidth={baseSize.width}
                    baseHeight={baseSize.height}
                    isInverted={isInverted}
                    onRenderError={setErrorMsg}
                  />
                  {currentPage + 1 <= numPages && (
                    <PdfPageView
                      doc={doc}
                      pdfjs={pdfjs}
                      pageNumber={currentPage + 1}
                      scale={effectiveScale}
                      baseWidth={baseSize.width}
                      baseHeight={baseSize.height}
                      isInverted={isInverted}
                      onRenderError={setErrorMsg}
                    />
                  )}
                </div>
              )}

              {viewMode === 'continuous' && (
                <div className={styles.continuousStack}>
                  {continuousPages.map((page) => (
                    <PdfPageView
                      key={page}
                      doc={doc}
                      pdfjs={pdfjs}
                      pageNumber={page}
                      scale={effectiveScale}
                      baseWidth={baseSize.width}
                      baseHeight={baseSize.height}
                      isInverted={isInverted}
                      virtualized
                      scrollRoot={stageRef.current}
                      onBecomeVisible={handleVisiblePage}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {!loading && !errorMsg && numPages > 0 && (
        <div className={styles.footerBar}>
          <span>
            第 {currentPage} / {numPages} 页（
            {fromCache ? '已命中本地离线缓存 · ' : ''}支持划词复制与进度记忆）
          </span>
          <div className={styles.footerQuickNav}>
            <button
              type="button"
              className={styles.toolButton}
              onClick={() => goToPage(currentPage - pageStep)}
              disabled={currentPage <= 1}>
              ← 上一页
            </button>
            <button
              type="button"
              className={styles.toolButton}
              onClick={() => goToPage(currentPage + pageStep)}
              disabled={currentPage >= numPages}>
              下一页 →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
