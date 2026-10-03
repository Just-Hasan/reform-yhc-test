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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      kategori: {
        Row: {
          dibuat_di: string
          dibuat_oleh: string | null
          id: number
          nama: string
          deskripsi: string | null
          color: string | null
        }
        Insert: {
          dibuat_di?: string
          dibuat_oleh?: string | null
          id?: never
          nama: string
          deskripsi?: string | null
          color?: string | null
        }
        Update: {
          dibuat_di?: string
          dibuat_oleh?: string | null
          id?: never
          nama?: string
          deskripsi?: string | null
          color?: string | null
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
      pekerjaan: {
        Row: {
          alasan: string | null
          catatan_persetujuan: string | null
          dibuat_di: string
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
          status_persetujuan: Database["public"]["Enums"]["status_persetujuan"]
          tanggal: string
          tanggal_harapan: string | null
          tanggal_selesai: string | null
        }
        Insert: {
          alasan?: string | null
          catatan_persetujuan?: string | null
          dibuat_di?: string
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
          status_persetujuan?: Database["public"]["Enums"]["status_persetujuan"]
          tanggal: string
          tanggal_harapan?: string | null
          tanggal_selesai?: string | null
        }
        Update: {
          alasan?: string | null
          catatan_persetujuan?: string | null
          dibuat_di?: string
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
          status_persetujuan?: Database["public"]["Enums"]["status_persetujuan"]
          tanggal?: string
          tanggal_harapan?: string | null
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
      tahap: {
        Row: {
          alasan: string | null
          dibuat_di: string
          id: number
          nama: string
          catatan: string | null
          pekerjaan_id: number
          status: Database["public"]["Enums"]["status_tahap"]
          tanggal: string | null
          tanggal_mulai: string | null
          urutan: number
        }
        Insert: {
          alasan?: string | null
          dibuat_di?: string
          id?: never
          nama: string
          catatan?: string | null
          pekerjaan_id: number
          status?: Database["public"]["Enums"]["status_tahap"]
          tanggal?: string | null
          tanggal_mulai?: string | null
          urutan?: number
        }
        Update: {
          alasan?: string | null
          dibuat_di?: string
          id?: never
          nama?: string
          catatan?: string | null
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
          nama_karyawan: string
          jabatan: string | null
          unit: string | null
          tanggal_lahir: string
        }
        Insert: {
          dibuat_di?: string
          dibuat_oleh?: string | null
          id?: never
          nama_karyawan: string
          jabatan?: string | null
          unit?: string | null
          tanggal_lahir: string
        }
        Update: {
          dibuat_di?: string
          dibuat_oleh?: string | null
          id?: never
          nama_karyawan?: string
          jabatan?: string | null
          unit?: string | null
          tanggal_lahir?: string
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
      kegiatan: {
        Row: {
          dibuat_di: string
          dibuat_oleh: string | null
          deskripsi: string | null
          diperbarui_di: string
          frekuensi: Database["public"]["Enums"]["frekuensi_ulang"] | null
          hari_minggu: string[] | null
          id: number
          induk_id: number | null
          interval_ulang: number | null
          jam_mulai: string
          jam_selesai: string
          jumlah_kejadian: number | null
          jenis: Database["public"]["Enums"]["jenis_kegiatan"]
          link_online: string | null
          lokasi: string | null
          nama: string
          pengecualian: string[]
          berulang: boolean
          tanggal: string
          tanggal_asli: string | null
          berakhir_pada: string | null
        }
        Insert: {
          dibuat_di?: string
          dibuat_oleh?: string | null
          deskripsi?: string | null
          diperbarui_di?: string
          frekuensi?: Database["public"]["Enums"]["frekuensi_ulang"] | null
          hari_minggu?: string[] | null
          id?: never
          induk_id?: number | null
          interval_ulang?: number | null
          jam_mulai: string
          jam_selesai: string
          jumlah_kejadian?: number | null
          jenis?: Database["public"]["Enums"]["jenis_kegiatan"]
          link_online?: string | null
          lokasi?: string | null
          nama: string
          pengecualian?: string[]
          berulang?: boolean
          tanggal: string
          tanggal_asli?: string | null
          berakhir_pada?: string | null
        }
        Update: {
          dibuat_di?: string
          dibuat_oleh?: string | null
          deskripsi?: string | null
          diperbarui_di?: string
          frekuensi?: Database["public"]["Enums"]["frekuensi_ulang"] | null
          hari_minggu?: string[] | null
          id?: never
          induk_id?: number | null
          interval_ulang?: number | null
          jam_mulai?: string
          jam_selesai?: string
          jumlah_kejadian?: number | null
          jenis?: Database["public"]["Enums"]["jenis_kegiatan"]
          link_online?: string | null
          lokasi?: string | null
          nama?: string
          pengecualian?: string[]
          berulang?: boolean
          tanggal?: string
          tanggal_asli?: string | null
          berakhir_pada?: string | null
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
    }
    Views: {
      view_persentase_pekerjaan: {
        Row: {
          hasil: Database["public"]["Enums"]["hasil_pekerjaan"] | null
          jenis: Database["public"]["Enums"]["jenis_pekerjaan"] | null
          pekerjaan_id: number | null
          pekerjaan_nama: string | null
          persentase: number | null
          privat: boolean | null
          status_persetujuan:
            | Database["public"]["Enums"]["status_persetujuan"]
            | null
          tahap_selesai: number | null
          total_tahap: number | null
          pembuat_id: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      hasil_pekerjaan: "belum_mulai"|"selesai" | "tertunda" | "dibatalkan"
      jenis_kegiatan: "offline" | "online"
      jenis_pekerjaan: "harian" | "proyek" | "kolaborasi"
      lingkup_kolaborasi: "internal" | "eksternal"
      peran: "super_admin" | "hcm" | "karyawan"
      frekuensi_ulang: "harian" | "mingguan" | "bulanan" | "tahunan"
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
  public: {
    Enums: {
      hasil_pekerjaan: ["belum_mulai","selesai", "tertunda", "dibatalkan"],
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
