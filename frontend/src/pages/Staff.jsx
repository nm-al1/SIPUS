import React, { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { Dialog, Field, Status, Table, date } from '../components/Common';
import api from '../services/api';

export default function Staff({ users, reload }) {
  const [adding, setAdding] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  async function save(e) {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.currentTarget));
    setError('');
    if (form.password !== form.confirm) return setError('Konfirmasi kata sandi tidak sama.');
    setBusy(true);
    try {
      await api.post('/users', { name: form.name, email: form.email, password: form.password });
      setAdding(false);
      reload('Akun petugas ' + form.email + ' dibuat.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="toolbar list-toolbar">
        <p>Akun baru langsung bisa masuk di halaman Login petugas.</p>
        <button onClick={() => { setError(''); setAdding(true); }}>
          <UserPlus size={18} aria-hidden="true" /> Tambah petugas
        </button>
      </div>
      <section className="panel flush">
        <Table
          pageSize={10}
          label="Daftar akun petugas"
          headers={['Nama', 'Email', 'Dibuat']}
          rows={users.map((u) => ({ id: u.id, cells: [<b>{u.name}</b>, u.email, date(u.created_at)] }))}
          empty="Belum ada akun petugas."
        />
      </section>
      {adding && (
        <Dialog title="Tambah petugas" onClose={() => { if (!busy) setAdding(false); }}>
          <form onSubmit={save}>
            <Field label="Nama petugas">
              <input name="name" autoFocus required maxLength={100} autoComplete="off" />
            </Field>
            <Field label="Email">
              <input name="email" type="email" required maxLength={100} autoComplete="off" />
            </Field>
            <Field label="Kata sandi">
              <input name="password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" />
            </Field>
            <Field label="Ulangi kata sandi">
              <input name="confirm" type="password" required minLength={8} maxLength={72} autoComplete="new-password" />
            </Field>
            <Status error>{error}</Status>
            <div className="actions">
              <button type="button" className="secondary" disabled={busy} onClick={() => setAdding(false)}>Batal</button>
              <button disabled={busy}>{busy ? 'Menyimpan…' : 'Buat akun'}</button>
            </div>
          </form>
        </Dialog>
      )}
    </>
  );
}
