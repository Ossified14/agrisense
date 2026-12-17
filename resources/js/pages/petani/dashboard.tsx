import { Head, Link } from '@inertiajs/react';
import { ExternalLink, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';

type LaporanItem = {
    id: number;
    user_id: number;
    sensor_id: number;
    deskripsi_laporan: string;
    file_url: string | null;
    nama_file: string | null;
    created_at: string;
    sensor?: {
        id: number;
        nama_sensor: string;
        jenis_sensor: string;
        lokasi_lahan: string;
    };
};

type PetaniDashboardProps = {
    myReports: LaporanItem[];
};

export default function PetaniDashboard({ myReports }: PetaniDashboardProps) {
    return (
        <>
            <Head title="Dashboard Petani" />
            <div className="flex h-full flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight">
                            Dashboard Petani
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Daftar laporan kondisi lahan & sensor milik Anda.
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button asChild variant="outline">
                            <Link href="/sensors">Lihat Sensor</Link>
                        </Button>
                        <Button asChild>
                            <Link href="/laporans">Kelola Laporan</Link>
                        </Button>
                    </div>
                </div>

                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <FileText className="size-4" />
                            Laporan Saya ({myReports.length})
                        </CardTitle>
                        <CardDescription>
                            Menampilkan laporan yang Anda kirimkan.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        {myReports.length === 0 ? (
                            <p className="text-sm text-muted-foreground">
                                Belum ada laporan yang Anda buat.
                            </p>
                        ) : (
                            <div className="divide-y rounded-md border">
                                {myReports.map((item) => (
                                    <div
                                        key={item.id}
                                        className="flex flex-wrap items-center justify-between gap-2 p-3"
                                    >
                                        <div className="space-y-1">
                                            <p className="font-medium">
                                                {item.sensor?.nama_sensor ??
                                                    `Sensor #${item.sensor_id}`}
                                            </p>
                                            <p className="text-sm text-foreground/90">
                                                {item.deskripsi_laporan}
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                {new Date(
                                                    item.created_at,
                                                ).toLocaleDateString('id-ID')}
                                            </p>
                                        </div>
                                        {item.file_url && (
                                            <a
                                                href={item.file_url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center gap-1 text-xs font-medium text-primary underline underline-offset-4"
                                            >
                                                <ExternalLink className="size-3" />
                                                Lihat Bukti
                                            </a>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </>
    );
}

PetaniDashboard.layout = {
    breadcrumbs: [
        {
            title: 'Dashboard Petani',
            href: '/petani/dashboard',
        },
    ],
};
