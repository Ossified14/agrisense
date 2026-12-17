import { Moon, Sun } from 'lucide-react';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { Button } from '@/components/ui/button';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { useAppearance } from '@/hooks/use-appearance';
import type { BreadcrumbItem as BreadcrumbItemType } from '@/types';

export function AppSidebarHeader({
    breadcrumbs = [],
}: {
    breadcrumbs?: BreadcrumbItemType[];
}) {
    const { resolvedAppearance, updateAppearance } = useAppearance();
    const isDark = resolvedAppearance === 'dark';

    const toggleTheme = () => {
        updateAppearance(isDark ? 'light' : 'dark');
    };

    return (
        <header className="flex min-h-16 shrink-0 flex-wrap items-center justify-between gap-3 border-b border-sidebar-border/50 px-4 py-2 transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:min-h-12 md:px-6">
            <div className="flex min-w-0 items-center gap-2">
                <SidebarTrigger className="-ml-1 shrink-0" />
                <div className="min-w-0">
                    <p className="truncate text-sm font-semibold tracking-tight">
                        AgriSense – Monitoring Sensor Pertanian Kabupaten
                        Bandung
                    </p>
                    <Breadcrumbs breadcrumbs={breadcrumbs} />
                </div>
            </div>

            <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={toggleTheme}
                aria-label={
                    isDark ? 'Aktifkan Mode Terang' : 'Aktifkan Mode Gelap'
                }
                className="shrink-0"
            >
                {isDark ? (
                    <>
                        <Sun className="mr-1.5 size-4" />
                        <span className="hidden sm:inline">Mode Terang</span>
                    </>
                ) : (
                    <>
                        <Moon className="mr-1.5 size-4" />
                        <span className="hidden sm:inline">Mode Gelap</span>
                    </>
                )}
            </Button>
        </header>
    );
}
