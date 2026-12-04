import React from 'react';
import SearchPicker from './SearchPicker';
import BarcodeScanner from './BarcodeScanner';

export default function BookPicker({ books, selected, onPick }) {
  const items = books.map((book) => ({
    id: book.id,
    label: book.title,
    description: [book.author, book.shelf && 'Rak ' + book.shelf, book.stock + ' tersedia'].filter(Boolean).join(' · '),
    searchTerms: [book.author, book.isbn, book.isbn?.replace(/[\s-]/g, ''), book.shelf],
    book,
  }));
  const scan = (code) => {
    const book = books.find((b) => b.isbn?.replace(/[\s-]/g, '') === code);
    if (book) onPick(book);
    else window.alert('Buku dengan ISBN ' + code + ' tidak tersedia.');
  };
  return (
    <>
    <SearchPicker
      label="Cari dan pilih buku"
      placeholder="Judul, penulis, ISBN, atau rak"
      listLabel="Buku tersedia"
      empty="Tidak ada buku tersedia yang cocok."
      items={items}
      selectedLabel={selected?.title}
      onPick={(item) => onPick(item.book)}
    />
    <BarcodeScanner onScan={scan} />
    </>
  );
}
