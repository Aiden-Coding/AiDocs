import type {ReactNode} from 'react';
import useBaseUrl from '@docusaurus/useBaseUrl';

import styles from './styles.module.css';

type PdfViewerProps = {
  src: string;
  title: string;
};

export default function PdfViewer({src, title}: PdfViewerProps): ReactNode {
  const pdfUrl = useBaseUrl(src);

  return (
    <div className={styles.container}>
      <iframe
        className={styles.viewer}
        src={pdfUrl}
        title={`${title} PDF 预览`}
        loading="lazy"
      />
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
