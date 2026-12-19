import { useEffect } from 'react';
import { navigate } from '../../app/router.jsx';

// Halaman Produk sudah digabung ke Stok. Alamat lama /produk diteruskan ke sana.
export default function ProdukRedirect() {
  useEffect(() => navigate('/stok', { replace: true }), []);
  return null;
}
