const Icon = ({ d, className = 'size-5' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

const make = (d) => (props) => <Icon d={d} {...props} />;

export const CartIcon = make('M3 4h2l2.4 11h10.2L20 8H6.2M9 20h.01M17 20h.01');
export const BoxIcon = make('M12 3l8 4.5v9L12 21l-8-4.500v-9zM4 7.500l8 4.500 8-4.500M12 12v9');
export const ChatIcon = make('M4 5h10M20 11v6H9l-5 4V5M8 10h7M8 13h5M18 2v6M15 5h6');
export const ClipboardIcon = make('M9 4h6v3H9zM9 5H6v16h12V5h-3M9 12h.01M12 12h4M9 16h.01M12 16h4');
export const ChartIcon = make('M4 4v16h16M9 16v-5M13 16V8M17 16v-3');
export const SearchIcon = make('M11 4a7 7 0 100 14 7 7 0 000-14zM16 16l4 4');
export const CheckIcon = make('M5 12.500l4.500 4.500L19 7.500');
export const AlertIcon = make('M12 8v5M12 16.500h.01M12 3a9 9 0 100 18 9 9 0 000-18z');
export const OfflineIcon = make('M3 3l18 18M8.500 16a5 5 0 017 0M5 12.500a10 10 0 015-2.700M15 10.200a10 10 0 014 2.300M12 20h.01');
export const ChevronLeftIcon = make('M15 5l-7 7 7 7');
export const ChevronRightIcon = make('M9 5l7 7-7 7');
export const ChevronDownIcon = make('M6 9l6 6 6-6');
export const SlidersIcon = make('M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4');
export const CloseIcon = make('M6 6l12 12M18 6L6 18');
export const LockIcon = make('M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 017 0v3');
export const CameraIcon = make('M4 8h3l2-3h6l2 3h3v11H4zM12 17a4 4 0 100-8 4 4 0 000 8z');
export const PlusIcon = make('M12 5v14M5 12h14');
export const MinusIcon = make('M5 12h14');
export const TrashIcon = make('M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3');
export const LogoutIcon = make('M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10');
export const ClockIcon = make('M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 2');
export const BookIcon = make('M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3zM5 17a3 3 0 013-3h11');
export const ArrowRightIcon = make('M5 12h14M13 6l6 6-6 6');
export const TagIcon = make('M3 12V4h8l10 10-8 8zM7.500 8h.01');
export const DownloadIcon = make('M12 4v11M7 11l5 5 5-5M5 20h14');
export const MoreIcon = make('M5 12h.01M12 12h.01M19 12h.01');
export const GridIcon = make('M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z');
export const HelpIcon = make('M12 3a9 9 0 100 18 9 9 0 000-18zM9.500 9.500a2.500 2.500 0 114 2c-.9.6-1.500 1-1.500 2M12 17h.01');

export const SunIcon = make('M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M4.900 4.900l1.400 1.400M17.700 17.700l1.400 1.400M2 12h2M20 12h2M4.900 19.100l1.400-1.400M17.700 6.300l1.400-1.400');
export const MoonIcon = make('M20 14.500A8 8 0 019.500 4 8 8 0 1020 14.500z');
