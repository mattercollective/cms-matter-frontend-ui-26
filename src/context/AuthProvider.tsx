import React, { createContext, useState, useContext, useEffect } from 'react';
import { authMe, login as apiLogin } from '../api/api';

export interface Organization {
    id: string;
    name: string;
    created_at: Date;
    updated_at: Date;
    parent: Organization | null;
    children: Organization[];
}

export interface Profile {
    id: string;
    email: string;
    name: string;
    is_admin: boolean;
    created_at: Date;
    updated_at: Date;
    organizations: Organization[];
}

export interface AuthContextType {
    profile: Profile | null;
    isAuthenticated: boolean;
    login: (email: string, password: string) => Promise<boolean>;
    logout: () => void;
    loading: boolean;
}

// Create the AuthContext with an undefined default to enforce usage within provider
const AuthContext = createContext<AuthContextType | undefined>(undefined);

type AuthProviderProps = {
    children: React.ReactNode;
};

export function AuthProvider({ children }: AuthProviderProps) {
    const [profile, setProfile] = useState<Profile | null>(null);
    const [loading, setLoading] = useState<boolean>(true);

    // Check existing session on mount
    useEffect(() => {
        let isMounted = true;
        (async () => {
            setLoading(true);
            const res = await authMe();
            if (isMounted) {
                if (res.ok && res.data) {
                    // Assuming API returns a profile-like object in res.data
                    setProfile(res.data as Profile);
                } else {
                    setProfile(null);
                }
                setLoading(false);
            }
        })();
        return () => {
            isMounted = false;
        };
    }, []);

    const handleLogin = async (email: string, password: string): Promise<boolean> => {
        setLoading(true);
        try {
            const res = await apiLogin({ email, password });
            if (!res.ok) {
                setProfile(null);
                return false;
            }
            const me = await authMe();
            if (me.ok && me.data) {
                setProfile(me.data as Profile);
                return true;
            }
            setProfile(null);
            return false;
        } catch (e) {
            setProfile(null);
            return false;
        } finally {
            setLoading(false);
        }
    };

    const handleLogout = () => {
        // TODO: call logout API when available
        setProfile(null);
    };

    const value: AuthContextType = {
        profile,
        isAuthenticated: !!profile,
        login: handleLogin,
        logout: handleLogout,
        loading,
    };

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = (): AuthContextType => {
    const ctx = useContext(AuthContext);
    if (ctx === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return ctx;
};

export { AuthContext };