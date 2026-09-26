# 📐 Rencana Reorganisasi Components - Atomic Design

## Analisis Komponen Saat Ini

### Atoms (UI Elements - 14 komponen)
| File | Kategori | Keterangan |
|------|----------|------------|
| `ui/button.tsx` | Atom | Button dasar |
| `ui/input.tsx` | Atom | Input teks |
| `ui/textarea.tsx` | Atom | Textarea |
| `ui/checkbox.tsx` | Atom | Checkbox |
| `ui/switch.tsx` | Atom | Toggle switch |
| `ui/select.tsx` | Atom | Select dropdown |
| `ui/badge.tsx` | Atom | Badge/label |
| `ui/avatar.tsx` | Atom | Avatar |
| `ui/separator.tsx` | Atom | Divider |
| `ui/tooltip.tsx` | Atom | Tooltip |
| `ui/skeleton.tsx` | Atom | Loading skeleton |
| `ui/label.tsx` | Atom | Label |

### Molecules (2-4 Atoms Combined - 3 komponen)
| File | Komposisi | Keterangan |
|------|-----------|------------|
| `ui/field.tsx` | Label + Input + Error | Form field molecul |
| `ui/card.tsx` | CardHeader + CardContent | Card container |
| `ui/dialog.tsx` | Dialog + Content + Header | Modal dialog |

### Organisms (Complex UI Sections - 10 komponen)
| File | Keterangan |
|------|------------|
| `login-form.tsx` | Form login lengkap dengan validasi |
| `register-form.tsx` | Form registrasi |
| `action-buttons.tsx` | Panel aksi dengan multiple dialogs |
| `sidebar-navigasi.tsx` | Sidebar dengan nav items |
| `formulir-pekerjaan.tsx` | Form pekerjaan lengkap |
| `form-tahap.tsx` | Form tahap (sub-form) |
| `multi-select-kategori.tsx` | Multi-select dengan popover |
| `multi-select-kolaborator.tsx` | Multi-select kolaborator |

### Templates (Page Layouts - 1 komponen)
| File | Keterangan |
|------|------------|
| `authenticated-layout.tsx` | Layout untuk halaman terautentikasi |

### Special Components
| File | Keterangan |
|------|------------|
| `error.tsx` | Error boundary |
| `loading.tsx` | Loading indicator |

---

## Struktur Direktori Baru

```
components/
├── ui/                          # shadcn/ui atoms & molecules
│   ├── atoms/                   # Basic UI elements
│   │   ├── button.tsx
│   │   ├── input.tsx
│   │   ├── textarea.tsx
│   │   ├── checkbox.tsx
│   │   ├── switch.tsx
│   │   ├── select.tsx
│   │   ├── badge.tsx
│   │   ├── avatar.tsx
│   │   ├── separator.tsx
│   │   ├── tooltip.tsx
│   │   ├── skeleton.tsx
│   │   └── label.tsx
│   ├── molecules/               # Component combinations
│   │   ├── field.tsx            # Label + Input + Error
│   │   ├── card.tsx            # Card container
│   │   ├── dialog.tsx          # Modal dialog
│   │   ├── sheet.tsx           # Slide-over panel
│   │   ├── popover.tsx         # Popover container
│   │   ├── dropdown-menu.tsx   # Dropdown menu
│   │   ├── navigation-menu.tsx  # Navigation
│   │   ├── tabs.tsx            # Tab container
│   │   └── sidebar.tsx         # Sidebar component
│   └── index.ts                # Re-export for ui/ components
│
├── organisms/                   # Complex UI sections
│   ├── forms/
│   │   ├── login-form.tsx
│   │   ├── register-form.tsx
│   │   └── formulir-pekerjaan.tsx
│   ├── action/
│   │   ├── action-buttons.tsx
│   │   └── form-tahap.tsx
│   ├── selection/
│   │   ├── multi-select-kategori.tsx
│   │   └── multi-select-kolaborator.tsx
│   ├── navigation/
│   │   └── sidebar-navigasi.tsx
│   └── index.ts
│
├── templates/                   # Page-level layouts
│   ├── authenticated-layout.tsx
│   └── index.ts
│
├── error/                      # Error handling
│   ├── error.tsx
│   └── index.ts
│
├── loading/                    # Loading states
│   ├── loading.tsx
│   └── index.ts
│
└── index.ts                    # Main barrel export
```

---

## Langkah Migrasi

### Fase 1: Persiapan
1. Buat direktori baru: `organisms/`, `templates/`, `error/`, `loading/`
2. Sub-direktori sesuai kategori

### Fase 2: Pindahkan Organisms
```bash
# Create organisms subdirectories
mkdir -p components/organisms/forms
mkdir -p components/organisms/action
mkdir -p components/organisms/selection
mkdir -p components/organisms/navigation

# Move organisms
mv components/login-form.tsx components/organisms/forms/
mv components/register-form.tsx components/organisms/forms/
mv components/formulir-pekerjaan.tsx components/organisms/forms/
mv components/action-buttons.tsx components/organisms/action/
mv components/form-tahap.tsx components/organisms/action/
mv components/multi-select-kategori.tsx components/organisms/selection/
mv components/multi-select-kolaborator.tsx components/organisms/selection/
mv components/sidebar-navigasi.tsx components/organisms/navigation/
```

### Fase 3: Pindahkan Templates
```bash
mkdir -p components/templates
mv components/authenticated-layout.tsx components/templates/
```

### Fase 4: Pindahkan Error & Loading
```bash
mkdir -p components/error
mkdir -p components/loading
mv components/error.tsx components/error/
mv components/loading.tsx components/loading/
```

### Fase 5: Buat Barrel Exports
Buat `index.ts` di setiap direktori untuk re-export komponen.

### Fase 6: Update Import Paths
Update semua import di seluruh codebase.

---

## Checklist Before/After

```
□ Created organisms/forms/ directory
□ Created organisms/action/ directory
□ Created organisms/selection/ directory
□ Created organisms/navigation/ directory
□ Created templates/ directory
□ Created error/ directory
□ Created loading/ directory
□ Moved login-form.tsx → organisms/forms/
□ Moved register-form.tsx → organisms/forms/
□ Moved formulir-pekerjaan.tsx → organisms/forms/
□ Moved action-buttons.tsx → organisms/action/
□ Moved form-tahap.tsx → organisms/action/
□ Moved multi-select-kategori.tsx → organisms/selection/
□ Moved multi-select-kolaborator.tsx → organisms/selection/
□ Moved sidebar-navigasi.tsx → organisms/navigation/
□ Moved authenticated-layout.tsx → templates/
□ Moved error.tsx → error/
□ Moved loading.tsx → loading/
□ Created index.ts barrel exports
□ Updated all import paths in app/
□ Verified all imports work correctly
□ No TypeScript errors after migration
```

---

## Prinsip Atomic Design yang Diterapkan

1. **Atoms First** - Gunakan komponen UI dasar dari shadcn/ui
2. **Molecules** - Gabungan 2-4 atoms dengan tanggung jawab tunggal
3. **Organisms** - UI sections kompleks yang distinct
4. **Templates** - Page layouts tanpa content spesifik
5. **Pages** - Templates dengan data nyata (di app/)

## Anti-Patterns yang Dihindari

- ❌ Feature-specific atoms (e.g., `LoginEmailInput`)
- ❌ God organisms (components yang melakukan terlalu banyak)
- ❌ Skip molecule level
- ✅ Reuse existing atoms/molecules
