'use client';
import { useEffect } from 'react';
import { seeShare } from '../actions.js';
// Only a page that is really open counts, and not one that the browser fetched ahead.
export function Seen({ id }) { useEffect(() => { seeShare(id).catch(() => {}); }, [id]); return null; }
