export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.17"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      follow_up: {
        Row: {
          dibuat_di: string
          diperbarui_di: string
          id: string
          isi_json: Json
          isi_teks: string
          judul: string | null
          pemilik_id: string
          ringkasan: string
          visibilitas: string
        }
        Insert: {
          dibuat_di?: string
          diperbarui_di?: string
          id?: string
          isi_json?: Json
          isi_teks?: string
          judul?: string | null
          pemilik_id: string
          ringkasan?: string
          visibilitas?: string
        }
        Update: {
          dibuat_di?: string
          diperbarui_di?: string
          id?: string
          isi_json?: Json
          isi_teks?: string
          judul?: string | null
          pemilik_id?: string
          ringkasan?: string
          visibilitas?: string
        }
        Relationships: [
          {
            foreignKeyName: "follow_up_pemilik_id_fkey"
            columns: ["pemilik_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
        ]
      }
      kategori: {
        Row: {
          color: string | null
          deskripsi: string | null
          dibuat_di: string
          dibuat_oleh: string | null
          id: number
          nama: string
        }
        Insert: {
          color?: string | null
          deskripsi?: string | null
          dibuat_di?: string
          dibuat_oleh?: string | null
          id?: never
          nama: string
        }
        Update: {
          color?: string | null
          deskripsi?: string | null
          dibuat_di?: string
          dibuat_oleh?: string | null
          id?: never
          nama?: string
        }
        Relationships: [
          {
            foreignKeyName: "kategori_dibuat_oleh_fkey"
            columns: ["dibuat_oleh"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
        ]
      }
      kegiatan: {
        Row: {
          berakhir_pada: string | null
          berulang: boolean
          deskripsi: string | null
          dibuat_di: string
          dibuat_oleh: string | null
          diperbarui_di: string
          frekuensi: Database["public"]["Enums"]["frekuensi_ulang"] | null
          hari_minggu: string[] | null
          id: number
          induk_id: number | null
          interval_ulang: number | null
          jam_mulai: string
          jam_selesai: string
          jenis: Database["public"]["Enums"]["jenis_kegiatan"]
          jumlah_kejadian: number | null
          link_online: string | null
          lokasi: string | null
          nama: string
          pengecualian: string[]
          tanggal: string
          tanggal_asli: string | null
        }
        Insert: {
          berakhir_pada?: string | null
          berulang?: boolean
          deskripsi?: string | null
          dibuat_di?: string
          dibuat_oleh?: string | null
          diperbarui_di?: string
          frekuensi?: Database["public"]["Enums"]["frekuensi_ulang"] | null
          hari_minggu?: string[] | null
          id?: number
          induk_id?: number | null
          interval_ulang?: number | null
          jam_mulai: string
          jam_selesai: string
          jenis?: Database["public"]["Enums"]["jenis_kegiatan"]
          jumlah_kejadian?: number | null
          link_online?: string | null
          lokasi?: string | null
          nama: string
          pengecualian?: string[]
          tanggal: string
          tanggal_asli?: string | null
        }
        Update: {
          berakhir_pada?: string | null
          berulang?: boolean
          deskripsi?: string | null
          dibuat_di?: string
          dibuat_oleh?: string | null
          diperbarui_di?: string
          frekuensi?: Database["public"]["Enums"]["frekuensi_ulang"] | null
          hari_minggu?: string[] | null
          id?: number
          induk_id?: number | null
          interval_ulang?: number | null
          jam_mulai?: string
          jam_selesai?: string
          jenis?: Database["public"]["Enums"]["jenis_kegiatan"]
          jumlah_kejadian?: number | null
          link_online?: string | null
          lokasi?: string | null
          nama?: string
          pengecualian?: string[]
          tanggal?: string
          tanggal_asli?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "kegiatan_dibuat_oleh_fkey"
            columns: ["dibuat_oleh"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kegiatan_induk_id_fkey"
            columns: ["induk_id"]
            isOneToOne: false
            referencedRelation: "kegiatan"
            referencedColumns: ["id"]
          },
        ]
      }
      lamaran: {
        Row: {
          dikecualikan_metrik: boolean
          dilamar_di: string
          email: string
          id: number
          ip_hash: string | null
          lowongan_id: number
          nama: string
          path_cv: string
          persetujuan_data_di: string
          status: string
          telepon: string
        }
        Insert: {
          dikecualikan_metrik?: boolean
          dilamar_di?: string
          email: string
          id?: number
          ip_hash?: string | null
          lowongan_id: number
          nama: string
          path_cv: string
          persetujuan_data_di: string
          status?: string
          telepon: string
        }
        Update: {
          dikecualikan_metrik?: boolean
          dilamar_di?: string
          email?: string
          id?: number
          ip_hash?: string | null
          lowongan_id?: number
          nama?: string
          path_cv?: string
          persetujuan_data_di?: string
          status?: string
          telepon?: string
        }
        Relationships: [
          {
            foreignKeyName: "lamaran_lowongan_id_fkey"
            columns: ["lowongan_id"]
            isOneToOne: false
            referencedRelation: "lowongan"
            referencedColumns: ["id"]
          },
        ]
      }
      log_pengingat_pekerjaan_harian: {
        Row: {
          dikirim_di: string
          menit_sebelum_pulang: number
          tanggal: string
          user_id: string
        }
        Insert: {
          dikirim_di?: string
          menit_sebelum_pulang: number
          tanggal: string
          user_id: string
        }
        Update: {
          dikirim_di?: string
          menit_sebelum_pulang?: number
          tanggal?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "log_pengingat_pekerjaan_harian_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
        ]
      }
      log_pengingat_ulang_tahun: {
        Row: {
          dikirim_di: string
          hari_sebelum: number
          karyawan_id: number
          tanggal_target: string
        }
        Insert: {
          dikirim_di?: string
          hari_sebelum: number
          karyawan_id: number
          tanggal_target: string
        }
        Update: {
          dikirim_di?: string
          hari_sebelum?: number
          karyawan_id?: number
          tanggal_target?: string
        }
        Relationships: [
          {
            foreignKeyName: "log_pengingat_ulang_tahun_karyawan_id_fkey"
            columns: ["karyawan_id"]
            isOneToOne: false
            referencedRelation: "ulang_tahun"
            referencedColumns: ["id"]
          },
        ]
      }
      lowongan: {
        Row: {
          berakhir_pada: string | null
          deskripsi_json: string | null
          dibuat_di: string
          dibuat_oleh: string | null
          dihapus_di: string | null
          diperbarui_di: string
          gaji_maks: number | null
          gaji_min: number | null
          id: number
          jenis_kontrak: string | null
          judul: string
          jumlah_posisi: number
          lokasi: string | null
          model_kerja: string | null
          persyaratan_json: string | null
          slug: string
          status: string
          tampilkan_gaji: boolean
          tanggal_requisisi_disetujui: string | null
          tanggal_terbit: string | null
          tingkat_pengalaman: string | null
          unit: string | null
        }
        Insert: {
          berakhir_pada?: string | null
          deskripsi_json?: string | null
          dibuat_di?: string
          dibuat_oleh?: string | null
          dihapus_di?: string | null
          diperbarui_di?: string
          gaji_maks?: number | null
          gaji_min?: number | null
          id?: number
          jenis_kontrak?: string | null
          judul: string
          jumlah_posisi?: number
          lokasi?: string | null
          model_kerja?: string | null
          persyaratan_json?: string | null
          slug: string
          status?: string
          tampilkan_gaji?: boolean
          tanggal_requisisi_disetujui?: string | null
          tanggal_terbit?: string | null
          tingkat_pengalaman?: string | null
          unit?: string | null
        }
        Update: {
          berakhir_pada?: string | null
          deskripsi_json?: string | null
          dibuat_di?: string
          dibuat_oleh?: string | null
          dihapus_di?: string | null
          diperbarui_di?: string
          gaji_maks?: number | null
          gaji_min?: number | null
          id?: number
          jenis_kontrak?: string | null
          judul?: string
          jumlah_posisi?: number
          lokasi?: string | null
          model_kerja?: string | null
          persyaratan_json?: string | null
          slug?: string
          status?: string
          tampilkan_gaji?: boolean
          tanggal_requisisi_disetujui?: string | null
          tanggal_terbit?: string | null
          tingkat_pengalaman?: string | null
          unit?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lowongan_dibuat_oleh_fkey"
            columns: ["dibuat_oleh"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
        ]
      }
      pekerjaan: {
        Row: {
          alasan: string | null
          catatan_persetujuan: string | null
          dibuat_di: string
          dibuat_otomatis: boolean
          dihapus_di: string | null
          diperbarui_di: string
          hasil: Database["public"]["Enums"]["hasil_pekerjaan"] | null
          id: number
          jenis: Database["public"]["Enums"]["jenis_pekerjaan"]
          keterangan: string | null
          lingkup: Database["public"]["Enums"]["lingkup_kolaborasi"] | null
          nama: string
          pembuat_id: string
          penanggung_jawab_id: string
          pihak_kolaborator: string | null
          privat: boolean
          seri_id: number | null
          status_persetujuan: Database["public"]["Enums"]["status_persetujuan"]
          tanggal: string
          tanggal_harapan: string | null
          tanggal_jadwal: string | null
          tanggal_selesai: string | null
        }
        Insert: {
          alasan?: string | null
          catatan_persetujuan?: string | null
          dibuat_di?: string
          dibuat_otomatis?: boolean
          dihapus_di?: string | null
          diperbarui_di?: string
          hasil?: Database["public"]["Enums"]["hasil_pekerjaan"] | null
          id?: never
          jenis: Database["public"]["Enums"]["jenis_pekerjaan"]
          keterangan?: string | null
          lingkup?: Database["public"]["Enums"]["lingkup_kolaborasi"] | null
          nama: string
          pembuat_id: string
          penanggung_jawab_id: string
          pihak_kolaborator?: string | null
          privat?: boolean
          seri_id?: number | null
          status_persetujuan?: Database["public"]["Enums"]["status_persetujuan"]
          tanggal: string
          tanggal_harapan?: string | null
          tanggal_jadwal?: string | null
          tanggal_selesai?: string | null
        }
        Update: {
          alasan?: string | null
          catatan_persetujuan?: string | null
          dibuat_di?: string
          dibuat_otomatis?: boolean
          dihapus_di?: string | null
          diperbarui_di?: string
          hasil?: Database["public"]["Enums"]["hasil_pekerjaan"] | null
          id?: never
          jenis?: Database["public"]["Enums"]["jenis_pekerjaan"]
          keterangan?: string | null
          lingkup?: Database["public"]["Enums"]["lingkup_kolaborasi"] | null
          nama?: string
          pembuat_id?: string
          penanggung_jawab_id?: string
          pihak_kolaborator?: string | null
          privat?: boolean
          seri_id?: number | null
          status_persetujuan?: Database["public"]["Enums"]["status_persetujuan"]
          tanggal?: string
          tanggal_harapan?: string | null
          tanggal_jadwal?: string | null
          tanggal_selesai?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pekerjaan_pembuat_id_fkey"
            columns: ["pembuat_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pekerjaan_penanggung_jawab_id_fkey"
            columns: ["penanggung_jawab_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pekerjaan_seri_id_fkey"
            columns: ["seri_id"]
            isOneToOne: false
            referencedRelation: "seri_pekerjaan"
            referencedColumns: ["id"]
          },
        ]
      }
      pekerjaan_kategori: {
        Row: {
          dibuat_di: string
          id: number
          kategori_id: number
          pekerjaan_id: number
        }
        Insert: {
          dibuat_di?: string
          id?: never
          kategori_id: number
          pekerjaan_id: number
        }
        Update: {
          dibuat_di?: string
          id?: never
          kategori_id?: number
          pekerjaan_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "pekerjaan_kategori_kategori_id_fkey"
            columns: ["kategori_id"]
            isOneToOne: false
            referencedRelation: "kategori"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pekerjaan_kategori_pekerjaan_id_fkey"
            columns: ["pekerjaan_id"]
            isOneToOne: false
            referencedRelation: "pekerjaan"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pekerjaan_kategori_pekerjaan_id_fkey"
            columns: ["pekerjaan_id"]
            isOneToOne: false
            referencedRelation: "view_persentase_pekerjaan"
            referencedColumns: ["pekerjaan_id"]
          },
        ]
      }
      pekerjaan_kolaborator: {
        Row: {
          dibuat_di: string
          id: number
          pekerjaan_id: number
          profil_id: string
        }
        Insert: {
          dibuat_di?: string
          id?: never
          pekerjaan_id: number
          profil_id: string
        }
        Update: {
          dibuat_di?: string
          id?: never
          pekerjaan_id?: number
          profil_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pekerjaan_kolaborator_pekerjaan_id_fkey"
            columns: ["pekerjaan_id"]
            isOneToOne: false
            referencedRelation: "pekerjaan"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pekerjaan_kolaborator_pekerjaan_id_fkey"
            columns: ["pekerjaan_id"]
            isOneToOne: false
            referencedRelation: "view_persentase_pekerjaan"
            referencedColumns: ["pekerjaan_id"]
          },
          {
            foreignKeyName: "pekerjaan_kolaborator_profil_id_fkey"
            columns: ["profil_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
        ]
      }
      pengaturan_pengingat: {
        Row: {
          aktif: boolean
          diubah_di: string
          diubah_oleh: string | null
          hari_sebelum: number[]
          id: number
          jam_kirim: string
          zona_waktu: string
        }
        Insert: {
          aktif?: boolean
          diubah_di?: string
          diubah_oleh?: string | null
          hari_sebelum?: number[]
          id?: number
          jam_kirim?: string
          zona_waktu?: string
        }
        Update: {
          aktif?: boolean
          diubah_di?: string
          diubah_oleh?: string | null
          hari_sebelum?: number[]
          id?: number
          jam_kirim?: string
          zona_waktu?: string
        }
        Relationships: [
          {
            foreignKeyName: "pengaturan_pengingat_diubah_oleh_fkey"
            columns: ["diubah_oleh"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
        ]
      }
      pengaturan_pengingat_pekerjaan: {
        Row: {
          aktif: boolean
          diubah_di: string
          diubah_oleh: string | null
          id: number
          menit_sebelum_pulang: number[]
        }
        Insert: {
          aktif?: boolean
          diubah_di?: string
          diubah_oleh?: string | null
          id?: number
          menit_sebelum_pulang?: number[]
        }
        Update: {
          aktif?: boolean
          diubah_di?: string
          diubah_oleh?: string | null
          id?: number
          menit_sebelum_pulang?: number[]
        }
        Relationships: [
          {
            foreignKeyName: "pengaturan_pengingat_pekerjaan_diubah_oleh_fkey"
            columns: ["diubah_oleh"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
        ]
      }
      profil: {
        Row: {
          dibuat_di: string
          diperbarui_di: string
          id: string
          nama: string
          peran: Database["public"]["Enums"]["peran"]
        }
        Insert: {
          dibuat_di?: string
          diperbarui_di?: string
          id: string
          nama: string
          peran?: Database["public"]["Enums"]["peran"]
        }
        Update: {
          dibuat_di?: string
          diperbarui_di?: string
          id?: string
          nama?: string
          peran?: Database["public"]["Enums"]["peran"]
        }
        Relationships: []
      }
      push_notification_jobs: {
        Row: {
          attempts: number | null
          created_at: string | null
          error_message: string | null
          id: string
          jenis_pekerjaan: string
          judul: string
          pekerjaan_id: number | null
          pembuat_id: string | null
          processed_at: string | null
          status: string | null
          url: string
        }
        Insert: {
          attempts?: number | null
          created_at?: string | null
          error_message?: string | null
          id?: string
          jenis_pekerjaan: string
          judul: string
          pekerjaan_id?: number | null
          pembuat_id?: string | null
          processed_at?: string | null
          status?: string | null
          url: string
        }
        Update: {
          attempts?: number | null
          created_at?: string | null
          error_message?: string | null
          id?: string
          jenis_pekerjaan?: string
          judul?: string
          pekerjaan_id?: number | null
          pembuat_id?: string | null
          processed_at?: string | null
          status?: string | null
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_notification_jobs_pekerjaan_id_fkey"
            columns: ["pekerjaan_id"]
            isOneToOne: false
            referencedRelation: "pekerjaan"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "push_notification_jobs_pekerjaan_id_fkey"
            columns: ["pekerjaan_id"]
            isOneToOne: false
            referencedRelation: "view_persentase_pekerjaan"
            referencedColumns: ["pekerjaan_id"]
          },
          {
            foreignKeyName: "push_notification_jobs_pembuat_id_fkey"
            columns: ["pembuat_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          created_at: string | null
          endpoint: string
          id: string
          keys: Json
          updated_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          endpoint: string
          id?: string
          keys: Json
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          endpoint?: string
          id?: string
          keys?: Json
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
        ]
      }
      scheduled_notifications: {
        Row: {
          body: string | null
          created_at: string | null
          id: string
          metadata: Json | null
          pekerjaan_id: number | null
          scheduled_for: string
          sent_at: string | null
          title: string
          type: string
          user_id: string | null
        }
        Insert: {
          body?: string | null
          created_at?: string | null
          id?: string
          metadata?: Json | null
          pekerjaan_id?: number | null
          scheduled_for: string
          sent_at?: string | null
          title: string
          type: string
          user_id?: string | null
        }
        Update: {
          body?: string | null
          created_at?: string | null
          id?: string
          metadata?: Json | null
          pekerjaan_id?: number | null
          scheduled_for?: string
          sent_at?: string | null
          title?: string
          type?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "scheduled_notifications_pekerjaan_id_fkey"
            columns: ["pekerjaan_id"]
            isOneToOne: false
            referencedRelation: "pekerjaan"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scheduled_notifications_pekerjaan_id_fkey"
            columns: ["pekerjaan_id"]
            isOneToOne: false
            referencedRelation: "view_persentase_pekerjaan"
            referencedColumns: ["pekerjaan_id"]
          },
          {
            foreignKeyName: "scheduled_notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
        ]
      }
      seri_pekerjaan: {
        Row: {
          aktif: boolean
          berakhir_pada: string | null
          dibuat_di: string
          diperbarui_di: string
          frekuensi: Database["public"]["Enums"]["frekuensi_ulang"]
          hari_minggu: string[] | null
          id: number
          interval_ulang: number
          jenis: Database["public"]["Enums"]["jenis_pekerjaan"]
          jumlah_kejadian: number | null
          keterangan: string | null
          lingkup: Database["public"]["Enums"]["lingkup_kolaborasi"] | null
          nama: string
          pembuat_id: string
          penanggung_jawab_id: string
          pihak_kolaborator: string | null
          privat: boolean
          selisih_hari_selesai: number | null
          tanggal_berikutnya: string | null
          tanggal_mulai_seri: string
          template_tahap: Json | null
        }
        Insert: {
          aktif?: boolean
          berakhir_pada?: string | null
          dibuat_di?: string
          diperbarui_di?: string
          frekuensi: Database["public"]["Enums"]["frekuensi_ulang"]
          hari_minggu?: string[] | null
          id?: number
          interval_ulang: number
          jenis: Database["public"]["Enums"]["jenis_pekerjaan"]
          jumlah_kejadian?: number | null
          keterangan?: string | null
          lingkup?: Database["public"]["Enums"]["lingkup_kolaborasi"] | null
          nama: string
          pembuat_id: string
          penanggung_jawab_id: string
          pihak_kolaborator?: string | null
          privat?: boolean
          selisih_hari_selesai?: number | null
          tanggal_berikutnya?: string | null
          tanggal_mulai_seri: string
          template_tahap?: Json | null
        }
        Update: {
          aktif?: boolean
          berakhir_pada?: string | null
          dibuat_di?: string
          diperbarui_di?: string
          frekuensi?: Database["public"]["Enums"]["frekuensi_ulang"]
          hari_minggu?: string[] | null
          id?: number
          interval_ulang?: number
          jenis?: Database["public"]["Enums"]["jenis_pekerjaan"]
          jumlah_kejadian?: number | null
          keterangan?: string | null
          lingkup?: Database["public"]["Enums"]["lingkup_kolaborasi"] | null
          nama?: string
          pembuat_id?: string
          penanggung_jawab_id?: string
          pihak_kolaborator?: string | null
          privat?: boolean
          selisih_hari_selesai?: number | null
          tanggal_berikutnya?: string | null
          tanggal_mulai_seri?: string
          template_tahap?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "seri_pekerjaan_pembuat_id_fkey"
            columns: ["pembuat_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seri_pekerjaan_penanggung_jawab_id_fkey"
            columns: ["penanggung_jawab_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
        ]
      }
      sesi_identitas: {
        Row: {
          dibuat_di: string
          nama: string
          sesi_id: number
        }
        Insert: {
          dibuat_di?: string
          nama: string
          sesi_id: number
        }
        Update: {
          dibuat_di?: string
          nama?: string
          sesi_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "sesi_identitas_sesi_id_fkey"
            columns: ["sesi_id"]
            isOneToOne: true
            referencedRelation: "sesi_satu_satu"
            referencedColumns: ["id"]
          },
        ]
      }
      sesi_isu: {
        Row: {
          catatan_tindak_lanjut: string | null
          dibuat_di: string
          diperbarui_di: string
          id: number
          izin_eskalasi: string
          jalur: string
          klaster: string
          penanggung_jawab: string | null
          ringkasan: string
          sesi_id: number
          status_tindak_lanjut: string
          sub_isu: string
          tenggat: string | null
          urgensi: string
        }
        Insert: {
          catatan_tindak_lanjut?: string | null
          dibuat_di?: string
          diperbarui_di?: string
          id?: number
          izin_eskalasi?: string
          jalur?: string
          klaster: string
          penanggung_jawab?: string | null
          ringkasan: string
          sesi_id: number
          status_tindak_lanjut?: string
          sub_isu: string
          tenggat?: string | null
          urgensi?: string
        }
        Update: {
          catatan_tindak_lanjut?: string | null
          dibuat_di?: string
          diperbarui_di?: string
          id?: number
          izin_eskalasi?: string
          jalur?: string
          klaster?: string
          penanggung_jawab?: string | null
          ringkasan?: string
          sesi_id?: number
          status_tindak_lanjut?: string
          sub_isu?: string
          tenggat?: string | null
          urgensi?: string
        }
        Relationships: [
          {
            foreignKeyName: "sesi_isu_penanggung_jawab_fkey"
            columns: ["penanggung_jawab"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sesi_isu_sesi_id_fkey"
            columns: ["sesi_id"]
            isOneToOne: false
            referencedRelation: "sesi_satu_satu"
            referencedColumns: ["id"]
          },
        ]
      }
      sesi_satu_satu: {
        Row: {
          alasan_n3: string | null
          alasan_n4: string | null
          dibuat_di: string
          dibuat_oleh: string | null
          dihapus_di: string | null
          diperbarui_di: string
          id: number
          isu_menyangkut_atasan: boolean
          kanal: string | null
          kode: string | null
          langkah_terakhir: number
          masa_kerja: string | null
          masukan_atasan_baik: string | null
          masukan_atasan_perbaiki: string | null
          masukan_unit_baik: string | null
          masukan_unit_perbaiki: string | null
          masukan_yhc_baik: string | null
          masukan_yhc_perbaiki: string | null
          nilai_n1: string | null
          nilai_n2: string | null
          nilai_n3: string | null
          nilai_n4: string | null
          percakapan_1: string | null
          percakapan_2: string | null
          percakapan_3: string | null
          percakapan_4: string | null
          percakapan_5: string | null
          percakapan_6: string | null
          selesai_di: string | null
          skrip_dibacakan: boolean
          status: string
          status_kerja: string | null
          tanggal: string
          unit_id: number | null
        }
        Insert: {
          alasan_n3?: string | null
          alasan_n4?: string | null
          dibuat_di?: string
          dibuat_oleh?: string | null
          dihapus_di?: string | null
          diperbarui_di?: string
          id?: number
          isu_menyangkut_atasan?: boolean
          kanal?: string | null
          kode?: string | null
          langkah_terakhir?: number
          masa_kerja?: string | null
          masukan_atasan_baik?: string | null
          masukan_atasan_perbaiki?: string | null
          masukan_unit_baik?: string | null
          masukan_unit_perbaiki?: string | null
          masukan_yhc_baik?: string | null
          masukan_yhc_perbaiki?: string | null
          nilai_n1?: string | null
          nilai_n2?: string | null
          nilai_n3?: string | null
          nilai_n4?: string | null
          percakapan_1?: string | null
          percakapan_2?: string | null
          percakapan_3?: string | null
          percakapan_4?: string | null
          percakapan_5?: string | null
          percakapan_6?: string | null
          selesai_di?: string | null
          skrip_dibacakan?: boolean
          status?: string
          status_kerja?: string | null
          tanggal?: string
          unit_id?: number | null
        }
        Update: {
          alasan_n3?: string | null
          alasan_n4?: string | null
          dibuat_di?: string
          dibuat_oleh?: string | null
          dihapus_di?: string | null
          diperbarui_di?: string
          id?: number
          isu_menyangkut_atasan?: boolean
          kanal?: string | null
          kode?: string | null
          langkah_terakhir?: number
          masa_kerja?: string | null
          masukan_atasan_baik?: string | null
          masukan_atasan_perbaiki?: string | null
          masukan_unit_baik?: string | null
          masukan_unit_perbaiki?: string | null
          masukan_yhc_baik?: string | null
          masukan_yhc_perbaiki?: string | null
          nilai_n1?: string | null
          nilai_n2?: string | null
          nilai_n3?: string | null
          nilai_n4?: string | null
          percakapan_1?: string | null
          percakapan_2?: string | null
          percakapan_3?: string | null
          percakapan_4?: string | null
          percakapan_5?: string | null
          percakapan_6?: string | null
          selesai_di?: string | null
          skrip_dibacakan?: boolean
          status?: string
          status_kerja?: string | null
          tanggal?: string
          unit_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "sesi_satu_satu_dibuat_oleh_fkey"
            columns: ["dibuat_oleh"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sesi_satu_satu_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "unit_kerja"
            referencedColumns: ["id"]
          },
        ]
      }
      sesi_skor: {
        Row: {
          alasan: string | null
          butir: string
          nilai: number | null
          sesi_id: number
        }
        Insert: {
          alasan?: string | null
          butir: string
          nilai?: number | null
          sesi_id: number
        }
        Update: {
          alasan?: string | null
          butir?: string
          nilai?: number | null
          sesi_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "sesi_skor_sesi_id_fkey"
            columns: ["sesi_id"]
            isOneToOne: false
            referencedRelation: "sesi_satu_satu"
            referencedColumns: ["id"]
          },
        ]
      }
      tahap: {
        Row: {
          alasan: string | null
          catatan: string | null
          dibuat_di: string
          id: number
          nama: string
          pekerjaan_id: number
          status: Database["public"]["Enums"]["status_tahap"]
          tanggal: string | null
          tanggal_mulai: string | null
          urutan: number
        }
        Insert: {
          alasan?: string | null
          catatan?: string | null
          dibuat_di?: string
          id?: never
          nama: string
          pekerjaan_id: number
          status?: Database["public"]["Enums"]["status_tahap"]
          tanggal?: string | null
          tanggal_mulai?: string | null
          urutan?: number
        }
        Update: {
          alasan?: string | null
          catatan?: string | null
          dibuat_di?: string
          id?: never
          nama?: string
          pekerjaan_id?: number
          status?: Database["public"]["Enums"]["status_tahap"]
          tanggal?: string | null
          tanggal_mulai?: string | null
          urutan?: number
        }
        Relationships: [
          {
            foreignKeyName: "tahap_pekerjaan_id_fkey"
            columns: ["pekerjaan_id"]
            isOneToOne: false
            referencedRelation: "pekerjaan"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tahap_pekerjaan_id_fkey"
            columns: ["pekerjaan_id"]
            isOneToOne: false
            referencedRelation: "view_persentase_pekerjaan"
            referencedColumns: ["pekerjaan_id"]
          },
        ]
      }
      ulang_tahun: {
        Row: {
          dibuat_di: string
          dibuat_oleh: string | null
          id: number
          jabatan: string | null
          nama_karyawan: string
          tanggal_lahir: string
          unit: string | null
        }
        Insert: {
          dibuat_di?: string
          dibuat_oleh?: string | null
          id?: number
          jabatan?: string | null
          nama_karyawan: string
          tanggal_lahir: string
          unit?: string | null
        }
        Update: {
          dibuat_di?: string
          dibuat_oleh?: string | null
          id?: number
          jabatan?: string | null
          nama_karyawan?: string
          tanggal_lahir?: string
          unit?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ulang_tahun_dibuat_oleh_fkey"
            columns: ["dibuat_oleh"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
        ]
      }
      unit_kerja: {
        Row: {
          aktif: boolean
          id: number
          kelompok: string
          nama: string
          urutan: number
        }
        Insert: {
          aktif?: boolean
          id?: number
          kelompok: string
          nama: string
          urutan: number
        }
        Update: {
          aktif?: boolean
          id?: number
          kelompok?: string
          nama?: string
          urutan?: number
        }
        Relationships: []
      }
    }
    Views: {
      view_persentase_pekerjaan: {
        Row: {
          hasil: Database["public"]["Enums"]["hasil_pekerjaan"] | null
          jenis: Database["public"]["Enums"]["jenis_pekerjaan"] | null
          pekerjaan_id: number | null
          pekerjaan_nama: string | null
          pembuat_id: string | null
          persentase: number | null
          privat: boolean | null
          status_persetujuan:
            | Database["public"]["Enums"]["status_persetujuan"]
            | null
          tahap_selesai: number | null
          tanggal_mulai: string | null
          tanggal_selesai: string | null
          total_tahap: number | null
        }
        Insert: {
          hasil?: Database["public"]["Enums"]["hasil_pekerjaan"] | null
          jenis?: Database["public"]["Enums"]["jenis_pekerjaan"] | null
          pekerjaan_id?: number | null
          pekerjaan_nama?: string | null
          pembuat_id?: string | null
          persentase?: never
          privat?: boolean | null
          status_persetujuan?:
            | Database["public"]["Enums"]["status_persetujuan"]
            | null
          tahap_selesai?: never
          tanggal_mulai?: string | null
          tanggal_selesai?: string | null
          total_tahap?: never
        }
        Update: {
          hasil?: Database["public"]["Enums"]["hasil_pekerjaan"] | null
          jenis?: Database["public"]["Enums"]["jenis_pekerjaan"] | null
          pekerjaan_id?: number | null
          pekerjaan_nama?: string | null
          pembuat_id?: string | null
          persentase?: never
          privat?: boolean | null
          status_persetujuan?:
            | Database["public"]["Enums"]["status_persetujuan"]
            | null
          tahap_selesai?: never
          tanggal_mulai?: string | null
          tanggal_selesai?: string | null
          total_tahap?: never
        }
        Relationships: [
          {
            foreignKeyName: "pekerjaan_pembuat_id_fkey"
            columns: ["pembuat_id"]
            isOneToOne: false
            referencedRelation: "profil"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      batalkan_klaim_pengingat: {
        Args: {
          p_hari_sebelum: number
          p_karyawan_id: number
          p_tanggal_target: string
        }
        Returns: undefined
      }
      batalkan_klaim_pengingat_pekerjaan: {
        Args: {
          p_menit_sebelum_pulang: number
          p_tanggal: string
          p_user_id: string
        }
        Returns: undefined
      }
      boleh_baca_gambar_follow_up: {
        Args: { p_nama: string }
        Returns: boolean
      }
      buat_kejadian_seri: {
        Args: {
          p_seri_id: number
          p_tanggal: string
          p_tanggal_berikutnya: string
        }
        Returns: number
      }
      buat_seri_dari_pekerjaan: {
        Args: {
          p_berakhir_pada: string
          p_frekuensi: Database["public"]["Enums"]["frekuensi_ulang"]
          p_hari_minggu: string[]
          p_interval_ulang: number
          p_jumlah_kejadian: number
          p_pekerjaan_id: number
          p_tanggal_berikutnya: string
        }
        Returns: number
      }
      cek_pengguna_berhak: { Args: never; Returns: boolean }
      generate_lowongan_slug: { Args: { p_judul: string }; Returns: string }
      hentikan_seri: { Args: { p_seri_id: number }; Returns: undefined }
      klaim_pengingat_pekerjaan_harian: { Args: never; Returns: Json }
      klaim_pengingat_ulang_tahun: { Args: never; Returns: Json }
      pemilik_gambar_follow_up: { Args: { p_nama: string }; Returns: boolean }
      rekap_sesi_satu_satu: {
        Args: {
          p_dari?: string | null
          p_kelompok?: string | null
          p_sampai?: string | null
          p_unit_id?: number | null
        }
        Returns: Json
      }
      test_pengingat_pekerjaan_harian: {
        Args: never
        Returns: {
          jumlah_pekerjaan: number
          user_id: string
        }[]
      }
      ubah_aturan_seri: {
        Args: {
          p_berakhir_pada?: string
          p_frekuensi?: Database["public"]["Enums"]["frekuensi_ulang"]
          p_hari_minggu?: string[]
          p_interval_ulang?: number
          p_jumlah_kejadian?: number
          p_seri_id: number
          p_tanggal_berikutnya?: string
          p_tanggal_mulai_seri_baru?: string
        }
        Returns: undefined
      }
      ubah_template_seri: {
        Args: {
          p_keterangan?: string
          p_lingkup?: Database["public"]["Enums"]["lingkup_kolaborasi"]
          p_nama?: string
          p_penanggung_jawab_id?: string
          p_pihak_kolaborator?: string
          p_privat?: boolean
          p_selisih_hari_selesai?: number
          p_seri_id: number
          p_template_tahap?: Json
        }
        Returns: undefined
      }
    }
    Enums: {
      frekuensi_ulang: "harian" | "mingguan" | "bulanan" | "tahunan"
      hasil_pekerjaan: "belum_mulai" | "selesai" | "tertunda" | "dibatalkan"
      jenis_kegiatan: "offline" | "online"
      jenis_pekerjaan: "harian" | "proyek" | "kolaborasi"
      lingkup_kolaborasi: "internal" | "eksternal"
      peran: "super_admin" | "hcm" | "karyawan"
      status_persetujuan:
        | "ditulis"
        | "menunggu_persetujuan"
        | "disetujui"
        | "dikembalikan"
      status_tahap:
        | "belum_mulai"
        | "sedang_jalan"
        | "tertunda"
        | "selesai"
        | "dibatalkan"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      frekuensi_ulang: ["harian", "mingguan", "bulanan", "tahunan"],
      hasil_pekerjaan: ["belum_mulai", "selesai", "tertunda", "dibatalkan"],
      jenis_kegiatan: ["offline", "online"],
      jenis_pekerjaan: ["harian", "proyek", "kolaborasi"],
      lingkup_kolaborasi: ["internal", "eksternal"],
      peran: ["super_admin", "hcm", "karyawan"],
      status_persetujuan: [
        "ditulis",
        "menunggu_persetujuan",
        "disetujui",
        "dikembalikan",
      ],
      status_tahap: [
        "belum_mulai",
        "sedang_jalan",
        "tertunda",
        "selesai",
        "dibatalkan",
      ],
    },
  },
} as const
