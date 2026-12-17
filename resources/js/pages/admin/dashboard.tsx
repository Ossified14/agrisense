import { Head, Link } from '@inertiajs/react';
import { Activity, FileText, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';

type AdminDashboardProps = {
    totalSensors: number;
    totalLaporan: number;
};

export default function AdminDashboard({
    totalSensors,
    totalLaporan,
}: AdminDashboardProps) {
    return (
        <>
            <Head title="Dashboard Admin" />
            <div className="flex h-full flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight">
                            Dashboard Admin
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Ringkasan monitoring sensor pertanian dan seluruh
                            laporan petani.
                        </p>
                    </div>
                    <Button asChild>
                        <Link href="/sensors/create">
                            <Plus className="mr-2 size-4" />
                            Tambah Sensor
                        </Link>
                    </Button>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">
                                Total Sensor
                            </CardTitle>
                            <Activity className="size-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-3xl font-bold">
                                {totalSensors}
                            </div>
                            <CardDescription className="mt-1">
                                Total perangkat sensor terdaftar di database.
                            </CardDescription>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">
                                Total Laporan
                            </CardTitle>
                            <FileText className="size-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-3xl font-bold">
                                {totalLaporan}
                            </div>
                            <CardDescription className="mt-1">
                                Total laporan kondisi lahan terdaftar di
                                database.
                            </CardDescription>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </>
    );
}

AdminDashboard.layout = {
    breadcrumbs: [
        {
            title: 'Dashboard Admin',
            href: '/admin/dashboard',
        },
    ],
};
