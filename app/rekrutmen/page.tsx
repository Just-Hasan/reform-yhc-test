/**
 * Halaman redirect /rekrutmen ke /rekrutmen/lowongan
 */

import { redirect } from "next/navigation";

export default function HalamanRekrutmen() {
  redirect("/rekrutmen/lowongan");
}
