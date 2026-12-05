import type {ReactNode} from 'react';
import BrowserOnly from '@docusaurus/BrowserOnly';
import useBaseUrl from '@docusaurus/useBaseUrl';

import PdfCanvasViewer from './PdfCanvasViewer';
import styles from './styles.module.css';

type PdfViewerProps = {
  src: string;
  title: string;
  defaultPage?: number;
};

export default function PdfViewer({
  src,
  title,
  defaultPage = 1,
}: PdfViewerProps): ReactNode {
  const pdfUrl = useBaseUrl(src);
  const storageKey = `aidocs:pdf-page:${src}`;

  return (
    <div className={styles.container}>
      <BrowserOnly
        fallback={
          <div className={styles.ssrFallback}>
            正在初始化 {title} PDF 阅读器...
          </div>
        }>
        {() => (
          <PdfCanvasViewer
            pdfUrl={pdfUrl}
            storageKey={storageKey}
            title={title}
            defaultPage={defaultPage}
          />
        )}
      </BrowserOnly>

      <div className={styles.actions}>
        <a
          className="button button--secondary"
          href={pdfUrl}
          target="_blank"
          rel="noopener noreferrer">
          在新标签页打开
        </a>
        <a className="button button--secondary" href={pdfUrl} download>
          下载 PDF
        </a>
      </div>
    </div>
  );
}
