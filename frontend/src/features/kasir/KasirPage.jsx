import { useEffect, useState } from 'react';
import { takeFlash } from '../../app/flash.js';
import { navigate } from '../../app/router.jsx';
import { CheckIcon, OfflineIcon } from '../../components/ui/icons.jsx';
import { useToast } from '../../components/ui/ToastHost.jsx';
import { CartBar, EmptyCartSheet, StockWarningSheet } from './components/Cart.jsx';
import { CatalogMessage, CatalogSkeleton, CategoryChips, ProductGrid, SearchBar } from './components/Catalog.jsx';
import KasirHeader from './components/KasirHeader.jsx';
import OrderPanel from './components/OrderPanel.jsx';
import PaymentSheet from './components/PaymentSheet.jsx';
import QuickInputPreview from './components/QuickInputPreview.jsx';
import ReceiptSheet from './components/ReceiptSheet.jsx';
import WeightSheet from './components/WeightSheet.jsx';
import { useCart } from './hooks/useCart.js';
import { useCheckout } from './hooks/useCheckout.js';
import { useProducts } from './hooks/useProducts.js';
import { addQty, findShortages, setQty } from './lib/cart.js';
import { isQuickInput } from './lib/quickInput.js';
import { useMediaQuery } from '../../lib/useMediaQuery.js';

function useOnline() {
  const [online, setOnline] = useState(() => navigator.onLine);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  return online;
}

export default function KasirPage() {
  const toast = useToast();
  const online = useOnline();
  const isWide = useMediaQuery('(min-width: 1024px)'); // desktop: panel Pesanan di kanan, bayar tanpa jendela
  const { status, products, summary, stale, reload } = useProducts();
  const cart = useCart();
  const checkout = useCheckout({ cart, products, reload });
  const { sheet, setSheet, saving } = checkout;

  const [query, setQuery] = useState('');
  const [chip, setChip] = useState(null);
  const [weighing, setWeighing] = useState(null);

  // Pesan dari halaman lain, misalnya Asisten: "3 barang masuk keranjang".
  useEffect(() => {
    const flash = takeFlash();
    if (flash) toast.show({ icon: CheckIcon, title: flash.title, text: flash.text });
  }, [toast]);

  useEffect(() => {
    if (!online || stale) {
      toast.show({
        icon: OfflineIcon,
        title: 'Koneksi terputus',
        text: 'Keranjang tidak hilang.',
        actionLabel: 'Muat ulang',
        onAction: reload,
      });
    }
  }, [online, stale, toast, reload]);

  const favorites = products.filter((product) => product.isFavorite);
  const categories = [...new Set(products.map((product) => product.category))];
  const activeChip = chip ?? (favorites.length ? 'favorit' : 'semua');
  const chips = [
    { id: 'favorit', label: 'Favorit', count: favorites.length },
    { id: 'semua', label: 'Semua', count: products.length },
    ...categories.map((category) => ({ id: `cat:${category}`, label: category })),
  ];

  const term = query.trim();
  const isQuick = term !== '' && isQuickInput(term);

  function matchesChip(product) {
    if (activeChip === 'semua') return true;
    if (activeChip === 'favorit') return product.isFavorite;
    return `cat:${product.category}` === activeChip;
  }

  const visible = term
    ? products.filter((product) => product.name.toLowerCase().includes(term.toLowerCase()))
    : products.filter(matchesChip);

  const addProduct = (name) => navigate(name ? `/produk/baru?nama=${encodeURIComponent(name)}` : '/produk/baru');

  function changeCart(change) {
    checkout.setError(null);
    cart.update(change);
  }

  function pickProduct(product) {
    if (saving) return;
    if (product.isWeighed) setWeighing(product);
    else changeCart((lines) => addQty(lines, product, 1));
  }

  const changeQty = (productId, qty) => changeCart((lines) => setQty(lines, productId, qty));
  const clearCart = () => changeCart(() => []);

  let content;
  if (status === 'loading') {
    content = <CatalogSkeleton />;
  } else if (status === 'error') {
    content = (
      <CatalogMessage
        title="Barang belum bisa dimuat"
        text="Periksa sinyal, lalu muat ulang. Keranjang terakhir tetap aman."
        actionLabel="Muat ulang"
        onAction={reload}
      />
    );
  } else if (!products.length) {
    content = (
      <CatalogMessage
        title="Belum ada barang"
        text="Tambah 5 sampai 10 barang yang paling sering dibeli dulu. Sisanya bisa menyusul."
        actionLabel="Tambah barang pertama"
        onAction={() => addProduct()}
      />
    );
  } else if (isQuick) {
    content = (
      <QuickInputPreview
        key={term}
        text={term}
        products={products}
        onUnknown={addProduct}
        onAdd={(draft) => {
          if (saving) return; // keranjang terkunci; jangan buang teks yang diketik
          changeCart((lines) =>
            draft.reduce((next, row) => addQty(next, products.find((product) => product.id === row.productId), row.qty), lines),
          );
          setQuery('');
        }}
      />
    );
  } else if (term && !visible.length) {
    content = (
      <CatalogMessage
        title={`“${term}” tidak ketemu`}
        text="Periksa ejaannya, atau tambahkan sebagai barang baru."
        actionLabel={`Tambah “${term}”`}
        onAction={() => addProduct(term)}
        secondLabel="Hapus pencarian"
        onSecond={() => setQuery('')}
      />
    );
  } else {
    content = (
      <>
        {!term && <CategoryChips chips={chips} active={activeChip} onSelect={setChip} />}
        {visible.length ? (
          <ProductGrid products={visible} lines={cart.lines} onPick={pickProduct} disabled={saving} />
        ) : (
          <CatalogMessage
            title="Belum ada favorit"
            text="Pilih Semua untuk melihat seluruh barang."
            actionLabel="Lihat semua"
            onAction={() => setChip('semua')}
          />
        )}
      </>
    );
  }

  const shortages = findShortages(cart.lines, products);

  return (
    <>
      <main className="mx-auto max-w-[1400px] px-4 pt-5 pb-40 lg:grid lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-6 lg:px-8 lg:pt-8 lg:pb-8">
        <div className="min-w-0 space-y-3">
          <KasirHeader summary={summary} />
          <SearchBar value={query} onChange={setQuery} />
          {content}
        </div>

        {/* Layar lebar: pesanan selalu terlihat di kanan. */}
        <aside className="hidden lg:block">
          <div className="sticky top-8 h-[calc(100dvh-4rem)]">
            <OrderPanel
              lines={cart.lines}
              locked={saving}
              error={checkout.error}
              received={checkout.cashReceived}
              onReceived={checkout.setCashReceived}
              method={checkout.method}
              onMethod={checkout.setMethod}
              onQty={changeQty}
              onClear={clearCart}
              onSave={() => checkout.save()}
            />
          </div>
        </aside>
      </main>

      {/* HP: bilah ringkas di atas menu bawah. */}
      {cart.lines.length > 0 && !isQuick && !isWide && (
        <div className="fixed inset-x-0 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-10 px-3 pb-2">
          <div className="mx-auto max-w-lg">
            <CartBar lines={cart.lines} locked={saving} onPay={checkout.startPayment} />
          </div>
        </div>
      )}

      {weighing && (
        <WeightSheet
          product={weighing}
          initialQty={cart.lines.find((line) => line.productId === weighing.id)?.qty}
          onClose={() => setWeighing(null)}
          onSubmit={(qty) => {
            const inCart = cart.lines.some((line) => line.productId === weighing.id);
            changeCart((lines) => (inCart ? setQty(lines, weighing.id, qty) : addQty(lines, weighing, qty)));
            setWeighing(null);
          }}
        />
      )}

      {sheet === 'pay' && !isWide && (
        <PaymentSheet
          lines={cart.lines}
          error={checkout.error}
          saving={saving}
          received={checkout.cashReceived}
          onReceived={checkout.setCashReceived}
          method={checkout.method}
          onMethod={checkout.setMethod}
          onQty={changeQty}
          onConfirm={() => checkout.save()}
          onClose={() => setSheet(null)}
        />
      )}

      {sheet === 'stock' && (
        <StockWarningSheet
          lines={cart.lines}
          shortages={shortages}
          saving={saving}
          onQty={changeQty}
          onContinue={() => checkout.save({ allowStockCorrection: true })}
          onSave={() => checkout.save()}
          onBack={() => setSheet(isWide ? null : 'pay')}
        />
      )}

      {sheet === 'empty' && <EmptyCartSheet onClose={() => setSheet(null)} />}

      {sheet === 'done' && checkout.receipt && (
        <ReceiptSheet key={checkout.receipt.transaction.id} receipt={checkout.receipt} onNew={() => setSheet(null)} />
      )}
    </>
  );
}
