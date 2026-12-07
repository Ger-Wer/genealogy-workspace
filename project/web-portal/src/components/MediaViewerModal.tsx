import type { MediaItem } from '../types';
import { MediaModal } from './MediaModal';

interface MediaViewerModalProps {
  media: MediaItem | null;
  onClose: () => void;
}

/**
 * Обёртка над MediaModal (подготовлена для расширения Фазы 2: split-view скан + транскрипция + SVG-подсветки).
 */
export function MediaViewerModal({ media, onClose }: MediaViewerModalProps) {
  return <MediaModal media={media} onClose={onClose} />;
}
