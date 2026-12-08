export interface TeamMember {
    id: string;
    rawId?: string | number;
    name: string;
    avatar: string;
    role: string;
    department: string;
    designation: string;
    email: string;
    phone: string;
    status: 'Active' | 'On Leave' | 'Inactive' | 'Blocked' | 'Pending' | 'Invited';
    isBlocked?: boolean;
    blockReason?: string;
    blockedAt?: string;
    isDriver?: boolean;
    isVerified?: boolean;
    verificationStatus?: string | null;
    driverCompliance?: {
        license_number?: string | null;
        license_class?: string | null;
        license_expiry_date?: string | null;
        license_front_url?: string | null;
        license_back_url?: string | null;
        medical_card_number?: string | null;
        medical_card_expiry_date?: string | null;
        medical_card_url?: string | null;
        insurance_provider?: string | null;
        insurance_policy_number?: string | null;
        insurance_url?: string | null;
        rejection_reason?: string | null;
        has_uploaded_docs?: boolean;
    } | null;
    lastLogin: string;
    joinDate?: string;
    location: string;
    assignedVehicle: string;
    clearance: string;
    permissions?: string[];
    roleDetails?: any;
}

export interface RoleItem {
    id: string;
    rawId?: string | number;
    name: string;
    description: string;
    memberCount: number;
    badgeColor?: string;
    permissions: string[];
    isSystemDefault?: boolean;
}

export interface InvitationItem {
    id: string;
    rawId?: string | number;
    email: string;
    role: string;
    department: string;
    dateSent: string;
    status: 'Pending' | 'Accepted' | 'Expired';
    expires: string;
}

export interface ActivityLogItem {
    id: string;
    actor: string;
    avatar: string;
    action: string;
    target: string;
    timestamp: string;
    ip: string;
    type: 'Security' | 'Access' | 'Fleet' | 'System';
}
