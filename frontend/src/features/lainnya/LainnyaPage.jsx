import { navigate } from '../../app/router.jsx';
import { ListGroup, Row } from '../../components/ui/Bits.jsx';
import { TabHeader, TabPage } from '../../components/ui/Page.jsx';
import Button from '../../components/ui/Button.jsx';

export default function LainnyaPage({ onLogout }) {
  return (
    <TabPage>
      <TabHeader title="Lainnya" />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="space-y-2">
          <h2 className="text-[0.8125rem] font-semibold text-ink-3">Laporan</h2>
          <ListGroup label="Laporan">
            <Row title="Dasbor insight" sub="Penjualan per kategori dan barang berisiko" onClick={() => navigate('/dasbor')} />
            <Row title="Riwayat transaksi" sub="Semua struk yang pernah disimpan" onClick={() => navigate('/rekap/transaksi')} />
            <Row title="Riwayat stok masuk" sub="Barang yang datang, per tanggal" onClick={() => navigate('/rekap/masuk')} />
            <Row title="Mutasi stok" sub="Semua perubahan stok" onClick={() => navigate('/rekap/mutasi')} />
          </ListGroup>
        </section>

        <section className="space-y-2">
          <h2 className="text-[0.8125rem] font-semibold text-ink-3">Pengaturan dan bantuan</h2>
          <ListGroup label="Pengaturan dan bantuan">
            <Row title="Pengaturan" sub="Tampilan, ukuran teks, tanda stok, dan struk" onClick={() => navigate('/pengaturan')} />
            <Row title="Panduan penggunaan" sub="Langkah mencatat penjualan dan stok" onClick={() => navigate('/panduan')} />
          </ListGroup>
          <div className="pt-3">
            <Button variant="outline" onClick={onLogout}>Keluar</Button>
          </div>
        </section>
      </div>
    </TabPage>
  );
}
