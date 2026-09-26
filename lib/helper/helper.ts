export function capitalizeFirstLetter(str:string | any) {
  if (!str) return ''; // Handle empty strings safely
  return str.charAt(0).toUpperCase() + str.slice(1);
}

export function formatSnakeCase(str:string) {
  if (!str) return ''; // Mengatasi string kosong safely
  
  return str
    .split('_') // 1. Memisahkan string berdasarkan "_" menjadi array
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()) // 2. Kapitalisasi tiap kata
    .join(' '); // 3. Menggabungkan kembali array menggunakan spasi
}
