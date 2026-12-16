'use client';

import React, { useEffect, useState } from 'react';
import { useLiffAuth } from '@/contexts/LiffContext';
import { hydrateMemberData } from '@/lib/userDataSync';
import { SESSION_READY_EVENT } from '@/contexts/LiffContext';

const MAX_WAIT_MS = 1500;

// Profiles already pulled in this browser tab: later mounts never block rendering again.
const hydratedProfiles = new Set<string>();

// Pulls the signed-in member's server records into the local caches before pages read them.
// Waits at most MAX_WAIT_MS so a slow network never blocks the app.
export const ServerDataSync: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { profile } = useLiffAuth();
  const profileId = profile?.id ? String(profile.id) : '';
  const [readyFor, setReadyFor] = useState<string>(() =>
    profileId && hydratedProfiles.has(profileId) ? profileId : ''
  );

  useEffect(() => {
    if (!profileId) return;
    // Re-pull once the server session is (re)established: the first pull may have run before it existed.
    const onSessionReady = () => {
      void hydrateMemberData(profileId);
    };
    window.addEventListener(SESSION_READY_EVENT, onSessionReady);
    if (hydratedProfiles.has(profileId)) {
      setReadyFor(profileId);
      return () => window.removeEventListener(SESSION_READY_EVENT, onSessionReady);
    }
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      setReadyFor(profileId);
    };
    const timer = setTimeout(finish, MAX_WAIT_MS);
    hydrateMemberData(profileId).finally(() => {
      hydratedProfiles.add(profileId);
      clearTimeout(timer);
      finish();
    });
    return () => {
      clearTimeout(timer);
      window.removeEventListener(SESSION_READY_EVENT, onSessionReady);
    };
  }, [profileId]);

  // Block only the very first render for a profile, never on navigation.
  if (profileId && readyFor !== profileId && !hydratedProfiles.has(profileId)) return null;
  return <>{children}</>;
};
