'use client';

import React, { useEffect, useState } from 'react';
import { useLiffAuth } from '@/contexts/LiffContext';
import { hydrateMemberData } from '@/lib/userDataSync';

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
    return () => clearTimeout(timer);
  }, [profileId]);

  if (profileId && readyFor !== profileId) return null;
  return <>{children}</>;
};
