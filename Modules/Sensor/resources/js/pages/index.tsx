import { Head, Link, router, usePage } from '@inertiajs/react';
import { Eye, Loader2, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useState } from 'react';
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
import { Input } from '@/components/ui/input';
import type { Auth } from '@/types';

type SensorItem = {
    id: number;
    nama_sensor: string;
    jenis_sensor: string;
    lokasi_lahan: string;
    deskripsi: string | null;
    ambang_batas: number | null;
    created_at: string;
};

type PaginationLink = {
    url: string | null;
    label: string;
    active: boolean;
};

type PaginatedSensors = {
    data: SensorItem[];
    links: PaginationLink[];
    current_page: number;
    last_page: number;
    total: number;
    from: number | null;
    to: number | null;
};

type SensorIndexProps = {
    sensors: PaginatedSensors;
    filters: {
        search: string;
    };
};

export default function SensorIndex({ sensors, filters }: SensorIndexProps) {
    const { auth, flash } = usePage<{
        auth: Auth;
        flash?: { success?: string; error?: string };
    }>().props;
    const isAdmin = auth.user?.role === 'admin';

    const [search, setSearch] = useState(filters.search ?? '');
    const [sensorToDelete, setSensorToDelete] = useState<SensorItem | null>(
        null,
    );
    const [deleting, setDeleting] = useState(false);

    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault();
        router.get(
            '/sensors',
            search.trim() ? { search: search.trim() } : {},
            { preserveState: true, replace: true },
        );
    };

    const handleResetSearch = () => {
        setSearch('');
        router.get('/sensors', {}, { preserveState: true, replace: true });
    };

    const confirmDelete = () => {
        if (!sensorToDelete) return;
        setDeleting(true);
        router.delete(`/sensors/${sensorToDelete.id}`, {
            onFinish: () => {
                setDeleting(false);
                setSensorToDelete(null);
            },
        });
    };

    return (
        <>
            <Head title="Daftar Sensor" />
            <div className="flex h-full flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight">
                            Daftar Sensor
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Monitoring data sensor pertanian AgriSense.
                        </p>
                    </div>
                    {isAdmin && (
                        <Button asChild>
                            <Link href="/sensors/create">
                                <Plus className="mr-2 size-4" />
                                Tambah Sensor
                            </Link>
                        </Button>
                    )}
                </div>

                {flash?.success && (
                    <div className="rounded-md border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800 dark:border-green-900 dark:bg-green-950/50 dark:text-green-200">
                        {flash.success}
                    </div>
                )}

                <Card>
                    <CardHeader>
                        <CardTitle>Data Sensor ({sensors.total})</CardTitle>
                        <CardDescription>
                            Cari berdasarkan nama sensor atau jenis sensor.
                        </CardDescription>
                        <form
                            onSubmit={handleSearch}
                            className="mt-2 flex flex-wrap items-center gap-2"
                        >
                            <div className="relative flex-1 min-w-[220px] max-w-sm">
                                <Search className="absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
                                <Input
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Cari nama atau jenis sensor..."
                                    className="pl-8"
                                />
                            </div>
                            <Button type="submit" variant="secondary">
                                Cari
                            </Button>
                            {filters.search && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    onClick={handleResetSearch}
                                >
                                    Reset
                                </Button>
                            )}
                        </form>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        {sensors.data.length === 0 ? (
                            <p className="py-8 text-center text-sm text-muted-foreground">
                                Tidak ada data sensor yang ditemukan.
                            </p>
                        ) : (
                            <div className="overflow-x-auto rounded-md border">
                                <table className="w-full min-w-[640px] text-left text-sm">
                                    <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                                        <tr>
                                            <th className="px-4 py-3 font-medium">
                                                Nama Sensor
                                            </th>
                                            <th className="px-4 py-3 font-medium">
                                                Jenis
                                            </th>
                                            <th className="px-4 py-3 font-medium">
                                                Lokasi Lahan
                                            </th>
                                            <th className="px-4 py-3 font-medium">
                                                Ambang Batas
                                            </th>
                                            <th className="px-4 py-3 text-right font-medium">
                                                Aksi
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {sensors.data.map((sensor) => (
                                            <tr
                                                key={sensor.id}
                                                className="hover:bg-muted/30"
                                            >
                                                <td className="px-4 py-3 font-medium">
                                                    {sensor.nama_sensor}
                                                </td>
                                                <td className="px-4 py-3 text-muted-foreground">
                                                    {sensor.jenis_sensor}
                                                </td>
                                                <td className="px-4 py-3 text-muted-foreground">
                                                    {sensor.lokasi_lahan}
                                                </td>
                                                <td className="px-4 py-3 text-muted-foreground">
                                                    {sensor.ambang_batas ?? '-'}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <div className="flex items-center justify-end gap-2">
                                                        <Button
                                                            asChild
                                                            size="sm"
                                                            variant="ghost"
                                                        >
                                                            <Link
                                                                href={`/sensors/${sensor.id}`}
                                                            >
                                                                <Eye className="mr-1 size-3.5" />
                                                                Detail
                                                            </Link>
                                                        </Button>
                                                        {isAdmin && (
                                                            <>
                                                                <Button
                                                                    asChild
                                                                    size="sm"
                                                                    variant="outline"
                                                                >
                                                                    <Link
                                                                        href={`/sensors/${sensor.id}/edit`}
                                                                    >
                                                                        <Pencil className="mr-1 size-3.5" />
                                                                        Edit
                                                                    </Link>
                                                                </Button>
                                                                <Button
                                                                    size="sm"
                                                                    variant="destructive"
                                                                    onClick={() =>
                                                                        setSensorToDelete(
                                                                            sensor,
                                                                        )
                                                                    }
                                                                >
                                                                    <Trash2 className="mr-1 size-3.5" />
                                                                    Hapus
                                                                </Button>
                                                            </>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {sensors.last_page > 1 && (
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                                <p className="text-xs text-muted-foreground">
                                    Menampilkan {sensors.from ?? 0} -{' '}
                                    {sensors.to ?? 0} dari {sensors.total} data
                                </p>
                                <div className="flex flex-wrap items-center gap-1">
                                    {sensors.links.map((link, idx) => (
                                        <Button
                                            key={idx}
                                            size="sm"
                                            variant={
                                                link.active
                                                    ? 'default'
                                                    : 'outline'
                                            }
                                            disabled={!link.url}
                                            onClick={() => {
                                                if (link.url) {
                                                    router.get(
                                                        link.url,
                                                        {},
                                                        { preserveState: true },
                                                    );
                                                }
                                            }}
                                            dangerouslySetInnerHTML={{
                                                __html: link.label,
                                            }}
                                        />
                                    ))}
                                </div>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>

            <Dialog
                open={sensorToDelete !== null}
                onOpenChange={(open) => {
                    if (!open) setSensorToDelete(null);
                }}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Konfirmasi Hapus Sensor</DialogTitle>
                        <DialogDescription>
                            Apakah Anda yakin ingin menghapus sensor{' '}
                            <span className="font-semibold text-foreground">
                                {sensorToDelete?.nama_sensor}
                            </span>
                            ? Tindakan ini tidak dapat dibatalkan.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setSensorToDelete(null)}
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

SensorIndex.layout = {
    breadcrumbs: [
        {
            title: 'Sensor',
            href: '/sensors',
        },
    ],
};
