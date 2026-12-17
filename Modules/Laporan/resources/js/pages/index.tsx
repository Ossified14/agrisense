import { Head, usePage } from '@inertiajs/react';
import {
    ExternalLink,
    FileText,
    Loader2,
    Pencil,
    RefreshCw,
    Trash2,
} from 'lucide-react';
import { useRef, useState } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import type { Auth } from '@/types';

type SensorOption = {
    id: number;
    nama_sensor: string;
    jenis_sensor: string;
    lokasi_lahan: string;
};

type LaporanItem = {
    id: number;
    user_id: number;
    sensor_id: number;
    deskripsi_laporan: string;
    file_bukti: string | null;
    nama_file: string | null;
    file_url: string | null;
    created_at: string;
    user?: {
        id: number;
        name: string;
    };
    sensor?: SensorOption;
};

type LaporanIndexProps = {
    laporans: LaporanItem[];
    sensors: SensorOption[];
};

function getCsrfToken(): string {
    return (
        document
            .querySelector('meta[name="csrf-token"]')
            ?.getAttribute('content') ?? ''
    );
}

export default function LaporanIndex({
    laporans: initialLaporans,
    sensors,
}: LaporanIndexProps) {
    const { auth } = usePage<{ auth: Auth }>().props;
    const isAdmin = auth.user?.role === 'admin';
    const isPetani = auth.user?.role === 'petani';

    const [laporans, setLaporans] = useState<LaporanItem[]>(initialLaporans);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [sensorId, setSensorId] = useState<string>(
        sensors[0] ? String(sensors[0].id) : '',
    );
    const [deskripsiLaporan, setDeskripsiLaporan] = useState<string>('');
    const [fileBukti, setFileBukti] = useState<File | null>(null);
    const [errors, setErrors] = useState<Record<string, string[]>>({});
    const [statusMessage, setStatusMessage] = useState<string | null>(null);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [laporanToDelete, setLaporanToDelete] = useState<LaporanItem | null>(
        null,
    );
    const [deleting, setDeleting] = useState(false);

    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const resetForm = () => {
        setEditingId(null);
        setSensorId(sensors[0] ? String(sensors[0].id) : '');
        setDeskripsiLaporan('');
        setFileBukti(null);
        setErrors({});
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const handleRefresh = async () => {
        setRefreshing(true);
        setErrorMessage(null);
        try {
            const response = await fetch('/laporans', {
                headers: { Accept: 'application/json' },
            });
            if (!response.ok) {
                throw new Error('Gagal memuat ulang daftar laporan.');
            }
            const json = (await response.json()) as {
                laporans: LaporanItem[];
            };
            setLaporans(json.laporans);
        } catch (err) {
            setErrorMessage(
                err instanceof Error
                    ? err.message
                    : 'Terjadi kesalahan saat memuat data.',
            );
        } finally {
            setRefreshing(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSubmitting(true);
        setErrors({});
        setStatusMessage(null);
        setErrorMessage(null);

        const formData = new FormData();
        formData.append('sensor_id', sensorId);
        formData.append('deskripsi_laporan', deskripsiLaporan);
        if (fileBukti) {
            formData.append('file_bukti', fileBukti);
        }
        if (editingId !== null) {
            formData.append('_method', 'PUT');
        }

        const url = editingId !== null ? `/laporans/${editingId}` : '/laporans';

        try {
            const response = await fetch(url, {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': getCsrfToken(),
                },
                body: formData,
            });

            const json = (await response.json()) as {
                message?: string;
                laporan?: LaporanItem;
                errors?: Record<string, string[]>;
            };

            if (response.status === 422 && json.errors) {
                setErrors(json.errors);
                return;
            }

            if (!response.ok || !json.laporan) {
                setErrorMessage(json.message ?? 'Gagal menyimpan laporan.');
                return;
            }

            if (editingId !== null) {
                setLaporans((prev) =>
                    prev.map((item) =>
                        item.id === editingId ? json.laporan! : item,
                    ),
                );
            } else {
                setLaporans((prev) => [json.laporan!, ...prev]);
            }

            setStatusMessage(json.message ?? 'Laporan berhasil disimpan.');
            resetForm();
        } catch {
            setErrorMessage('Terjadi kesalahan jaringan saat mengirim data.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleEdit = (laporan: LaporanItem) => {
        setEditingId(laporan.id);
        setSensorId(String(laporan.sensor_id));
        setDeskripsiLaporan(laporan.deskripsi_laporan);
        setFileBukti(null);
        setErrors({});
        setStatusMessage(null);
        setErrorMessage(null);
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const confirmDelete = async () => {
        if (!laporanToDelete) return;
        setDeleting(true);
        setStatusMessage(null);
        setErrorMessage(null);

        try {
            const response = await fetch(`/laporans/${laporanToDelete.id}`, {
                method: 'DELETE',
                headers: {
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': getCsrfToken(),
                },
            });

            const json = (await response.json()) as { message?: string };

            if (!response.ok) {
                setErrorMessage(json.message ?? 'Gagal menghapus laporan.');
                return;
            }

            setLaporans((prev) =>
                prev.filter((item) => item.id !== laporanToDelete.id),
            );
            if (editingId === laporanToDelete.id) {
                resetForm();
            }
            setStatusMessage(json.message ?? 'Laporan berhasil dihapus.');
        } catch {
            setErrorMessage('Terjadi kesalahan jaringan saat menghapus data.');
        } finally {
            setDeleting(false);
            setLaporanToDelete(null);
        }
    };

    return (
        <>
            <Head title="Laporan Kondisi Lahan" />
            <div className="flex h-full flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight">
                            Laporan Kondisi Lahan
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            {isPetani
                                ? 'Kelola laporan kondisi lahan Anda secara real-time tanpa refresh.'
                                : 'Lihat dan kelola seluruh laporan dari petani (Admin).'}
                        </p>
                    </div>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={handleRefresh}
                        disabled={refreshing}
                    >
                        <RefreshCw
                            className={`mr-2 size-4 ${refreshing ? 'animate-spin' : ''}`}
                        />
                        Muat Ulang
                    </Button>
                </div>

                {statusMessage && (
                    <div className="rounded-md border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800 dark:border-green-900 dark:bg-green-950/50 dark:text-green-200">
                        {statusMessage}
                    </div>
                )}

                {errorMessage && (
                    <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-200">
                        {errorMessage}
                    </div>
                )}

                {isPetani && (
                    <Card>
                        <CardHeader>
                            <CardTitle>
                                {editingId !== null
                                    ? `Edit Laporan #${editingId}`
                                    : 'Buat Laporan Baru'}
                            </CardTitle>
                            <CardDescription>
                                Pilih sensor, tuliskan deskripsi kondisi, dan
                                unggah bukti (JPG/PNG/PDF, maks. 2MB).
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <form
                                onSubmit={handleSubmit}
                                noValidate
                                className="space-y-4"
                            >
                                <div className="space-y-2">
                                    <Label htmlFor="sensor_id">Sensor</Label>
                                    <select
                                        id="sensor_id"
                                        value={sensorId}
                                        onChange={(e) =>
                                            setSensorId(e.target.value)
                                        }
                                        required
                                        className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm text-foreground shadow-xs focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none"
                                    >
                                        <option value="" disabled>
                                            -- Pilih Sensor --
                                        </option>
                                        {sensors.map((sensor) => (
                                            <option
                                                key={sensor.id}
                                                value={sensor.id}
                                            >
                                                {sensor.nama_sensor} (
                                                {sensor.jenis_sensor} -{' '}
                                                {sensor.lokasi_lahan})
                                            </option>
                                        ))}
                                    </select>
                                    <InputError
                                        message={errors.sensor_id?.[0]}
                                    />
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="deskripsi_laporan">
                                        Deskripsi Kondisi
                                    </Label>
                                    <textarea
                                        id="deskripsi_laporan"
                                        rows={3}
                                        value={deskripsiLaporan}
                                        onChange={(e) =>
                                            setDeskripsiLaporan(e.target.value)
                                        }
                                        placeholder="Jelaskan kondisi tanaman, tanah, atau anomali sensor..."
                                        required
                                        className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none"
                                    />
                                    <InputError
                                        message={errors.deskripsi_laporan?.[0]}
                                    />
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="file_bukti">
                                        {editingId !== null
                                            ? 'File Bukti (Opsional saat edit, JPG/PNG/PDF maks. 2MB)'
                                            : 'File Bukti (Wajib, JPG/PNG/PDF maks. 2MB)'}
                                    </Label>
                                    <input
                                        ref={fileInputRef}
                                        id="file_bukti"
                                        type="file"
                                        accept=".jpg,.jpeg,.png,.pdf"
                                        onChange={(e) =>
                                            setFileBukti(
                                                e.target.files?.[0] ?? null,
                                            )
                                        }
                                        className="block w-full text-sm file:mr-4 file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-1.5 file:text-sm file:font-medium"
                                    />
                                    <InputError
                                        message={errors.file_bukti?.[0]}
                                    />
                                </div>

                                <div className="flex items-center gap-2 pt-1">
                                    <Button type="submit" disabled={submitting}>
                                        {submitting && (
                                            <Loader2 className="mr-2 size-4 animate-spin" />
                                        )}
                                        {submitting
                                            ? 'Menyimpan...'
                                            : editingId !== null
                                              ? 'Simpan Perubahan'
                                              : 'Kirim Laporan'}
                                    </Button>
                                    {editingId !== null && (
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={resetForm}
                                        >
                                            Batal Edit
                                        </Button>
                                    )}
                                </div>
                            </form>
                        </CardContent>
                    </Card>
                )}

                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <FileText className="size-4" />
                            Daftar Laporan ({laporans.length})
                        </CardTitle>
                        <CardDescription>
                            {isAdmin
                                ? 'Menampilkan seluruh laporan petani.'
                                : 'Menampilkan laporan yang Anda buat.'}
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        {laporans.length === 0 ? (
                            <p className="py-8 text-center text-sm text-muted-foreground">
                                Belum ada laporan.
                            </p>
                        ) : (
                            <div className="divide-y rounded-md border">
                                {laporans.map((laporan) => (
                                    <div
                                        key={laporan.id}
                                        className="flex flex-wrap items-start justify-between gap-4 p-4"
                                    >
                                        <div className="min-w-0 flex-1 space-y-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="font-medium">
                                                    {laporan.sensor
                                                        ?.nama_sensor ??
                                                        `Sensor #${laporan.sensor_id}`}
                                                </span>
                                                {laporan.sensor && (
                                                    <span className="rounded-full bg-secondary px-2 py-0.5 text-xs">
                                                        {
                                                            laporan.sensor
                                                                .lokasi_lahan
                                                        }
                                                    </span>
                                                )}
                                                {isAdmin && laporan.user && (
                                                    <span className="text-xs text-muted-foreground">
                                                        oleh {laporan.user.name}
                                                    </span>
                                                )}
                                            </div>
                                            <p className="break-words text-sm text-foreground/90">
                                                {laporan.deskripsi_laporan}
                                            </p>
                                            <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                                                <span>
                                                    {new Date(
                                                        laporan.created_at,
                                                    ).toLocaleDateString(
                                                        'id-ID',
                                                    )}
                                                </span>
                                                {laporan.file_url && (
                                                    <a
                                                        href={laporan.file_url}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="inline-flex items-center gap-1 font-medium text-primary underline underline-offset-4"
                                                    >
                                                        <ExternalLink className="size-3" />
                                                        Lihat Bukti
                                                        {laporan.nama_file
                                                            ? ` (${laporan.nama_file})`
                                                            : ''}
                                                    </a>
                                                )}
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-2">
                                            {isPetani && (
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() =>
                                                        handleEdit(laporan)
                                                    }
                                                >
                                                    <Pencil className="mr-1 size-3.5" />
                                                    Edit
                                                </Button>
                                            )}
                                            {(isAdmin ||
                                                laporan.user_id ===
                                                    auth.user?.id) && (
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="destructive"
                                                    onClick={() =>
                                                        setLaporanToDelete(
                                                            laporan,
                                                        )
                                                    }
                                                >
                                                    <Trash2 className="mr-1 size-3.5" />
                                                    Hapus
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>

            <Dialog
                open={laporanToDelete !== null}
                onOpenChange={(open) => {
                    if (!open) setLaporanToDelete(null);
                }}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Konfirmasi Hapus Laporan</DialogTitle>
                        <DialogDescription>
                            Apakah Anda yakin ingin menghapus laporan ini? File
                            bukti terkait juga akan dihapus permanen.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setLaporanToDelete(null)}
                            disabled={deleting}
                        >
                            Batal
                        </Button>
                        <Button
                            type="button"
                            variant="destructive"
                            onClick={confirmDelete}
                            disabled={deleting}
                        >
                            {deleting && (
                                <Loader2 className="mr-2 size-4 animate-spin" />
                            )}
                            {deleting ? 'Menghapus...' : 'Ya, Hapus'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

LaporanIndex.layout = {
    breadcrumbs: [
        {
            title: 'Laporan',
            href: '/laporans',
        },
    ],
};
