'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type { Liff } from '@line/liff';
import { UserProfile } from '@/types';
import { supabase } from '@/lib/supabase';
import { isBuiltinSuperAdmin } from '@/lib/memberIdentity';

interface LiffContextType {
  liff: Liff | null;
  profile: UserProfile | null;
  lineProfile: { userId: string; displayName: string; pictureUrl?: string } | null;
  isLoggedIn: boolean;
  isRegistered: boolean;
  isLoading: boolean;
  error: string | null;
  isMockMode: boolean;
  refetchProfile: () => Promise<void>;
  updateRole: (newRole: UserProfile['role']) => void;
  updateProfilePicture: (pictureUrl: string) => void;
  loginWithLine: () => void;
  loginWithCredentials: (user: string, pass: string) => Promise<{ ok: boolean; error?: string }>;
  switchProfile: (user: UserProfile) => void;
  logout: () => void;
}

const LiffContext = createContext<LiffContextType>({
  liff: null,
  profile: null,
  lineProfile: null,
  isLoggedIn: false,
  isRegistered: false,
  isLoading: true,
  error: null,
  isMockMode: true,
  refetchProfile: async () => {},
  updateRole: () => {},
  updateProfilePicture: () => {},
  loginWithLine: () => {},
  loginWithCredentials: async () => ({ ok: false }),
  switchProfile: () => {},
  logout: () => {},
});

const REAL_LINE_USER_ID_RE = /^U[0-9a-f]{32}$/i;

export const SESSION_READY_EVENT = 'yfti-session-ready';

/** Exchange the LIFF ID token for the HttpOnly server session cookie used by every API write. */
async function establishServerSession(liffModule: Liff): Promise<void> {
  try {
    const idToken = liffModule.getIDToken();
    if (!idToken) {
      console.warn('LIFF ID token unavailable: enable the "openid" scope on the LIFF app.');
      return;
    }
    const res = await fetch('/api/auth/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    });
    if (res.ok && typeof window !== 'undefined') {
      window.dispatchEvent(new Event(SESSION_READY_EVENT));
    }
  } catch (err) {
    console.warn('Server session warning:', err);
  }
}

export const LiffProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [liffObject, setLiffObject] = useState<Liff | null>(null);
  const [lineProfile, setLineProfile] = useState<{ userId: string; displayName: string; pictureUrl?: string } | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isRegistered, setIsRegistered] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isMockMode, setIsMockMode] = useState<boolean>(true);

  const syncLineRichMenu = useCallback((lineUserId: string | undefined, action: 'link' | 'unlink') => {
    if (!lineUserId || !REAL_LINE_USER_ID_RE.test(lineUserId)) return;
    fetch('/api/line/richmenu', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lineUserId, action }),
    }).catch(() => {});
  }, []);

  const syncLinkedProfileFromServer = useCallback(
    async (lineUserId: string): Promise<UserProfile | null> => {
      if (!lineUserId) return null;
      try {
        const res = await fetch(
          `/api/members/link?lineUserId=${encodeURIComponent(lineUserId)}`,
          { cache: 'no-store' }
        );
        if (res.ok) {
          const data = (await res.json()) as { profile?: UserProfile | null };
          if (data?.profile && data.profile.display_name) {
            return data.profile;
          }
        }
      } catch {}
      return null;
    },
    []
  );

  const persistMemberLink = useCallback((candidate: UserProfile) => {
    if (!candidate.line_user_id || !REAL_LINE_USER_ID_RE.test(candidate.line_user_id)) return;
    if (candidate.role === 'PENDING' || candidate.approval_status === 'PENDING' || candidate.approval_status === 'REJECTED') {
      return;
    }
    fetch('/api/members/link', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(candidate),
    })
      .then((res) => {
        // The link response refreshes the session cookie with the member id.
        if (res.ok && typeof window !== 'undefined') window.dispatchEvent(new Event(SESSION_READY_EVENT));
      })
      .catch(() => {});
  }, []);

  const syncProfileFromSupabase = useCallback(
    async (lineUserId: string): Promise<UserProfile | null> => {
      try {
        const { data, error: fetchErr } = await supabase
          .from('profiles')
          .select('*, house:houses(*)')
          .eq('line_user_id', lineUserId)
          .maybeSingle();

        if (!fetchErr && data && data.display_name) {
          const isPendingBatch =
            typeof data.cohort_batch === 'string' && data.cohort_batch.includes('PENDING');
          const isRejectedBatch =
            typeof data.cohort_batch === 'string' && data.cohort_batch.includes('REJECTED');

          return {
            ...(data as UserProfile),
            role: data.role === 'PENDING' || isPendingBatch ? 'PENDING' : data.role,
            approval_status: isRejectedBatch
              ? 'REJECTED'
              : data.role === 'PENDING' || isPendingBatch
              ? 'PENDING'
              : 'APPROVED',
          };
        }
      } catch {
        // Ignore Supabase fallback errors in local/offline mode
      }
      return null;
    },
    []
  );

  const syncProfileFromLocalApplications = useCallback(
    (candidate: UserProfile): UserProfile => {
      if (typeof window === 'undefined') return candidate;
      try {
        const raw = localStorage.getItem('yfti_member_applications');
        if (!raw) return candidate;
        const list = JSON.parse(raw) as UserProfile[];
        if (!Array.isArray(list)) return candidate;
        const match = list.find(
          (item) =>
            (candidate.line_user_id && item.line_user_id === candidate.line_user_id) ||
            (candidate.id && item.id === candidate.id)
        );
        if (match && (match.role !== candidate.role || match.approval_status !== candidate.approval_status)) {
          return {
            ...candidate,
            role: match.role,
            approval_status: match.approval_status,
            points_balance: match.points_balance ?? candidate.points_balance,
            xp_balance: match.xp_balance ?? candidate.xp_balance,
          };
        }
      } catch {}
      return candidate;
    },
    []
  );

  const clearLocalPendingSession = useCallback((lineUserId?: string) => {
    setProfile(null);
    setIsRegistered(false);
    if (typeof window === 'undefined') return;
    localStorage.removeItem('yfti_auth_session');
    if (lineUserId) {
      try {
        const raw = localStorage.getItem('yfti_member_applications');
        if (raw) {
          const list = JSON.parse(raw) as UserProfile[];
          if (Array.isArray(list)) {
            localStorage.setItem(
              'yfti_member_applications',
              JSON.stringify(list.filter((item) => item.line_user_id !== lineUserId))
            );
          }
        }
      } catch {}
    }
  }, []);

  const syncApplicationFromServer = useCallback(
    async (lineUserId: string, fallbackPending?: UserProfile): Promise<UserProfile | null> => {
      try {
        const res = await fetch(
          `/api/members/applications?lineUserId=${encodeURIComponent(lineUserId)}`,
          { cache: 'no-store' }
        );
        if (res.ok) {
          const data = (await res.json()) as {
            application?: UserProfile | null;
            pendingClearedAt?: string | null;
          };
          if (data.application) {
            return data.application;
          }
          // If admin cleared all pending applications after this local pending session was created, reset it
          if (
            data.pendingClearedAt &&
            fallbackPending &&
            (fallbackPending.role === 'PENDING' || fallbackPending.approval_status === 'PENDING')
          ) {
            const clearedMs = new Date(data.pendingClearedAt).getTime();
            const createdRaw = (fallbackPending as UserProfile & { created_at?: string }).created_at;
            const createdMs = createdRaw ? new Date(createdRaw).getTime() : 0;
            if (!Number.isNaN(clearedMs) && (createdMs === 0 || createdMs <= clearedMs)) {
              clearLocalPendingSession(lineUserId);
              return null;
            }
          }
        }
        // If user already had a local PENDING session before the API existed, push it to the server
        if (fallbackPending && (fallbackPending.role === 'PENDING' || fallbackPending.approval_status === 'PENDING')) {
          await fetch('/api/members/applications', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(fallbackPending),
          });
        }
      } catch {}
      return null;
    },
    [clearLocalPendingSession]
  );

  // Restore saved session and initialize LINE LIFF
  useEffect(() => {
    let cancelled = false;

    async function bootstrapAuth() {
      let savedProfile: UserProfile | null = null;

      if (typeof window !== 'undefined') {
        const saved = localStorage.getItem('yfti_auth_session');
        if (saved) {
          try {
            const parsed = JSON.parse(saved) as UserProfile;
            if (parsed && parsed.display_name) {
              const rawPic = parsed.picture_url || '';
              const fixedPic = rawPic.includes('eb68cee2-8cd8-4987-8535-aa06bfea1e17-1796273210269.jpg')
                ? 'https://xhiwjcofjxuaepvavwag.supabase.co/storage/v1/object/public/participants-assets/participants/p_3296.webp'
                : rawPic.includes('ygtiouphuajowaistiru.supabase.co')
                  ? rawPic.replaceAll('ygtiouphuajowaistiru.supabase.co', 'xhiwjcofjxuaepvavwag.supabase.co')
                  : rawPic;
              const withFixedPic: UserProfile =
                fixedPic !== rawPic ? { ...parsed, picture_url: fixedPic } : parsed;
              const normalizedParsed: UserProfile =
                isBuiltinSuperAdmin({
                  memberId: withFixedPic.id,
                  lineUserId: withFixedPic.line_user_id,
                  displayName: withFixedPic.display_name,
                  email: withFixedPic.email,
                }) && withFixedPic.role !== 'SUPER_ADMIN'
                  ? { ...withFixedPic, role: 'SUPER_ADMIN' }
                  : withFixedPic;
              const synced = syncProfileFromLocalApplications(normalizedParsed);
              savedProfile = synced;
              if (synced !== parsed) {
                localStorage.setItem('yfti_auth_session', JSON.stringify(synced));
              }
              if (!cancelled) {
                setProfile(synced);
                setIsRegistered(true);
              }
              if (synced.role !== 'PENDING' && synced.approval_status !== 'PENDING' && synced.approval_status !== 'REJECTED') {
                // Approved cached session exists — unblock UI immediately while LIFF/Supabase sync in background
                if (!cancelled) setIsLoading(false);
                syncLineRichMenu(synced.line_user_id, 'link');
              } else {
                const serverApp = await syncApplicationFromServer(synced.line_user_id, synced);
                if (!cancelled && serverApp && (serverApp.role !== synced.role || serverApp.approval_status !== synced.approval_status)) {
                  savedProfile = serverApp;
                  setProfile(serverApp);
                  localStorage.setItem('yfti_auth_session', JSON.stringify(serverApp));
                  if (serverApp.role !== 'PENDING' && serverApp.approval_status !== 'PENDING' && serverApp.approval_status !== 'REJECTED') {
                    syncLineRichMenu(serverApp.line_user_id, 'link');
                  }
                }
              }
            }
          } catch {
            localStorage.removeItem('yfti_auth_session');
          }
        }
      }

      const liffId = process.env.NEXT_PUBLIC_LIFF_ID;
      if (!liffId || liffId === 'mock-liff-id' || liffId === 'your-line-liff-id-here') {
        if (!cancelled) setIsLoading(false);
        return;
      }

      try {
        const liffModule = (await import('@line/liff')).default;
        await liffModule.init({ liffId });
        if (cancelled) return;

        setLiffObject(liffModule);
        setIsMockMode(false);

        if (liffModule.isLoggedIn()) {
          const [lProfile] = await Promise.all([
            liffModule.getProfile(),
            establishServerSession(liffModule),
          ]);
          if (cancelled) return;

          setLineProfile({
            userId: lProfile.userId,
            displayName: lProfile.displayName,
            pictureUrl: lProfile.pictureUrl,
          });

          // If user already has a saved session (e.g. registered earlier without real LINE userId),
          // bind their real LINE userId and switch Rich Menu immediately.
          if (savedProfile) {
            const linkedProfile = await syncLinkedProfileFromServer(lProfile.userId);
            const dbProfile = linkedProfile ? null : await syncProfileFromSupabase(lProfile.userId);
            const serverProfile = linkedProfile || dbProfile;
            const activeProfile = serverProfile
              ? {
                  ...savedProfile,
                  ...serverProfile,
                  // Preserve approved role from server link/role store
                  role: serverProfile.role || savedProfile.role,
                  house: savedProfile.house || serverProfile.house,
                }
              : savedProfile;
            const isApproved =
              activeProfile.role !== 'PENDING' &&
              activeProfile.approval_status !== 'PENDING' &&
              activeProfile.approval_status !== 'REJECTED';

            const finalProfile: UserProfile = !REAL_LINE_USER_ID_RE.test(activeProfile.line_user_id)
              ? { ...activeProfile, line_user_id: lProfile.userId }
              : activeProfile;

            if (!cancelled) {
              setProfile(finalProfile);
              if (typeof window !== 'undefined') {
                localStorage.setItem('yfti_auth_session', JSON.stringify(finalProfile));
              }
            }
            if (isApproved) {
              syncLineRichMenu(lProfile.userId, 'link');
              // Ensure existing approved LINE sessions are persisted in the server link store
              if (!linkedProfile) {
                persistMemberLink(finalProfile);
              }
            } else if (finalProfile.role === 'PENDING' || finalProfile.approval_status === 'PENDING') {
              const serverApp = await syncApplicationFromServer(finalProfile.line_user_id, finalProfile);
              if (!cancelled && serverApp && (serverApp.role !== finalProfile.role || serverApp.approval_status !== finalProfile.approval_status)) {
                setProfile(serverApp);
                if (typeof window !== 'undefined') {
                  localStorage.setItem('yfti_auth_session', JSON.stringify(serverApp));
                }
                if (serverApp.role !== 'PENDING' && serverApp.approval_status !== 'PENDING' && serverApp.approval_status !== 'REJECTED') {
                  syncLineRichMenu(serverApp.line_user_id, 'link');
                }
              }
            }
          } else {
            const manuallyLoggedOut =
              typeof window !== 'undefined' &&
              localStorage.getItem('yfti_logged_out') === '1';

            if (!manuallyLoggedOut) {
              // Check server link store first, then Supabase profiles, then applications
              const restoredProfile =
                (await syncLinkedProfileFromServer(lProfile.userId)) ||
                (await syncProfileFromSupabase(lProfile.userId)) ||
                (await syncApplicationFromServer(lProfile.userId));

              if (!cancelled && restoredProfile) {
                const normalizedRestored: UserProfile =
                  isBuiltinSuperAdmin({
                    memberId: restoredProfile.id,
                    lineUserId: restoredProfile.line_user_id,
                    displayName: restoredProfile.display_name,
                    email: restoredProfile.email,
                  })
                    ? { ...restoredProfile, role: 'SUPER_ADMIN' }
                    : restoredProfile;
                setProfile(normalizedRestored);
                setIsRegistered(true);
                if (typeof window !== 'undefined') {
                  localStorage.setItem('yfti_auth_session', JSON.stringify(normalizedRestored));
                }
                if (
                  normalizedRestored.role !== 'PENDING' &&
                  normalizedRestored.approval_status !== 'PENDING' &&
                  normalizedRestored.approval_status !== 'REJECTED'
                ) {
                  syncLineRichMenu(lProfile.userId, 'link');
                }
              }
            }
          }
        }
      } catch (err) {
        console.warn('LIFF init warning:', err);
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'LIFF initialization error');
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    bootstrapAuth();
    return () => {
      cancelled = true;
    };
  }, [
    syncLineRichMenu,
    syncLinkedProfileFromServer,
    persistMemberLink,
    syncProfileFromSupabase,
    syncProfileFromLocalApplications,
    syncApplicationFromServer,
  ]);

  const loginWithCredentials = async (
    user: string,
    pass: string
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch('/api/auth/admin-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: user, password: pass }),
      });
      const data = (await res.json().catch(() => null)) as
        | { ok?: boolean; error?: string; profile?: { id: string; display_name: string } }
        | null;
      if (!res.ok || !data?.ok || !data.profile) {
        return { ok: false, error: data?.error || 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' };
      }
      const authUser: UserProfile = {
        id: data.profile.id,
        line_user_id: lineProfile?.userId || `ADMIN_${data.profile.id}`,
        display_name: data.profile.display_name,
        picture_url: lineProfile?.pictureUrl,
        cohort_batch: 'YFTI 11',
        role: 'SUPER_ADMIN',
        approval_status: 'APPROVED',
        points_balance: 0,
        xp_balance: 0,
        attendance_rate: 0,
      };
      setProfile(authUser);
      setIsRegistered(true);
      if (typeof window !== 'undefined') {
        localStorage.removeItem('yfti_logged_out');
        sessionStorage.removeItem('yfti_logged_out');
        localStorage.setItem('yfti_auth_session', JSON.stringify(authUser));
      }
      syncLineRichMenu(authUser.line_user_id, 'link');
      return { ok: true };
    } catch {
      return { ok: false, error: 'เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ' };
    }
  };

  const switchProfile = (user: UserProfile) => {
    const withLineId: UserProfile =
      !REAL_LINE_USER_ID_RE.test(user.line_user_id) && lineProfile?.userId
        ? { ...user, line_user_id: lineProfile.userId }
        : user;
    const resolvedUser: UserProfile =
      isBuiltinSuperAdmin({
        memberId: withLineId.id,
        lineUserId: withLineId.line_user_id,
        displayName: withLineId.display_name,
        email: withLineId.email,
      }) && withLineId.role !== 'SUPER_ADMIN'
        ? { ...withLineId, role: 'SUPER_ADMIN' }
        : withLineId;
    setProfile(resolvedUser);
    setIsRegistered(true);
    if (typeof window !== 'undefined') {
      localStorage.removeItem('yfti_logged_out');
      sessionStorage.removeItem('yfti_logged_out');
      localStorage.setItem('yfti_auth_session', JSON.stringify(resolvedUser));
    }
    if (resolvedUser.role !== 'PENDING' && resolvedUser.approval_status !== 'PENDING') {
      syncLineRichMenu(resolvedUser.line_user_id, 'link');
    }
  };

  // Apply role assigned by Super Admin (server role store) to the active session
  const activeProfileId = profile?.id;
  const activeLineUserId = profile?.line_user_id;
  const activePhoneNumber = profile?.phone_number;
  const activeDisplayName = profile?.display_name;
  const activeEmail = profile?.email;
  const activeRole = profile?.role;
  useEffect(() => {
    if (!activeProfileId && !activeLineUserId && !activePhoneNumber && !activeDisplayName) return;
    if (activeRole === 'PENDING') return;
    let cancelled = false;
    const params = new URLSearchParams();
    if (activeProfileId) params.set('memberId', String(activeProfileId));
    if (activeLineUserId) params.set('lineUserId', activeLineUserId);
    if (activePhoneNumber) params.set('phoneNumber', activePhoneNumber);
    if (activeDisplayName) params.set('displayName', activeDisplayName);
    if (activeEmail) params.set('email', activeEmail);
    fetch(`/api/members/roles?${params.toString()}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { role?: UserProfile['role'] | null } | null) => {
        const assigned = data?.role;
        if (cancelled || !assigned || assigned === activeRole) return;
        setProfile((prev) => {
          if (!prev) return prev;
          const updated = { ...prev, role: assigned };
          if (typeof window !== 'undefined') {
            localStorage.setItem('yfti_auth_session', JSON.stringify(updated));
          }
          return updated;
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeProfileId, activeLineUserId, activePhoneNumber, activeDisplayName, activeEmail, activeRole]);

  const updateRole = (newRole: UserProfile['role']) => {
    if (profile) {
      const updated = { ...profile, role: newRole };
      setProfile(updated);
      if (typeof window !== 'undefined') {
        localStorage.setItem('yfti_auth_session', JSON.stringify(updated));
      }
    }
  };

  const updateProfilePicture = useCallback((pictureUrl: string) => {
    setProfile((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, picture_url: pictureUrl };
      if (typeof window !== 'undefined') {
        localStorage.setItem('yfti_auth_session', JSON.stringify(updated));
        try {
          const raw = localStorage.getItem('yfti_member_applications');
          if (raw) {
            const list = JSON.parse(raw) as UserProfile[];
            if (Array.isArray(list)) {
              const next = list.map((item) =>
                (prev.line_user_id && item.line_user_id === prev.line_user_id) ||
                (prev.id && item.id === prev.id)
                  ? { ...item, picture_url: pictureUrl }
                  : item
              );
              localStorage.setItem('yfti_member_applications', JSON.stringify(next));
            }
          }
        } catch {}
      }
      return updated;
    });
  }, []);

  // Sync custom avatar saved in cloud store for the active session
  const activePictureUrl = profile?.picture_url;
  useEffect(() => {
    if (!activeProfileId && !activeLineUserId) return;
    let cancelled = false;
    const params = new URLSearchParams();
    if (activeProfileId) params.set('memberId', String(activeProfileId));
    if (activeLineUserId) params.set('lineUserId', activeLineUserId);
    fetch(`/api/members/avatar?${params.toString()}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { pictureUrl?: string | null } | null) => {
        const savedUrl = data?.pictureUrl;
        if (cancelled || !savedUrl || savedUrl === activePictureUrl) return;
        updateProfilePicture(savedUrl);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeProfileId, activeLineUserId, activePictureUrl, updateProfilePicture]);

  const logout = () => {
    const activeLineUserId = profile?.line_user_id || lineProfile?.userId;
    syncLineRichMenu(activeLineUserId, 'unlink');
    // Clear the server session after the rich-menu unlink request has been sent with it.
    setTimeout(() => {
      fetch('/api/auth/session', { method: 'DELETE' }).catch(() => {});
    }, 300);
    setProfile(null);
    setIsRegistered(false);
    if (typeof window !== 'undefined') {
      localStorage.setItem('yfti_logged_out', '1');
      sessionStorage.setItem('yfti_logged_out', '1');
      localStorage.removeItem('yfti_auth_session');
      if (activeLineUserId) {
        try {
          const raw = localStorage.getItem('yfti_member_applications');
          if (raw) {
            const list = JSON.parse(raw) as UserProfile[];
            if (Array.isArray(list)) {
              localStorage.setItem(
                'yfti_member_applications',
                JSON.stringify(list.filter((item) => item.line_user_id !== activeLineUserId))
              );
            }
          }
        } catch {}
      }
    }
    // In external browsers (outside the LINE app), also sign out of LIFF so the user can switch LINE accounts.
    if (liffObject && liffObject.isLoggedIn() && !liffObject.isInClient()) {
      try {
        liffObject.logout();
        setLineProfile(null);
      } catch {}
    }
  };

  const loginWithLine = () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('yfti_logged_out');
      sessionStorage.removeItem('yfti_logged_out');
    }
    if (liffObject) {
      // Already authenticated with LINE (e.g. inside the LINE app after logging out of the app session):
      // restore the already-linked member profile first before sending them to /register.
      if (liffObject.isLoggedIn()) {
        (async () => {
          setIsLoading(true);
          try {
            await establishServerSession(liffObject);
            const targetLineId =
              lineProfile?.userId || (await liffObject.getProfile().then((p) => p.userId).catch(() => ''));
            if (targetLineId) {
              const restored =
                (await syncLinkedProfileFromServer(targetLineId)) ||
                (await syncProfileFromSupabase(targetLineId)) ||
                (await syncApplicationFromServer(targetLineId));
              if (restored) {
                switchProfile(restored);
                if (typeof window !== 'undefined' && window.location.pathname !== '/') {
                  window.location.href = '/';
                }
                return;
              }
            }
            if (typeof window !== 'undefined') window.location.href = '/register';
          } finally {
            setIsLoading(false);
          }
        })();
        return;
      }
      // Return to the registration page after LINE login; if already linked, bootstrapAuth restores the session and redirects home.
      liffObject.login({
        redirectUri:
          typeof window !== 'undefined' ? `${window.location.origin}/register` : undefined,
      });
    } else {
      alert('LINE LIFF เชื่อมต่ออัตโนมัติเมื่อเปิดผ่านแอปพลิเคชัน LINE');
    }
  };

  const refetchProfile = async () => {
    const targetLineUserId = lineProfile?.userId || profile?.line_user_id;
    if (targetLineUserId) {
      const linkedProfile = await syncLinkedProfileFromServer(targetLineUserId);
      if (linkedProfile) {
        switchProfile(linkedProfile);
        return;
      }
      const dbProfile = await syncProfileFromSupabase(targetLineUserId);
      if (dbProfile) {
        switchProfile(dbProfile);
        return;
      }
      const serverApp = await syncApplicationFromServer(targetLineUserId, profile || undefined);
      if (serverApp) {
        switchProfile(serverApp);
        return;
      }
      // If local profile is PENDING and server had nothing, re-fetch after POST so it's confirmed
      if (profile && (profile.role === 'PENDING' || profile.approval_status === 'PENDING')) {
        const resynced = await syncApplicationFromServer(targetLineUserId);
        if (resynced) {
          switchProfile(resynced);
          return;
        }
      }
    }
    if (profile) {
      const localSynced = syncProfileFromLocalApplications(profile);
      if (localSynced !== profile) {
        switchProfile(localSynced);
      }
    }
  };

  return (
    <LiffContext.Provider
      value={{
        liff: liffObject,
        profile,
        lineProfile,
        isLoggedIn: Boolean(profile),
        isRegistered,
        isLoading,
        error,
        isMockMode,
        refetchProfile,
        updateRole,
        updateProfilePicture,
        loginWithLine,
        loginWithCredentials,
        switchProfile,
        logout,
      }}
    >
      {children}
    </LiffContext.Provider>
  );
};

export const useLiffAuth = () => useContext(LiffContext);
