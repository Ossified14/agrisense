import { Head, Link, usePage } from '@inertiajs/react';
import { Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import type { Auth } from '@/types';

type SensorData = {
    id: number;
    nama_sensor: string;
    jenis_sensor: string;
    lokasi_lahan: string;
    deskripsi: string | null;
    ambang_batas: number | null;
};

type SensorShowProps = {
    sensor: SensorData;
};

export default function SensorShow({ sensor }: SensorShowProps) {
    const { auth } = usePage<{ auth: Auth }>().props;
    const isAdmin = auth.user?.role === 'admin';

    return (
        <>
            <Head title={`Detail Sensor - ${sensor.nama_sensor}`} />
            <div className="flex h-full flex-1 flex-col gap-6 p-4 md:p-6">
                <Card className="max-w-2xl">
                    <CardHeader>
                        <CardTitle>{sensor.nama_sensor}</CardTitle>
                        <CardDescription>
                            Detail informasi sensor pertanian.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                            <div>
                                <dt className="text-muted-foreground">
                                    Jenis Sensor
                                </dt>
                                <dd className="font-medium">
                                    {sensor.jenis_sensor}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-muted-foreground">
                                    Lokasi Lahan
                                </dt>
                                <dd className="font-medium">
                                    {sensor.lokasi_lahan}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-muted-foreground">
                                    Ambang Batas
                                </dt>
                                <dd className="font-medium">
                                    {sensor.ambang_batas ?? '-'}
                                </dd>
                            </div>
                            <div className="sm:col-span-2">
                                <dt className="text-muted-foreground">
                                    Deskripsi
                                </dt>
                                <dd className="font-medium">
                                    {sensor.deskripsi || '-'}
                                </dd>
                            </div>
                        </dl>

                        <div className="flex items-center gap-2 pt-2">
                            <Button asChild variant="outline">
                                <Link href="/sensors">Kembali</Link>
                            </Button>
                            {isAdmin && (
                                <Button asChild>
                                    <Link href={`/sensors/${sensor.id}/edit`}>
                                        <Pencil className="mr-1.5 size-4" />
                                        Edit Sensor
                                    </Link>
                                </Button>
                            )}
                        </div>
                    </CardContent>
                </Card>
            </div>
        </>
    );
}

SensorShow.layout = {
    breadcrumbs: [
        { title: 'Sensor', href: '/sensors' },
        { title: 'Detail Sensor', href: '#' },
    ],
};
