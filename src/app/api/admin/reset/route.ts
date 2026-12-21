import { NextResponse } from 'next/server';
import {
  createServerSupabaseAdmin,
  verifyAdminSessionFromRequest,
} from '@/lib/adminAuth';

export const runtime = 'nodejs';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' };

export async function POST(request: Request) {
  if (!verifyAdminSessionFromRequest(request)) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  // Never wipe live cloud Postgres records from the exhibition demo reset button
  return NextResponse.json(
    {
      cloudConfigured: Boolean(createServerSupabaseAdmin()),
      resetScope: 'local_only',
      message: 'Local Safe Mode demo dataset may be reset safely.',
    },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}
