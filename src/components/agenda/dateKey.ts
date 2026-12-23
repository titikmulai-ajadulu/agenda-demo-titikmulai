/** Tanggal (YYYY-MM-DD) dari string tanggal/ISO. Dipisah agar aman dipakai kode server. */
export const dateKey = (value: string) => value.slice(0, 10)
