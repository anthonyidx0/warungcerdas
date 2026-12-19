import { useState } from 'react';
import Button from '../../components/ui/Button.jsx';
import { TextField } from '../../components/ui/Form.jsx';
import { AlertIcon, CheckIcon } from '../../components/ui/icons.jsx';
import { BottomBar, SubHeader, SubPage } from '../../components/ui/Page.jsx';
import ThemeSwitch from '../../components/ui/ThemeSwitch.jsx';
import { useToast } from '../../components/ui/ToastHost.jsx';
import { parseQty } from '../../lib/parse.js';
import { FONT_SCALES, getPrefs, resetPrefs, setPrefs } from '../../lib/prefs.js';
import { USE_MOCK } from '../../services/config.js';
import { DEFAULT_SETTINGS, getSettings, saveSettings, validateSettings } from '../../services/settings.js';

function Section({ title, text, children }) {
  return (
    <section className="space-y-4 rounded-lg border border-hairline bg-surface p-5">
      <div>
        <h2 className="text-[1.0625rem] font-bold tracking-[-0.01em]">{title}</h2>
        {text && <p className="mt-0.5 text-[0.8125rem] text-ink-3">{text}</p>}
      </div>
      {children}
    </section>
  );
}

function Switch({ checked, onChange, label, text }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center gap-4 rounded-lg text-left"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-[0.9375rem] font-medium">{label}</span>
        <span className="block text-[0.8125rem] text-ink-3">{text}</span>
      </span>
      <span className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${checked ? 'bg-brand' : 'bg-line'}`}>
        <span
          className={`absolute top-1 size-5 rounded-full bg-white shadow transition-[left] ${checked ? 'left-6' : 'left-1'}`}
        />
      </span>
    </button>
  );
}

export default function PengaturanPage() {
  const toast = useToast();
  const initial = getSettings();
  const [prefs, setPrefsState] = useState(getPrefs);
  const [expDays, setExpDays] = useState(String(initial.expDays));
  const [minStock, setMinStock] = useState(String(initial.minStock));
  const [storeName, setStoreName] = useState(prefs.storeName);
  const [receiptNote, setReceiptNote] = useState(prefs.receiptNote);
  const [errors, setErrors] = useState({});

  const changePref = (patch) => setPrefsState(setPrefs(patch));

  function resetDisplay() {
    const fresh = resetPrefs();
    setPrefsState(fresh);
    setStoreName(fresh.storeName);
    setReceiptNote(fresh.receiptNote);
    toast.show({ icon: CheckIcon, title: 'Tampilan dikembalikan', text: 'Ukuran teks, nama toko, dan catatan struk memakai bawaan.' });
  }

  function submit() {
    const values = { expDays: /^\d+$/.test(expDays.trim()) ? Number(expDays) : NaN, minStock: parseQty(minStock) };
    const found = validateSettings(values);
    if (!storeName.trim()) found.storeName = 'Nama toko tidak boleh kosong.';
    setErrors(found);
    if (Object.keys(found).length) {
      requestAnimationFrame(() => document.querySelector('[aria-invalid="true"]')?.focus());
      return;
    }
    setPrefs({ storeName: storeName.trim(), receiptNote: receiptNote.trim() });
    if (saveSettings(values)) toast.show({ icon: CheckIcon, title: 'Pengaturan tersimpan', text: 'Tanda dihitung ulang.' });
    else toast.show({ icon: AlertIcon, title: 'Pengaturan belum tersimpan', text: 'Nilai lama masih dipakai.', actionLabel: 'Coba lagi', onAction: submit });
  }

  return (
    <>
      <SubPage wide withBar>
        <SubHeader title="Pengaturan" back="/lainnya" />

        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
          <Section title="Tampilan" text="Langsung berlaku di perangkat ini.">
            <div className="space-y-1.5">
              <p className="text-[0.8125rem] font-medium text-ink-2">Tema</p>
              <ThemeSwitch />
            </div>

            <div className="space-y-1.5">
              <p className="text-[0.8125rem] font-medium text-ink-2">Ukuran teks</p>
              <div role="radiogroup" aria-label="Ukuran teks" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {FONT_SCALES.map((scale) => {
                  const selected = prefs.fontScale === scale.value;
                  return (
                    <button
                      key={scale.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => changePref({ fontScale: scale.value })}
                      className={`min-h-11 rounded-lg border px-2 text-[0.8125rem] font-semibold transition-colors ${
                        selected ? 'border-brand bg-brand-soft ring-1 ring-brand' : 'border-line bg-surface hover:border-ink-3'
                      }`}
                    >
                      {scale.label}
                    </button>
                  );
                })}
              </div>
              <p className="rounded-lg bg-sunken px-3 py-2.5 text-[0.9375rem]">
                Contoh: Beras Medium 5 kg, Rp 68.000. Teks dan tombol ikut membesar atau mengecil.
              </p>
            </div>

            <Switch
              checked={prefs.reduceMotion}
              onChange={(value) => changePref({ reduceMotion: value })}
              label="Kurangi animasi"
              text="Perpindahan halaman dan lingkaran putar dibuat nyaris tanpa gerak. Cocok untuk HP yang berat."
            />
          </Section>

          <Section title="Stok" text="Tanda peringatan di Stok, Kasir, dan Rekap.">
            <TextField
              label="Tanda “Hampir kedaluwarsa”"
              inputMode="numeric"
              suffix="hari"
              value={expDays}
              error={errors.expDays}
              hint={`Barang diberi tanda mulai ${Number(expDays) > 0 ? expDays : DEFAULT_SETTINGS.expDays} hari sebelum EXP.`}
              onChange={(e) => {
                setExpDays(e.target.value);
                setErrors((s) => ({ ...s, expDays: undefined }));
              }}
            />
            <TextField
              label="Batas stok menipis (bawaan)"
              inputMode="decimal"
              value={minStock}
              error={errors.minStock}
              hint="Berlaku untuk barang baru. Bisa diubah untuk tiap barang."
              onChange={(e) => {
                setMinStock(e.target.value);
                setErrors((s) => ({ ...s, minStock: undefined }));
              }}
            />
          </Section>

          <Section title="Toko dan struk" text="Dipakai pada struk setelah transaksi selesai.">
            <TextField
              label="Nama toko"
              value={storeName}
              maxLength={40}
              error={errors.storeName}
              onChange={(e) => {
                setStoreName(e.target.value);
                setErrors((s) => ({ ...s, storeName: undefined }));
              }}
            />
            <TextField
              label="Catatan di bawah struk"
              value={receiptNote}
              maxLength={80}
              hint="Boleh dikosongkan."
              onChange={(e) => setReceiptNote(e.target.value)}
            />
          </Section>

          <Section title="Tentang aplikasi">
            <dl className="space-y-2 text-[0.875rem]">
              <div className="flex justify-between gap-4">
                <dt className="text-ink-3">Sumber data</dt>
                <dd className="text-right font-medium">{USE_MOCK ? 'Data simulasi di perangkat ini' : 'Server toko'}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-ink-3">Tempat pengaturan</dt>
                <dd className="text-right font-medium">Perangkat ini saja</dd>
              </div>
            </dl>
            <Button variant="outline" onClick={resetDisplay}>
              Kembalikan tampilan ke bawaan
            </Button>
          </Section>
        </div>
      </SubPage>
      <BottomBar wide>
        <Button onClick={submit}>Simpan pengaturan</Button>
      </BottomBar>
    </>
  );
}
