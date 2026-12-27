import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { inLang } from '../data/people';
import type { Photo } from '../data/types';
import { useLang } from '../family';

/** Thumbnails that open in a full-screen viewer. */
export function PhotoGallery({ photos }: { photos: Photo[] }) {
  const { t, i18n, lang } = useLang();
  const viewer = useRef<HTMLDialogElement>(null);
  const [shown, setShown] = useState<number>();
  const photo = shown === undefined ? undefined : photos[shown];
  const caption = (of: Photo) => inLang(of.caption, lang);

  useEffect(() => {
    if (photo && !viewer.current!.open) viewer.current!.showModal();
  }, [photo]);

  const step = (by: number) => setShown((now) => ((now ?? 0) + by + photos.length) % photos.length);

  function onKeyDown(event: KeyboardEvent) {
    const forward = i18n.dir() === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
    const back = i18n.dir() === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
    if (event.key === forward) step(1);
    if (event.key === back) step(-1);
  }

  return (
    <section className="gallery">
      <h2>{t('person.photos')}</h2>
      <ul>
        {photos.map((item, index) => (
          <li key={item.src}>
            <button
              type="button"
              aria-label={t('person.openPhoto', { caption: caption(item) })}
              onClick={() => setShown(index)}
            >
              <img src={item.src} alt="" loading="lazy" />
              <span>{caption(item)}</span>
            </button>
          </li>
        ))}
      </ul>
      <dialog
        ref={viewer}
        className="viewer"
        aria-label={photo && caption(photo)}
        onClose={() => setShown(undefined)}
        onKeyDown={onKeyDown}
      >
        {photo && (
          <>
            <div className="viewer-bar">
              <button type="button" aria-label={t('person.closePhoto')} onClick={() => viewer.current!.close()}>
                <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4l12 12M16 4 4 16" /></svg>
              </button>
              {photos.length > 1 && (
                <div className="viewer-step">
                  <button type="button" aria-label={t('person.previousPhoto')} onClick={() => step(-1)}>
                    <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12 4l-6 6 6 6" /></svg>
                  </button>
                  <button type="button" aria-label={t('person.nextPhoto')} onClick={() => step(1)}>
                    <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M8 4l6 6-6 6" /></svg>
                  </button>
                </div>
              )}
            </div>
            <img src={photo.src} alt={caption(photo)} />
            <p>{caption(photo)}</p>
          </>
        )}
      </dialog>
    </section>
  );
}
