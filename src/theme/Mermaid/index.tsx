import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import OriginalMermaid from '@theme-original/Mermaid';
import type { Props } from '@theme/Mermaid';
import styles from './styles.module.css';

const MIN_SCALE = 0.25;
const MAX_SCALE = 5;
const SCALE_STEP = 0.25;

function clampScale(value: number): number {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, Number(value.toFixed(2))));
}

function ZoomInIcon(): ReactNode {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true">
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
      <line x1="11" y1="8" x2="11" y2="14" />
      <line x1="8" y1="11" x2="14" y2="11" />
    </svg>
  );
}

type MermaidZoomModalProps = {
  mermaidProps: Props;
  onClose: () => void;
};

function MermaidZoomModal({
  mermaidProps,
  onClose,
}: MermaidZoomModalProps): ReactNode {
  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const viewportRef = useRef<HTMLDivElement>(null);
  const dragOriginRef = useRef<{ x: number; y: number } | null>(null);
  const hasMovedRef = useRef(false);

  const resetView = useCallback(() => {
    setScale(1);
    setPosition({ x: 0, y: 0 });
  }, []);

  const zoomIn = useCallback(() => {
    setScale((prev) => clampScale(prev + SCALE_STEP));
  }, []);

  const zoomOut = useCallback(() => {
    setScale((prev) => clampScale(prev - SCALE_STEP));
  }, []);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      } else if (event.key === '+' || event.key === '=') {
        event.preventDefault();
        zoomIn();
      } else if (event.key === '-') {
        event.preventDefault();
        zoomOut();
      } else if (event.key === '0') {
        event.preventDefault();
        resetView();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose, resetView, zoomIn, zoomOut]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) {
      return;
    }

    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      const factor = event.deltaY < 0 ? 1.12 : 1 / 1.12;
      setScale((prev) => clampScale(prev * factor));
    };

    viewport.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      viewport.removeEventListener('wheel', handleWheel);
    };
  }, []);

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) {
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    dragOriginRef.current = {
      x: event.clientX - position.x,
      y: event.clientY - position.y,
    };
    hasMovedRef.current = false;
    setIsDragging(true);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragOriginRef.current) {
      return;
    }
    const nextX = event.clientX - dragOriginRef.current.x;
    const nextY = event.clientY - dragOriginRef.current.y;
    if (
      Math.abs(nextX - position.x) > 3 ||
      Math.abs(nextY - position.y) > 3
    ) {
      hasMovedRef.current = true;
    }
    setPosition({ x: nextX, y: nextY });
  };

  const handlePointerUp = () => {
    dragOriginRef.current = null;
    setIsDragging(false);
  };

  const handleViewportDoubleClick = () => {
    if (scale !== 1 || position.x !== 0 || position.y !== 0) {
      resetView();
    } else {
      setScale(1.75);
    }
  };

  const handleViewportClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (hasMovedRef.current) {
      return;
    }
    if (event.target === viewportRef.current) {
      onClose();
    }
  };

  return createPortal(
    <div
      className={styles.modalBackdrop}
      role="dialog"
      aria-modal="true"
      aria-label="Mermaid 图表放大预览">
      <div className={styles.modalHeader}>
        <span className={styles.modalHint}>
          滚轮缩放 · 拖拽平移 · 双击重置 · Esc 关闭
        </span>
        <div className={styles.toolbar}>
          <button
            type="button"
            className={styles.toolButton}
            onClick={zoomOut}
            disabled={scale <= MIN_SCALE}
            aria-label="缩小"
            title="缩小 (-)">
            −
          </button>
          <span className={styles.scaleLabel}>{Math.round(scale * 100)}%</span>
          <button
            type="button"
            className={styles.toolButton}
            onClick={zoomIn}
            disabled={scale >= MAX_SCALE}
            aria-label="放大"
            title="放大 (+)">
            +
          </button>
          <button
            type="button"
            className={styles.toolButton}
            onClick={resetView}
            aria-label="重置视图"
            title="重置视图 (0)">
            重置
          </button>
          <button
            type="button"
            className={`${styles.toolButton} ${styles.closeButton}`}
            onClick={onClose}
            aria-label="关闭预览"
            title="关闭 (Esc)">
            ✕
          </button>
        </div>
      </div>

      <div
        ref={viewportRef}
        className={`${styles.modalViewport} ${
          isDragging ? styles.modalViewportDragging : ''
        }`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={handleViewportDoubleClick}
        onClick={handleViewportClick}>
        <div
          className={styles.modalDiagram}
          style={{
            transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`,
          }}>
          <OriginalMermaid {...mermaidProps} />
        </div>
      </div>
    </div>,
    document.body,
  );
}

export default function Mermaid(props: Props): ReactNode {
  const [isOpen, setIsOpen] = useState(false);

  const handleOpen = (event: ReactMouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement | null;
    if (target?.closest('a')) {
      return;
    }
    const selection = window.getSelection()?.toString();
    if (selection) {
      return;
    }
    setIsOpen(true);
  };

  return (
    <div className={styles.mermaidWrapper}>
      <button
        type="button"
        className={styles.zoomButton}
        onClick={() => setIsOpen(true)}
        aria-label="放大查看图表"
        title="放大查看">
        <ZoomInIcon />
        <span>放大</span>
      </button>

      <div
        className={styles.mermaidContent}
        onClick={handleOpen}
        title="点击放大查看">
        <OriginalMermaid {...props} />
      </div>

      {isOpen && (
        <MermaidZoomModal
          mermaidProps={props}
          onClose={() => setIsOpen(false)}
        />
      )}
    </div>
  );
}
