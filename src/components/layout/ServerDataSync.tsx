'use client';

import React, { useEffect, useState } from 'react';
import { useLiffAuth } from '@/contexts/LiffContext';
import { hydrateMemberData } from '@/lib/userDataSync';
import { SESSION_READY_EVENT } from '@/contexts/LiffContext';

const MAX_WAIT_MS = 1500;

// Pulls the signed-in member's server records into the local caches before pages read them.
// Waits at most MAX_WAIT_MS so a slow network never blocks the app.
export const ServerDataSync: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { profile } = useLiffAuth();
  const profileId = profile?.id ? String(profile.id) : '';
  const [readyFor, setReadyFor] = useState<string>('');

  useEffect(() => {
    if (!profileId) return;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      setReadyFor(profileId);
    };
    const timer = setTimeout(finish, MAX_WAIT_MS);
    hydrateMemberData(profileId).finally(() => {
      clearTimeout(timer);
      finish();
    });
    // Re-pull once the server session is (re)established: the first pull may have run before it existed.
    const onSessionReady = () => {
      void hydrateMemberData(profileId);
    };
    window.addEventListener(SESSION_READY_EVENT, onSessionReady);
    return () => {
      clearTimeout(timer);
      window.removeEventListener(SESSION_READY_EVENT, onSessionReady);
    };
  }, [profileId]);

  if (profileId && readyFor !== profileId) return null;
  return <>{children}</>;
};
