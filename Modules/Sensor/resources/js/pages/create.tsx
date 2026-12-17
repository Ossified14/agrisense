import { Head, Link, useForm } from '@inertiajs/react';
import { Loader2 } from 'lucide-react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function SensorCreate() {
    const { data, setData, post, processing, errors } = useForm({
        nama_sensor: '',
        jenis_sensor: '',
        lokasi_lahan: '',
        deskripsi: '',
        ambang_batas: '',
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/sensors');
    };

    return (
        <>
            <Head title="Tambah Sensor" />
            <div className="flex h-full flex-1 flex-col gap-6 p-4 md:p-6">
                <Card className="max-w-2xl">
                    <CardHeader>
                        <CardTitle>Tambah Sensor Baru</CardTitle>
                        <CardDescription>
                            Daftarkan perangkat sensor pertanian baru ke sistem
                            AgriSense.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={submit} noValidate className="space-y-4">
                            <div className="space-y-2">
                                <Label htmlFor="nama_sensor">Nama Sensor</Label>
                                <Input
                                    id="nama_sensor"
                                    value={data.nama_sensor}
                                    onChange={(e) =>
                                        setData('nama_sensor', e.target.value)
                                    }
                                    placeholder="Contoh: Sensor Kelembaban Blok A"
                                    required
                                />
                                <InputError message={errors.nama_sensor} />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="jenis_sensor">
                                    Jenis Sensor
                                </Label>
                                <Input
                                    id="jenis_sensor"
                                    value={data.jenis_sensor}
                                    onChange={(e) =>
                                        setData('jenis_sensor', e.target.value)
                                    }
                                    placeholder="Contoh: Kelembaban Tanah, Suhu, pH"
                                    required
                                />
                                <InputError message={errors.jenis_sensor} />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="lokasi_lahan">
                                    Lokasi Lahan
                                </Label>
                                <Input
                                    id="lokasi_lahan"
                                    value={data.lokasi_lahan}
                                    onChange={(e) =>
                                        setData('lokasi_lahan', e.target.value)
                                    }
                                    placeholder="Contoh: Blok A - Greenhouse 1"
                                    required
                                />
                                <InputError message={errors.lokasi_lahan} />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="ambang_batas">
                                    Ambang Batas (Opsional)
                                </Label>
                                <Input
                                    id="ambang_batas"
                                    type="number"
                                    value={data.ambang_batas}
                                    onChange={(e) =>
                                        setData('ambang_batas', e.target.value)
                                    }
                                    placeholder="Contoh: 40"
                                />
                                <InputError message={errors.ambang_batas} />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="deskripsi">
                                    Deskripsi (Opsional)
                                </Label>
                                <textarea
                                    id="deskripsi"
                                    rows={3}
                                    value={data.deskripsi}
                                    onChange={(e) =>
                                        setData('deskripsi', e.target.value)
                                    }
                                    placeholder="Catatan penempatan atau kalibrasi sensor..."
                                    className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none"
                                />
                                <InputError message={errors.deskripsi} />
                            </div>

                            <div className="flex items-center gap-2 pt-2">
                                <Button type="submit" disabled={processing}>
                                    {processing && (
                                        <Loader2 className="mr-2 size-4 animate-spin" />
                                    )}
                                    {processing
                                        ? 'Menyimpan...'
                                        : 'Simpan Sensor'}
                                </Button>
                                <Button asChild variant="outline">
                                    <Link href="/sensors">Batal</Link>
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            </div>
        </>
    );
}

SensorCreate.layout = {
    breadcrumbs: [
        { title: 'Sensor', href: '/sensors' },
        { title: 'Tambah Sensor', href: '/sensors/create' },
    ],
};
