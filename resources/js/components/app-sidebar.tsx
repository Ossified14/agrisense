import { Link, router, usePage } from '@inertiajs/react';
import {
    Activity,
    FileText,
    LayoutGrid,
    LogOut,
    PlusCircle,
    UserCog,
} from 'lucide-react';
import AppLogo from '@/components/app-logo';
import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';
import { dashboard, logout } from '@/routes';
import { edit as editProfile } from '@/routes/profile';
import type { Auth, NavItem } from '@/types';

export function AppSidebar() {
    const { auth } = usePage<{ auth: Auth }>().props;
    const isAdmin = auth.user?.role === 'admin';

    const mainNavItems: NavItem[] = [
        {
            title: 'Dashboard',
            href: isAdmin ? '/admin/dashboard' : '/petani/dashboard',
            icon: LayoutGrid,
        },
        {
            title: 'Sensor',
            href: '/sensors',
            icon: Activity,
        },
        ...(isAdmin
            ? [
                  {
                      title: 'Tambah Sensor',
                      href: '/sensors/create',
                      icon: PlusCircle,
                  },
              ]
            : []),
        {
            title: 'Laporan',
            href: '/laporans',
            icon: FileText,
        },
        {
            title: 'Profile',
            href: editProfile(),
            icon: UserCog,
        },
    ];

    return (
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" asChild>
                            <Link href={dashboard()} prefetch>
                                <AppLogo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent>
                <nav aria-label="Navigasi Utama">
                    <NavMain items={mainNavItems} />
                </nav>
            </SidebarContent>

            <SidebarFooter>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton asChild>
                            <Link
                                href={logout()}
                                method="post"
                                as="button"
                                onClick={() => router.flushAll()}
                                className="w-full"
                            >
                                <LogOut />
                                <span>Logout</span>
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
