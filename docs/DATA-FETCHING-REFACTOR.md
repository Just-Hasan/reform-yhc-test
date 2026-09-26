# 📋 Rencana Sentralisasi Data Fetching

## Masalah Saat Ini

| Issue | Lokasi | Penyebab |
|-------|--------|----------|
| API Routes tidak perlu | `app/api/kategori/`, `app/api/pengguna/`, `app/api/profil/` | Hanya untuk konsumsi internal, tidak untuk pihak ketiga |
| Client Component fetch API | `app/pekerjaan/baru/page.tsx` | Pakai `fetch("/api/kategori")` padahal bisa langsung query |
| Broken imports | `app/login/page.tsx`, `app/register/page.tsx` | Path lama setelah reorganisasi Atomic Design |

## Prinsip Baru (Next.js 16 Best Practices)

```
┌─────────────────────────────────────────────────────────────┐
│                    SERVER COMPONENTS                         │
│  ┌─────────────────────────────────────────────────────┐     │
│  │  async function Page() {                            │     │
│  │    const data = await ambilData()  // Direct query  │     │
│  │    return <ClientComponent data={data} />           │     │
│  │  }                                                  │     │
│  └─────────────────────────────────────────────────────┘     │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                    QUERY FUNCTIONS                          │
│  lib/supabase/queries/                                      │
│  ├── pekerjaan.ts     (READ - sudah ada)                    │
│  ├── kategori.ts     (READ - BARU)                         │
│  └── pengguna.ts     (READ - BARU)                         │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                    SERVER ACTIONS                           │
│  lib/actions/                                              │
│  ├── pekerjaan.ts     (WRITE - sudah ada)                   │
│  └── ...                                                   │
└─────────────────────────────────────────────────────────────┘
```

## Struktur Query Functions Baru

```
lib/supabase/queries/
├── index.ts              # Barrel export
├── pekerjaan.ts           # READ pekerjaan (sudah ada)
├── kategori.ts           # READ kategori (BARU)
└── pengguna.ts           # READ pengguna (BARU)
```

## Langkah Refactoring

### Fase 1: Buat Query Functions Baru

```typescript
// lib/supabase/queries/kategori.ts
import { cache } from "react";
import { buatKlienServer } from "../server";

export const ambilDaftarKategori = cache(async () => {
  const supabase = await buatKlienServer();
  const { data, error } = await supabase
    .from("kategori")
    .select("id, nama")
    .order("nama", { ascending: true });
  
  if (error) throw new Error(`Gagal mengambil kategori: ${error.message}`);
  return data ?? [];
});
```

### Fase 2: Convert Page ke Server Component

**Sebelum** (`app/pekerjaan/baru/page.tsx` - Client Component):
```typescript
"use client"
export default function HalamanPekerjaanBaru() {
  const [kategori, setKategori] = useState([])
  useEffect(() => {
    fetch("/api/kategori").then(...)
  }, [])
  // ...
}
```

**Sesudah** (`app/pekerjaan/baru/page.tsx` - Server Component):
```typescript
import { ambilDaftarKategori } from "@/lib/supabase/queries/kategori"
import { ambilDaftarPengguna } from "@/lib/supabase/queries/pengguna"

export default async function HalamanPekerjaanBaru() {
  const [kategori, pengguna] = await Promise.all([
    ambilDaftarKategori(),
    ambilDaftarPengguna(),
  ])
  
  return (
    <FormulirPekerjaan kategori={kategori} pengguna={pengguna} />
  )
}
```

### Fase 3: Fix Import Paths

| Sebelum | Sesudah |
|---------|---------|
| `@/components/login-form` | `@/components/organisms/forms/login-form` |
| `@/components/register-form` | `@/components/organisms/forms/register-form` |
| `@/components/authenticated-layout` | `@/components/templates/authenticated-layout` |

### Fase 4: Delete API Routes (Tidak Diperlukan)

```bash
rm -rf app/api/kategori
rm -rf app/api/pengguna
rm -rf app/api/profil
```

## Checklist

```
□ Buat lib/supabase/queries/kategori.ts
□ Buat lib/supabase/queries/pengguna.ts  
□ Update lib/supabase/queries/index.ts
□ Convert app/pekerjaan/baru/page.tsx ke Server Component
□ Fix import di app/login/page.tsx
□ Fix import di app/register/page.tsx
□ Delete app/api/kategori
□ Delete app/api/pengguna
□ Delete app/api/profil
□ Update barrel exports di components/
□ Test semua page berfungsi
```
