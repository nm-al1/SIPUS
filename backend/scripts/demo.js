const { pool, transaction } = require('../src/config/db');
const fs = require('node:fs');
const path = require('node:path');
const bcrypt = require('bcryptjs');
const crypto = require('node:crypto');
const {
  due,
  lateDays,
  nextSchoolDay,
  reminderDay,
  school,
  shift,
  wita,
} = require('../src/utils/calendar');
const setup = require('./setup');
const email = 'demo@sipus.local';

function loanStart(dueDate) {
  let start = dueDate;
  for (let days = 1; days < 5; ) {
    start = shift(start, -1);
    if (school(start)) days++;
  }
  return start;
}

async function seedLoan(db, userId, scenario) {
  const {
    code,
    nis,
    isbn,
    dueDate,
    quantity = 1,
    received = null,
    settled = false,
  } = scenario;
  const [[existing]] = await db.execute(
    'SELECT id FROM borrowings WHERE borrow_code=?',
    [code],
  );
  if (existing) return;

  const [[member]] = await db.execute(
    'SELECT id FROM members WHERE member_code=?',
    [nis],
  );
  const [[book]] = await db.execute(
    'SELECT id FROM books WHERE isbn=? AND archived=0',
    [isbn],
  );
  if (!book)
    throw Error('Buku untuk ' + code + ' tidak tersedia di koleksi aktif.');
  if (!settled) {
    const [stock] = await db.execute(
      'UPDATE books SET stock=stock-? WHERE id=? AND stock>=?',
      [quantity, book.id, quantity],
    );
    if (!stock.affectedRows)
      throw Error('Stok tidak cukup untuk menyiapkan ' + code + '.');
  }

  const fine = received ? lateDays(dueDate, received) * quantity * 2000 : 0;
  const paid = settled && fine ? received : null;
  await db.execute(
    `INSERT INTO borrowings(
      borrow_code,member_id,book_id,user_id,borrow_date,due_date,quantity,
      received_date,received_by,return_date,fine_amount,paid_date,paid_by,status
    ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [
      code,
      member.id,
      book.id,
      userId,
      loanStart(dueDate),
      dueDate,
      quantity,
      received,
      received ? userId : null,
      settled ? received : null,
      fine,
      paid,
      paid ? userId : null,
      settled ? 'returned' : received ? 'overdue' : 'borrowed',
    ],
  );
}

// Real collection photographed at the partner library; BK codes are temporary until ISBNs are recorded.
async function seedBooks(db) {
  const books = [
    ['BK-001', 'Ensiklopedia Kewarganegaraan Jilid 6', 'Tim Penyusun', 'Ensiklopedia', 'B-01'],
    ['BK-002', 'Microsoft Office 365: Aplikasi Perkantoran Online untuk Bisnis', 'Wahana Komputer', 'Komputer dan TI', 'A-01', 'Seri Belajar Sekejap. Penerbit Andi.'],
    ['BK-003', '19 Jam Belajar Cepat Arduino (Edisi Revisi)', 'Setiawardhana, Sigit Wasista, Delima Ayu S.', 'Komputer dan TI', 'A-01', 'Dilengkapi CD tutorial. Penerbit Bumi Aksara.'],
    ['BK-004', 'Ensiklopedi Ilmu Pengetahuan Alam untuk Pelajar', 'Vicky Dewi', 'Ensiklopedia', 'B-01'],
    ['BK-005', 'Kupas Tuntas Adobe Flash Pro CC 2014', 'Madcoms', 'Komputer dan TI', 'A-01', 'Penerbit Andi.'],
    ['BK-006', 'Menggunakan, Merawat, dan Memperbaiki Peralatan Dapur', 'Drs. Daryanto', 'Keterampilan dan Teknik', 'C-01', 'Penerbit Bumi Aksara.'],
    ['BK-007', 'Menggunakan, Merawat, dan Memperbaiki Peralatan Listrik Rumah Tangga', 'Drs. Daryanto', 'Keterampilan dan Teknik', 'C-01', 'Penerbit Bumi Aksara.'],
    ['BK-008', 'Membangun Aplikasi Android, Web dan Web Service', 'Eko Budi Setiawan, Angga Try Ramdany', 'Komputer dan TI', 'A-01', 'Android Studio, VS Code, CRUD Android dan web, web service JSON, hingga hosting. Penerbit Informatika.'],
    ['BK-009', 'Pendidikan Karakter: Menjawab Tantangan Krisis Multidimensional', 'Masnur Muslich', 'Pendidikan dan Sastra', 'D-01', 'Penerbit Bumi Aksara.'],
    ['BK-010', 'Microsoft Office 365 All-in-One For Dummies', 'Peter Weverka', 'Komputer dan TI', 'A-01', 'Sepuluh buku dalam satu. Penerbit Wiley.'],
    ['BK-011', 'Handbook Data Warehouse: Teori dan Praktik Berbasiskan Open Source', 'I Putu Agus Eka Pratama', 'Komputer dan TI', 'A-01', 'Data warehouse, OLAP, ETL, dan praktik Pentaho serta Talend. Penerbit Informatika.'],
    ['BK-012', 'Ensiklopedia Teknik Informasi dan Telekomunikasi: Seri Internet', 'Asrori', 'Ensiklopedia', 'B-01'],
    ['BK-013', 'Ensiklopedia Teknologi Informasi dan Komunikasi: Perangkat Lunak', 'Agung Kurniawan', 'Ensiklopedia', 'B-01'],
    ['BK-014', 'Ensiklopedia Pahlawan Indonesia Jilid 2', 'Wahidah Idrus, S.Pd., dkk.', 'Ensiklopedia', 'B-01', 'Penerbit Jendela Puspita.'],
    ['978-602-291-686-4', 'Guru Aini', 'Andrea Hirata', 'Pendidikan dan Sastra', 'D-01', 'Novel pertama Trilogi Guru Aini. Penerbit Bentang.'],
  ];
  for (const [code, title, author, category, shelf, description = null] of books) {
    await db.execute(
      'INSERT INTO categories(name) VALUES(?) ON DUPLICATE KEY UPDATE id=id',
      [category],
    );
    await db.execute(
      'INSERT INTO books(isbn,title,author,category_id,shelf,stock,description) SELECT ?,?,?,id,?,3,? FROM categories WHERE name=? ON DUPLICATE KEY UPDATE books.id=books.id',
      [code, title, author, shelf, description, category],
    );
  }
}

async function seedStudentsByClass(db) {
  const [classes] = await db.query('SELECT id FROM classes ORDER BY id FOR UPDATE');
  if (!classes.length) throw Error('Tambahkan kelas sebelum mengisi siswa demo.');

  const [counts] = await db.query('SELECT class_id,COUNT(*) total FROM members GROUP BY class_id');
  const countByClass = new Map(counts.map((entry) => [entry.class_id, Number(entry.total)]));
  const [existing] = await db.query("SELECT member_code FROM members WHERE member_code LIKE '99090%'");
  const usedCodes = new Set(existing.map((member) => member.member_code));
  const givenNames = [
    'Aditya', 'Alia', 'Arif', 'Ayu', 'Bagus', 'Bela', 'Citra', 'Dimas', 'Dini', 'Farhan',
    'Fira', 'Hanif', 'Intan', 'Jihan', 'Kirana', 'Laras', 'Nabil', 'Nanda', 'Rani', 'Rizky',
  ];
  const familyNames = [
    'Ananta', 'Aulia', 'Hidayat', 'Maulana', 'Nuraini', 'Pratama', 'Putri', 'Saputra', 'Wahyuni', 'Wijaya',
  ];
  let inserted = 0;
  for (const { id } of classes) {
    const missing = 20 - (countByClass.get(id) || 0);
    if (missing <= 0) continue;
    const additions = [];
    let serial = 0;
    while (additions.length < missing) {
      serial++;
      const code = '99090' + String(id).padStart(10, '0') + String(serial).padStart(3, '0');
      if (usedCodes.has(code)) continue;
      const given = givenNames[(serial - 1) % givenNames.length];
      const family = familyNames[(id + serial) % familyNames.length];
      additions.push([code, given + ' ' + family + ' (Demo)', id]);
    }
    await db.query('INSERT INTO members(member_code,name,class_id) VALUES ?', [additions]);
    inserted += additions.length;
  }
  return inserted;
}

async function demo() {
  await setup();
  if (process.argv.includes('--buku')) {
    await transaction(seedBooks);
    console.log('Koleksi contoh siap.');
    return;
  }
  if (process.argv.includes('--siswa-per-kelas')) {
    const inserted = await transaction(seedStudentsByClass);
    console.log(inserted + ' siswa demo ditambahkan.');
    return;
  }
  const credentials = path.join(__dirname, '../.env.demo.local');
  let password;
  if (fs.existsSync(credentials))
    password = fs
      .readFileSync(credentials, 'utf8')
      .match(/^PASSWORD=(.+)$/m)?.[1]
      ?.trim();
  else {
    password = crypto.randomBytes(12).toString('base64url');
    fs.writeFileSync(
      credentials,
      'EMAIL=' + email + '\nPASSWORD=' + password + '\n',
      { flag: 'wx' },
    );
  }
  await transaction(async (db) => {
    const [[existing]] = await db.execute(
      'SELECT id,password FROM users WHERE email=? FOR UPDATE',
      [email],
    );
    if (existing && !(await bcrypt.compare(password, existing.password)))
      throw Error('Akun demo sudah ada dengan kata sandi lain.');
    const userId =
      existing?.id ||
      (
        await db.execute(
          'INSERT INTO users(name,email,password,role) VALUES(?,?,?,?)',
          ['Petugas Demo', email, await bcrypt.hash(password, 10), 'petugas'],
        )
      )[0].insertId;
    await seedBooks(db);
    for (const [code, name, cl, status = 'active'] of [
      ['240101', 'Nadia Putri Maharani', 'XI TJKT 1'],
      ['240102', 'Ari Nugraha', 'XI PPLG 1'],
      ['240103', 'Aulia Rahma', 'X DKV 1'],
      ['240104', 'Bagas Pratama', 'X TJKT 1', 'inactive'],
      ['240105', 'Keisha Amanda', 'XI DKV 1'],
      ['240106', 'Rizky Maulana', 'X PPLG 1'],
      ['240107', 'Intan Maharani', 'XI AKL 1'],
      ['240108', 'Fajar Ramadhan', 'XI PPLG 2'],
      ['240109', 'Dimas Saputra', 'XII TKR 1'],
      ['240110', 'Salsa Nuraini', 'X DKV 2'],
    ]) {
      const [schoolClass] = await db.execute(
        'INSERT INTO classes(name) VALUES(?) ON DUPLICATE KEY UPDATE id=LAST_INSERT_ID(id)',
        [cl],
      );
      await db.execute(
        'INSERT INTO members(member_code,name,class_id,status) VALUES(?,?,?,?) ON DUPLICATE KEY UPDATE id=id',
        [code, name, schoolClass.insertId, status],
      );
    }
    const today = wita().slice(0, 10);

    const [[last]] = await db.execute(
      "SELECT id,status FROM borrowings WHERE member_id=(SELECT id FROM members WHERE member_code='240102') AND (borrow_code='DEMO-DENDA' OR borrow_code LIKE 'DEMO-DENDA-%') ORDER BY id DESC LIMIT 1",
    );
    if (
      !last ||
      (process.argv.includes('--denda') && last.status === 'returned')
    ) {
      const code = last
        ? 'DEMO-DENDA-' + crypto.randomUUID().slice(0, 8)
        : 'DEMO-DENDA';
      let finish = shift(today, -4);
      while (!school(finish)) finish = shift(finish, -1);
      await seedLoan(db, userId, {
        code,
        nis: '240102',
        isbn: 'BK-008',
        dueDate: finish,
      });
    }

    const lastSchoolDay = reminderDay(today);
    const scenarios = [
      {
        code: 'DEMO-AKTIF',
        nis: '240105',
        isbn: 'BK-005',
        dueDate: due(today),
      },
      {
        code: 'DEMO-TEPAT',
        nis: '240106',
        isbn: 'BK-005',
        dueDate: lastSchoolDay,
        received: lastSchoolDay,
        settled: true,
      },
      {
        code: 'DEMO-TUNGGU',
        nis: '240107',
        isbn: 'BK-002',
        dueDate: reminderDay(lastSchoolDay),
        quantity: 2,
        received: lastSchoolDay,
      },
      {
        code: 'DEMO-LUNAS',
        nis: '240108',
        isbn: 'BK-011',
        dueDate: reminderDay(lastSchoolDay),
        received: lastSchoolDay,
        settled: true,
      },
      {
        code: 'DEMO-STOK',
        nis: '240109',
        isbn: 'BK-007',
        dueDate: due(today),
        quantity: 3,
      },
      {
        code: 'DEMO-TANPA-WA',
        nis: '240110',
        isbn: 'BK-009',
        dueDate: nextSchoolDay(nextSchoolDay(today)),
      },
    ];
    for (const scenario of scenarios) await seedLoan(db, userId, scenario);
  });
  console.log(
    'Data contoh siap. Akun lokal tersimpan di backend/.env.demo.local',
  );
}
if (require.main === module)
  demo()
    .catch((e) => {
      console.error(e.code || e.message);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
