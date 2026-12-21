import { NextResponse } from 'next/server';
import {
  createServerSupabaseAdmin,
  verifyAdminSessionFromRequest,
} from '@/lib/adminAuth';

export const runtime = 'nodejs';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' };

export async function GET(request: Request) {
  if (!verifyAdminSessionFromRequest(request)) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const supabase = createServerSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { cloudConfigured: false, reports: [] },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const { data, error } = await supabase
      .from('civic_reports')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json(
        { cloudConfigured: false, error: 'Cloud query unavailable', reports: [] },
        { status: 200, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      { cloudConfigured: true, reports: Array.isArray(data) ? data : [] },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { cloudConfigured: false, error: 'Cloud query unavailable', reports: [] },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  }
}
