import { useEffect, useRef } from 'react';
import { CloseIcon } from './icons.jsx';

// Panel dialog. Di HP naik dari bawah, di layar lebar jadi kotak di tengah.
// <dialog> bawaan menangani fokus dan tombol Escape.
export default function Sheet({ label, onClose, locked = false, children }) {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);

  const close = () => { if (!locked) onClose(); };

  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={(e) => { e.preventDefault(); close(); }}
      onClick={(e) => { if (e.target === ref.current) close(); }}
      className="mx-auto mt-auto mb-0 max-h-[92dvh] w-full max-w-md animate-sheet overflow-y-auto rounded-t-xl bg-surface p-0 text-ink shadow-float backdrop:bg-black/55 sm:my-auto sm:max-w-lg sm:rounded-lg"
    >
      <div className="px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pt-6">
        {/* HP: baris sendiri dengan pegangan geser. Layar lebar: tanpa tinggi, X sejajar dengan judul di kanan. */}
        <div className="relative -mt-1 mb-1 flex h-10 items-center justify-center sm:m-0 sm:h-0 sm:justify-end">
          <div className="h-1.5 w-12 rounded-full bg-line sm:hidden" />
          <button
            type="button"
            data-no-feedback
            aria-label="Tutup jendela"
            disabled={locked}
            onClick={close}
            className="absolute -right-2 top-0 z-10 grid size-10 sm:-top-1.5 place-items-center rounded-lg text-ink-2 hover:bg-sunken disabled:opacity-40"
          >
            <CloseIcon className="size-5" />
          </button>
        </div>
        <div className="sm:[&>*:first-child]:pr-10">{children}</div>
      </div>
    </dialog>
  );
}
