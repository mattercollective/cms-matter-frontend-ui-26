import React, { createContext, useState, useContext, useEffect, useCallback, useMemo } from 'react';
import { authMe, login as apiLogin, logout as apiLogout } from '../api/login';
import type { ProfileResult } from "@/api/data";

export interface AuthContextType {
    profile: ProfileResult | null;
    isAuthenticated: boolean;
    // OTP-based login now takes an email + token
    login: (email: string, token: string) => Promise<boolean>;
    logout: () => Promise<void>;
    loading: boolean;
}

// Create the AuthContext with an undefined default to enforce usage within provider
const AuthContext = createContext<AuthContextType | undefined>(undefined);

type AuthProviderProps = {
    children: React.ReactNode;
};

export function AuthProvider({ children }: AuthProviderProps) {
    const [profile, setProfile] = useState<ProfileResult | null>(null);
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
                    setProfile(res.data as ProfileResult);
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

    const handleLogin = useCallback(async (email: string, token: string): Promise<boolean> => {
        setLoading(true);
        try {
            const res = await apiLogin({ email, token });
            if (!res.ok) {
                setProfile(null);
                return false;
            }
            const me = await authMe();
            if (me.ok && me.data) {
                setProfile(me.data as ProfileResult);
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
    }, []);

    const handleLogout = useCallback(async () => {
        try {
            await apiLogout();
        } catch (e) {
            // ignore errors; we still clear local state
        } finally {
            setProfile(null);
        }
    }, []);

    const value: AuthContextType = useMemo(() => ({
        profile,
        isAuthenticated: !!profile,
        login: handleLogin,
        logout: handleLogout,
        loading,
    }), [profile, loading, handleLogin, handleLogout]);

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