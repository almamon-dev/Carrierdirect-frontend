import {
    Activity,
    ArrowLeftRight,
    ArrowUpRight,
    Bell,
    Building2,
    Calendar,
    CheckCircle2,
    CreditCard,
    Euro,
    FileBarChart,
    FileCheck,
    FileText,
    Landmark,
    LayoutDashboard,
    Link2,
    Map,
    MessageSquare,
    Package,
    Receipt,
    RotateCcw,
    Settings,
    ShieldCheck,
    ShoppingCart,
    Truck,
    UserCheck,
    UserCircle,
    Users,
    Wallet
} from 'lucide-react';

export interface NavItem {
    name: string;
    path: string;
    icon: any;
    permission?: string;
    ownerOnly?: boolean;
}

export interface NavGroupItem {
    category?: string;
    name?: string;
    path?: string;
    group?: string;
    icon: any;
    permission?: string;
    ownerOnly?: boolean;
    items?: NavItem[];
}

export const navigationMap: Record<string, any[]> = {
    'dashboard': [
        { name: 'Overview', path: '/dashboard', icon: LayoutDashboard },
        { name: 'Analytics', path: '/dashboard/analytics', icon: FileBarChart },
    ],

    'sales': [
        { category: 'Main Menu', name: 'Customers', path: '/sales/customers', icon: Users },
        { category: 'Main Menu', name: 'Quotations', path: '/sales/quotations', icon: FileText },
        { category: 'Main Menu', name: 'Orders', path: '/sales/orders', icon: ShoppingCart },
        { category: 'Main Menu', name: 'Invoices', path: '/sales/invoices', icon: Receipt },
        { category: 'Main Menu', name: 'Payments', path: '/sales/payments', icon: CreditCard },
        { category: 'Main Menu', name: 'Returns', path: '/sales/returns', icon: RotateCcw },
    ],

    'supplier': [
        { category: 'Main Menu', name: 'My Shipments', path: '/supplier/guest-workspace', icon: Truck, guestOnly: true },
        { category: 'Main Menu', name: 'Dashboard', path: '/supplier/dashboard', icon: LayoutDashboard },
        {
            category: 'Main Menu',
            group: 'Quotes',
            icon: FileText,
            permission: 'quotes.view',
            items: [
                { name: 'Available Requests', path: '/supplier/quotes/requests', icon: FileText, permission: 'quotes.view' },
                { name: 'My Quotes', path: '/supplier/quotes/my-quotes', icon: FileText, permission: 'quotes.view' },
                { name: 'Negotiations', path: '/supplier/quotes/negotiation', icon: FileText, permission: 'quotes.view' },
            ]
        },
        {
            category: 'Main Menu',
            group: 'Order Management',
            icon: Package,
            permission: 'orders.view',
            items: [
                { name: 'Active Jobs', path: '/supplier/orders/active-jobs', icon: Activity, permission: 'orders.view' },
                { name: 'Assign Driver', path: '/supplier/orders/assign-driver', icon: UserCheck, permission: 'orders.view' },
                { name: 'POD', path: '/supplier/orders/pod', icon: FileCheck, permission: 'orders.upload_pod' },
                { name: 'Completed', path: '/supplier/orders/completed', icon: CheckCircle2, permission: 'orders.view' },
            ]
        },
        {
            category: 'Main Menu',
            group: 'Availability',
            icon: Calendar,
            permission: 'fleet.view',
            items: [
                { name: 'Dashboard', path: '/supplier/availability/dashboard', icon: LayoutDashboard, permission: 'fleet.view' },
                { name: 'Service Areas', path: '/supplier/availability/routes', icon: Map, permission: 'fleet.track' },
                { name: 'Drivers', path: '/supplier/availability/drivers', icon: UserCircle, permission: 'fleet.manage_drivers' },
                { name: 'Vehicles', path: '/supplier/availability/vehicles', icon: Truck, permission: 'fleet.manage_vehicles' },
            ]
        },
        {
            category: 'Main Menu',
            group: 'Team Management',
            icon: Users,
            permission: 'team.view',
            items: [
                { name: 'Team Members', path: '/supplier/team', icon: UserCheck, permission: 'team.view' },
                { name: 'Subcontractors', path: '/supplier/team/subcontractors', icon: Building2, permission: 'team.view' },
            ]
        },
        {
            category: 'Main Menu',
            group: 'Finance',
            icon: Landmark,
            permission: 'finance.view_earnings',
            items: [
                { name: 'Wallet', path: '/supplier/wallet', icon: Wallet, permission: 'finance.view_earnings' },
                { name: 'Transactions', path: '/supplier/wallet/transactions', icon: ArrowLeftRight, permission: 'finance.view_earnings' },
                { name: 'Connected Account', path: '/supplier/wallet/connected-account', icon: Link2, permission: 'finance.view_earnings' },
                { name: 'Withdraw Funds', path: '/supplier/wallet/withdraw', icon: ArrowUpRight, permission: 'finance.view_earnings' },
                { name: 'Billing', path: '/supplier/finance/billing', icon: Receipt, permission: 'finance.view_earnings' },
                { name: 'Invoices', path: '/supplier/finance/invoices', icon: FileText, permission: 'finance.invoices' },
                { name: 'Payments', path: '/supplier/finance/payments', icon: CreditCard, permission: 'finance.invoices' },
            ]
        },
        { category: 'Main Menu', name: 'Subscription', path: '/supplier/subscription', icon: ShieldCheck, ownerOnly: true },
        { category: 'Main Menu', name: 'Payment Invoice', path: '/supplier/guest-invoice', icon: Receipt, guestOnly: true },
        { category: 'Main Menu', name: 'Notifications', path: '/supplier/notifications', icon: Bell },
        { category: 'Main Menu', name: 'Messages', path: '/supplier/messages', icon: MessageSquare },
        { category: 'Main Menu', name: 'Settings', path: '/supplier/settings', icon: Settings, permission: 'settings.company_profile' },
    ],
    'customer': [
        { category: 'Main Menu', name: 'Dashboard', path: '/customer/dashboard', icon: LayoutDashboard },
        {
            category: 'Main Menu',
            group: 'Quote Management',
            icon: FileText,
            items: [
                { name: 'My Requests', path: '/customer/quotes/create', icon: FileText },
                { name: 'Open Requests', path: '/customer/quotes/processing', icon: Activity },
                { name: 'Compare Quotes', path: '/customer/quotes/received', icon: FileText },
                { name: 'Negotiations', path: '/customer/quotes/negotiation', icon: FileText },
            ]
        },
        {
            category: 'Main Menu',
            group: 'Order Management',
            icon: Package,
            items: [
                { name: 'Orders', path: '/customer/orders', icon: Package },
                { name: 'Track Shipment', path: '/customer/orders/track', icon: Map },
            ]
        },
        {
            category: 'Main Menu',
            group: 'Finance',
            icon: Landmark,
            items: [
                { name: 'Billing', path: '/customer/finance/billing', icon: Receipt },
                { name: 'Invoices', path: '/customer/finance/invoices', icon: FileText },
                { name: 'Payments', path: '/customer/finance/payments', icon: CreditCard },
                { name: 'Pay Later Facility', path: '/customer/finance/pay-later', icon: Euro },
            ]
        },
        { category: 'Main Menu', name: 'Subscription', path: '/customer/subscription', icon: ShieldCheck },
        { category: 'Main Menu', name: 'Notifications', path: '/customer/notifications', icon: Bell },
        { category: 'Main Menu', name: 'Messages', path: '/customer/messages', icon: MessageSquare },
        { category: 'Main Menu', name: 'Settings', path: '/customer/settings', icon: Settings },
    ],
    'driver': [
        { category: 'Main Menu', name: 'Dashboard', path: '/driver/dashboard', icon: LayoutDashboard },
        { category: 'Main Menu', name: 'Shipments', path: '/driver/shipments', icon: Truck },
        { category: 'Main Menu', name: 'Messages', path: '/driver/chat', icon: MessageSquare },
        { category: 'Main Menu', name: 'Notifications', path: '/driver/notifications', icon: Bell },
        {
            category: 'Main Menu',
            group: 'Profile Settings',
            icon: UserCircle,
            items: [
                { name: 'Overview & Profile', path: '/driver/profile#general', icon: UserCircle },
                { name: 'Driver License & DOT', path: '/driver/profile#credentials', icon: ShieldCheck }
            ]
        },
    ],
};
