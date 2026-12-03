import React, { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { Dialog, Field, Status, Table, Tag, date } from '../components/Common';
import api from '../services/api';

const roleLabel = { admin: 'Admin', petugas: 'Petugas' };

export default function Staff({ users, reload }) {
  const [adding, setAdding] = useState(false),
    [resetting, setResetting] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  async function submit(e, request, done) {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.currentTarget));
    setError('');
    if (form.password !== form.confirm) return setError('Konfirmasi kata sandi tidak sama.');
    setBusy(true);
    try {
      await request(form);
      setAdding(false);
      setResetting(null);
      reload(done(form));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  const save = (e) => submit(e,
    (form) => api.post('/users', { name: form.name, email: form.email, role: form.role, password: form.password }),
    (form) => 'Akun ' + roleLabel[form.role].toLowerCase() + ' ' + form.email + ' dibuat.');
  const reset = (e) => submit(e,
    (form) => api.put('/users/' + resetting.id + '/password', { password: form.password }),
    () => 'Kata sandi ' + resetting.email + ' diganti. Sesi lama akun itu sudah dikeluarkan.');
  const passwordFields = (
    <>
      <Field label="Kata sandi">
        <input name="password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" />
      </Field>
      <Field label="Ulangi kata sandi">
        <input name="confirm" type="password" required minLength={8} maxLength={72} autoComplete="new-password" />
      </Field>
    </>
  );
  return (
    <>
      <div className="toolbar list-toolbar">
        <p>Hanya admin yang membuka halaman ini. Akun baru langsung bisa masuk di halaman Login petugas.</p>
        <button onClick={() => { setError(''); setAdding(true); }}>
          <UserPlus size={18} aria-hidden="true" /> Tambah petugas
        </button>
      </div>
      <section className="panel flush">
        <Table
          pageSize={10}
          label="Daftar akun petugas"
          headers={['Nama', 'Email', 'Peran', 'Dibuat', 'Tindakan']}
          rows={users.map((u) => ({
            id: u.id,
            cells: [
              <b>{u.name}</b>,
              u.email,
              <Tag tone={u.role === 'admin' ? '' : 'neutral'}>{roleLabel[u.role] || u.role}</Tag>,
              date(u.created_at),
              <button className="linkbtn" onClick={() => { setError(''); setResetting(u); }}>Ganti sandi</button>,
            ],
          }))}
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
            <Field label="Peran">
              <select name="role" defaultValue="petugas">
                <option value="petugas">Petugas</option>
                <option value="admin">Admin (bisa mengelola akun)</option>
              </select>
            </Field>
            {passwordFields}
            <Status error>{error}</Status>
            <div className="actions">
              <button type="button" className="secondary" disabled={busy} onClick={() => setAdding(false)}>Batal</button>
              <button disabled={busy}>{busy ? 'Menyimpan…' : 'Buat akun'}</button>
            </div>
          </form>
        </Dialog>
      )}
      {resetting && (
        <Dialog title={'Ganti sandi ' + resetting.name} onClose={() => { if (!busy) setResetting(null); }}>
          <form onSubmit={reset}>
            <p>Akun {resetting.email} akan langsung keluar dari semua perangkat.</p>
            {passwordFields}
            <Status error>{error}</Status>
            <div className="actions">
              <button type="button" className="secondary" disabled={busy} onClick={() => setResetting(null)}>Batal</button>
              <button disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan sandi baru'}</button>
            </div>
          </form>
        </Dialog>
      )}
    </>
  );
}
