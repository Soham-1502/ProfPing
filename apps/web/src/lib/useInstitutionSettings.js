'use client';

import { useEffect, useState } from 'react';
import { DEFAULT_INSTITUTION_SETTINGS } from '@profping/shared';
import { adminFetch } from './adminApi';

/** The Principal's working window and target. Reloads whenever `refreshKey` changes. */
export function useInstitutionSettings(refreshKey) {
  const [settings, setSettings] = useState(DEFAULT_INSTITUTION_SETTINGS);

  useEffect(() => {
    let active = true;
    adminFetch('/api/admin/settings')
      .then((res) => res.json())
      .then((data) => {
        if (active && data.success && data.settings) {
          setSettings({ ...DEFAULT_INSTITUTION_SETTINGS, ...data.settings });
        }
      })
      .catch((error) => console.warn('Institution settings:', error.message));
    return () => { active = false; };
  }, [refreshKey]);

  return settings;
}

/** "17:30" -> "5:30 PM" */
export function formatTime(value) {
  const [hours, minutes] = value.split(':').map(Number);
  return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${hours < 12 ? 'AM' : 'PM'}`;
}
