// Pesan singkat yang diberikan halaman asal ke halaman tujuan, misalnya "Beras ramos tersimpan".
let pending = null;
export const setFlash = (flash) => { pending = flash; };
export const takeFlash = () => { const flash = pending; pending = null; return flash; };
