import {useEffect, useRef, useState} from 'react';
import type {ReactNode} from 'react';
import type {
  PDFDocumentProxy,
  RenderTask,
} from 'pdfjs-dist/types/src/display/api';
import type {TextLayer} from 'pdfjs-dist/types/src/display/text_layer';

import styles from './styles.module.css';

type PdfPageViewProps = {
  doc: PDFDocumentProxy;
  pdfjs: typeof import('pdfjs-dist');
  pageNumber: number;
  scale: number;
  baseWidth: number;
  baseHeight: number;
  isInverted: boolean;
  virtualized?: boolean;
  scrollRoot?: HTMLDivElement | null;
  onBecomeVisible?: (pageNumber: number) => void;
  onRenderError?: (message: string) => void;
};

export default function PdfPageView({
  doc,
  pdfjs,
  pageNumber,
  scale,
  baseWidth,
  baseHeight,
  isInverted,
  virtualized = false,
  scrollRoot = null,
  onBecomeVisible,
  onRenderError,
}: PdfPageViewProps): ReactNode {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const textLayerRef = useRef<HTMLDivElement | null>(null);
  const renderTaskRef = useRef<RenderTask | null>(null);
  const textTaskRef = useRef<TextLayer | null>(null);

  const [isNearViewport, setIsNearViewport] = useState(!virtualized);
  const [rendering, setRendering] = useState(false);

  const boxWidth = Math.max(120, Math.floor(baseWidth * scale));
  const boxHeight = Math.max(160, Math.floor(baseHeight * scale));

  // Observe proximity to viewport for virtualized continuous scrolling.
  useEffect(() => {
    if (!virtualized) {
      setIsNearViewport(true);
      return;
    }
    const el = wrapperRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsNearViewport(true);
      return;
    }

    const nearObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setIsNearViewport(entry.isIntersecting);
        }
      },
      {
        root: scrollRoot,
        rootMargin: '500px 0px',
      },
    );
    nearObserver.observe(el);

    const activeObserver = onBecomeVisible
      ? new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              if (entry.isIntersecting) {
                onBecomeVisible(pageNumber);
              }
            }
          },
          {
            root: scrollRoot,
            threshold: 0.45,
          },
        )
      : null;
    if (activeObserver) {
      activeObserver.observe(el);
    }

    return () => {
      nearObserver.disconnect();
      activeObserver?.disconnect();
    };
  }, [virtualized, scrollRoot, pageNumber, onBecomeVisible]);

  // Render canvas + TextLayer when active/near viewport.
  useEffect(() => {
    if (!isNearViewport) {
      return;
    }
    const canvas = canvasRef.current;
    const textLayerEl = textLayerRef.current;
    if (!canvas || !textLayerEl) {
      return;
    }

    let cancelled = false;

    async function render() {
      if (!canvas || !textLayerEl) {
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
        const page = await doc.getPage(pageNumber);
        if (cancelled) {
          return;
        }

        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
        const viewport = page.getViewport({scale});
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

        textLayerEl.innerHTML = '';
        textLayerEl.style.width = `${widthPx}px`;
        textLayerEl.style.height = `${heightPx}px`;
        textLayerEl.style.setProperty('--total-scale-factor', String(scale));

        const textLayer = new pdfjs.TextLayer({
          textContentSource: page.streamTextContent(),
          container: textLayerEl,
          viewport,
        });
        textTaskRef.current = textLayer;
        await textLayer.render();
      } catch (err) {
        const isCancelled =
          err instanceof Error &&
          (err.name === 'RenderingCancelledException' || err.name === 'AbortException');
        if (!cancelled && !isCancelled && onRenderError) {
          onRenderError(
            err instanceof Error ? err.message : '当前页面渲染失败，请尝试翻页或下载。',
          );
        }
      } finally {
        if (!cancelled) {
          setRendering(false);
        }
      }
    }

    void render();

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
  }, [doc, pdfjs, pageNumber, scale, isNearViewport, onRenderError]);

  return (
    <div
      ref={wrapperRef}
      data-page-number={pageNumber}
      className={styles.canvasWrapper}
      style={{width: `${boxWidth}px`, height: `${boxHeight}px`}}>
      {isNearViewport ? (
        <>
          <canvas
            ref={canvasRef}
            className={`${styles.canvas} ${
              isInverted ? styles.canvasInverted : ''
            }`}
          />
          <div ref={textLayerRef} className={styles.textLayer} />
          {rendering && <div className={styles.renderingBadge}>渲染中...</div>}
        </>
      ) : (
        <div className={styles.pagePlaceholder}>第 {pageNumber} 页</div>
      )}
    </div>
  );
}
